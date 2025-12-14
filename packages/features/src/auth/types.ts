/**
 * Authentication feature types
 *
 * Types and interfaces for authentication functionality.
 */

import type { UserRole } from '../users/types';

/**
 * User with authentication data (includes passwordHash for auth operations)
 */
export interface UserWithAuth {
  id: string;
  tenantId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  role: UserRole;
  authUserId: string | null;
  passwordHash: string | null;
  emailVerified: Date | null;
  isActive: boolean;
  profileImageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  tenant: {
    id: string;
    slug: string;
    businessName: string;
  };
}

/**
 * OAuth account entity
 */
export interface OAuthAccount {
  id: string;
  userId: string;
  provider: string;
  providerAccountId: string;
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: number | null;
  tokenType: string | null;
  scope: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Password reset token entity
 */
export interface ResetToken {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
  createdAt: Date;
}


/**
 * Input for creating a user with authentication
 */
export interface CreateUserWithAuthInput {
  tenantId: string;
  email: string;
  passwordHash: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  role?: UserRole;
}

/**
 * Input for creating an OAuth account
 */
export interface CreateOAuthAccountInput {
  userId: string;
  provider: string;
  providerAccountId: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  tokenType?: string;
  scope?: string;
}

/**
 * Auth repository interface
 */
export interface IAuthRepository {
  // User operations
  findUserByEmail(email: string, tenantId?: string): Promise<UserWithAuth | null>;
  findUserById(id: string): Promise<UserWithAuth | null>;
  findUserByAuthUserId(authUserId: string): Promise<UserWithAuth | null>;
  createUser(data: CreateUserWithAuthInput): Promise<UserWithAuth>;
  updateUserPassword(userId: string, passwordHash: string): Promise<void>;

  // OAuth account operations
  findOAuthAccount(provider: string, providerAccountId: string): Promise<OAuthAccount | null>;
  createOAuthAccount(data: CreateOAuthAccountInput): Promise<OAuthAccount>;
  linkOAuthAccount(userId: string, data: Omit<CreateOAuthAccountInput, 'userId'>): Promise<void>;

  // Password reset token operations
  createResetToken(userId: string, token: string, expiresAt: Date): Promise<void>;
  findResetToken(token: string): Promise<ResetToken | null>;
  consumeResetToken(token: string): Promise<ResetToken | null>;
  performPasswordReset(token: string, passwordHash: string): Promise<boolean>;
  deleteResetToken(token: string): Promise<void>;
}

/**
 * Authenticated user data for session
 */
export interface AuthUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: UserRole;
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
}

/**
 * OAuth profile from provider
 */
export interface OAuthProfile {
  provider: string;
  providerAccountId: string;
  email: string;
  name?: string;
  image?: string;
}

/**
 * Input for creating a user via AuthService
 */
export interface CreateAuthUserInput {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  tenantId: string;
  role?: UserRole;
}
