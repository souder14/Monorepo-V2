/**
 * Auth Service
 *
 * Business logic for authentication operations.
 * Implements password hashing, credential verification, and user creation.
 */

import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import type {
  IAuthRepository,
  AuthUser,
  CreateAuthUserInput,
  UserWithAuth,
} from './types';
import { ErrorWithCode } from '../shared/errors';

/**
 * Minimum bcrypt cost factor for password hashing
 * Using 10 as specified in requirements (5.4)
 */
const BCRYPT_COST_FACTOR = 10;

/**
 * Minimum password length requirement
 */
const MIN_PASSWORD_LENGTH = 8;

/**
 * Reset token expiration time (1 hour in milliseconds)
 */
const RESET_TOKEN_EXPIRY_MS = 60 * 60 * 1000; // 1 hour

/**
 * Reset token length in bytes (32 bytes = 256 bits of entropy)
 */
const RESET_TOKEN_BYTES = 32;

/**
 * Dummy hash for timing attack mitigation
 * Cost factor 10, hash of 'dummy_password'
 */
const DUMMY_HASH = '$2b$10$whsEpazRcS1NBVw4/Fo64OrejMQPpKsP0ZSwB0HwGgP9t1EIQ0qdC';

/**
 * Auth-specific error class
 */
export class AuthError extends ErrorWithCode {
  constructor(message: string, code: string, statusCode: number = 401) {
    super(message, `AUTH_${code}`, statusCode);
    this.name = 'AuthError';
  }
}

/**
 * Auth service interface
 */
export interface IAuthService {
  hashPassword(password: string): Promise<string>;
  verifyPassword(password: string, hash: string): Promise<boolean>;
  verifyCredentials(email: string, password: string, tenantId?: string): Promise<AuthUser | null>;
  createUser(data: CreateAuthUserInput): Promise<AuthUser>;
  generateResetToken(email: string, tenantId?: string): Promise<string>;
  verifyResetToken(token: string): Promise<{ userId: string; email: string } | null>;
  resetPassword(token: string, newPassword: string): Promise<boolean>;
}


/**
 * Transform UserWithAuth to AuthUser for session
 */
function toAuthUser(user: UserWithAuth): AuthUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    tenantId: user.tenantId,
    tenantSlug: user.tenant?.slug ?? '',
    tenantName: user.tenant?.businessName ?? '',
  };
}

export class AuthService implements IAuthService {
  constructor(private readonly authRepository: IAuthRepository) {}

  /**
   * Hash a password using bcrypt with the configured cost factor
   * @param password - Plain text password
   * @returns Bcrypt hash string
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_COST_FACTOR);
  }

  /**
   * Verify a password against a bcrypt hash
   * @param password - Plain text password to verify
   * @param hash - Bcrypt hash to compare against
   * @returns True if password matches, false otherwise
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Verify user credentials for login
   * @param email - User email
   * @param password - Plain text password
   * @param tenantId - Optional tenant ID for scoping
   * @returns AuthUser if credentials valid, null otherwise
   */
  async verifyCredentials(
    email: string,
    password: string,
    tenantId?: string
  ): Promise<AuthUser | null> {
    const user = await this.authRepository.findUserByEmail(email, tenantId);

    // Use dummy hash if user not found or no password hash (OAuth)
    // This prevents timing attacks (Requirement: mitigate email enumeration)
    const hashToVerify = user?.passwordHash || DUMMY_HASH;

    // Always verify password to ensure consistent timing
    const isPasswordValid = await this.verifyPassword(password, hashToVerify);

    // Check all conditions
    if (!user || !user.passwordHash || !user.isActive || !isPasswordValid) {
      return null;
    }

    return toAuthUser(user);
  }


  /**
   * Create a new user with email/password authentication
   * @param data - User creation input
   * @returns Created AuthUser
   * @throws AuthError if validation fails or email exists
   */
  async createUser(data: CreateAuthUserInput): Promise<AuthUser> {
    // Validate password length (Requirement 1.3)
    if (data.password.length < MIN_PASSWORD_LENGTH) {
      throw new AuthError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
        'INVALID_PASSWORD',
        400
      );
    }

    // Check for existing user with same email in tenant (Requirement 1.2)
    const existingUser = await this.authRepository.findUserByEmail(
      data.email,
      data.tenantId
    );
    if (existingUser) {
      throw new AuthError(
        'An account with this email already exists',
        'EMAIL_EXISTS',
        400
      );
    }

    // Hash password (Requirement 5.4)
    const passwordHash = await this.hashPassword(data.password);

    try {
      // Create user with tenant association (Requirement 1.4)
      const user = await this.authRepository.createUser({
        tenantId: data.tenantId,
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        role: data.role,
      });

      return toAuthUser(user);
    } catch (error: any) {
      // Handle race condition where user was created between check and create
      if (error.code === 'P2002') {
        throw new AuthError(
          'An account with this email already exists',
          'EMAIL_EXISTS',
          400
        );
      }
      throw error;
    }
  }

  /**
   * Generate a secure password reset token
   * @param email - User email
   * @param tenantId - Optional tenant ID for scoping
   * @returns Reset token string
   * @throws AuthError if user not found (but returns same response for security)
   */
  async generateResetToken(email: string, tenantId?: string): Promise<string> {
    // Generate cryptographically secure random token (Requirements 4.1, 5.5)
    const tokenBytes = randomBytes(RESET_TOKEN_BYTES);
    const token = tokenBytes.toString('hex');

    // Set expiration to 1 hour from now (Requirement 4.1)
    const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MS);

    // Find user by email (scoped to tenant if provided)
    const user = await this.authRepository.findUserByEmail(email, tenantId);

    // Always return success response to prevent enumeration (Requirement 4.2)
    // But only store token if user exists
    if (user) {
      await this.authRepository.createResetToken(user.id, token, expiresAt);
    }

    return token;
  }

  /**
   * Verify a password reset token and return user info
   * @param token - Reset token string
   * @returns User info if token valid, null if invalid/expired
   */
  async verifyResetToken(token: string): Promise<{ userId: string; email: string } | null> {
    const resetToken = await this.authRepository.findResetToken(token);

    // Token not found
    if (!resetToken) {
      return null;
    }

    // Token expired (Requirement 4.5)
    if (resetToken.expiresAt < new Date()) {
      return null;
    }

    // Get user info
    const user = await this.authRepository.findUserById(resetToken.userId);
    if (!user) {
      return null;
    }

    return {
      userId: user.id,
      email: user.email,
    };
  }

  /**
   * Reset user password using a valid token
   * @param token - Reset token string
   * @param newPassword - New password (plain text)
   * @returns True if reset successful, false if token invalid/expired
   * @throws AuthError if password validation fails
   */
  async resetPassword(token: string, newPassword: string): Promise<boolean> {
    // Validate new password length (Requirement 1.3)
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      throw new AuthError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
        'INVALID_PASSWORD',
        400
      );
    }

    // Hash new password (Requirement 5.4)
    const passwordHash = await this.hashPassword(newPassword);

    // Atomically verify, consume token and update password (Requirements 4.4, 4.5)
    // This ensures that token consumption and password update happen together or not at all
    return this.authRepository.performPasswordReset(token, passwordHash);
  }
}
