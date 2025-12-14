/**
 * Auth Repository
 *
 * Data access layer for authentication operations.
 * Uses select instead of include for performance and security.
 */

import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  UserWithAuth,
  OAuthAccount,
  ResetToken,
  CreateUserWithAuthInput,
  CreateOAuthAccountInput,
  IAuthRepository,
} from './types';
import type { UserRole } from '../users/types';

/**
 * Select fields for user with auth queries
 */
const userWithAuthSelect = {
  id: true,
  tenantId: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  authUserId: true,
  passwordHash: true,
  emailVerified: true,
  isActive: true,
  profileImageUrl: true,
  createdAt: true,
  updatedAt: true,
  tenant: {
    select: {
      id: true,
      slug: true,
      businessName: true,
    },
  },
} as const;

/**
 * Select fields for OAuth account queries (safe default, excludes tokens)
 */
const oauthAccountSelect = {
  id: true,
  userId: true,
  provider: true,
  providerAccountId: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Select fields for OAuth account queries (includes sensitive tokens)
 */
const oauthAccountWithTokensSelect = {
  ...oauthAccountSelect,
  accessToken: true,
  refreshToken: true,
  expiresAt: true,
  tokenType: true,
  scope: true,
} as const;


/**
 * Select fields for reset token queries
 */
const resetTokenSelect = {
  id: true,
  userId: true,
  token: true,
  expiresAt: true,
  createdAt: true,
} as const;

/**
 * Transform raw Prisma result to UserWithAuth type
 */
function transformUserWithAuth(raw: {
  id: string;
  tenantId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  role: string;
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
}): UserWithAuth {
  return {
    ...raw,
    role: raw.role as UserRole,
  };
}

export class AuthRepository implements IAuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Find a user by email, optionally scoped to a tenant
   * @param email - User email
   * @param tenantId - Optional tenant ID for scoping
   * @returns User with auth data or null
   */
  async findUserByEmail(email: string, tenantId?: string): Promise<UserWithAuth | null> {
    // When tenantId is provided, use findUnique with compound key for better performance
    if (tenantId) {
      const user = await this.prisma.user.findUnique({
        where: { tenantId_email: { tenantId, email } },
        select: userWithAuthSelect,
      });
      if (!user) return null;
      return transformUserWithAuth(user);
    }

    // Without tenantId, use findFirst to search across all tenants
    const user = await this.prisma.user.findFirst({
      where: { email },
      select: userWithAuthSelect,
    });

    if (!user) return null;
    return transformUserWithAuth(user);
  }

  /**
   * Find a user by ID
   * @param id - User UUID
   * @returns User with auth data or null
   */
  async findUserById(id: string): Promise<UserWithAuth | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userWithAuthSelect,
    });

    if (!user) return null;
    return transformUserWithAuth(user);
  }


  /**
   * Find a user by auth user ID (external auth provider ID)
   * @param authUserId - External auth user ID
   * @returns User with auth data or null
   */
  async findUserByAuthUserId(authUserId: string): Promise<UserWithAuth | null> {
    const user = await this.prisma.user.findUnique({
      where: { authUserId },
      select: userWithAuthSelect,
    });

    if (!user) return null;
    return transformUserWithAuth(user);
  }

  /**
   * Create a new user with authentication data
   * @param data - User creation input with password hash
   * @returns Created user with auth data
   */
  async createUser(data: CreateUserWithAuthInput): Promise<UserWithAuth> {
    const user = await this.prisma.user.create({
      data: {
        tenantId: data.tenantId,
        email: data.email,
        passwordHash: data.passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: data.role ?? 'client',
      },
      select: userWithAuthSelect,
    });

    return transformUserWithAuth(user);
  }

  /**
   * Update a user's password hash
   * @param userId - User UUID
   * @param passwordHash - New bcrypt password hash
   */
  async updateUserPassword(userId: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  }

  /**
   * Find an OAuth account by provider and provider account ID
   * @param provider - OAuth provider name (e.g., 'google')
   * @param providerAccountId - Provider's account ID
   * @returns OAuth account or null
   */
  async findOAuthAccount(
    provider: string,
    providerAccountId: string
  ): Promise<OAuthAccount | null> {
    const account = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: { provider, providerAccountId },
      },
      select: oauthAccountWithTokensSelect,
    });

    return account;
  }


  /**
   * Create a new OAuth account
   * @param data - OAuth account creation input
   * @returns Created OAuth account
   */
  async createOAuthAccount(data: CreateOAuthAccountInput): Promise<OAuthAccount> {
    const account = await this.prisma.oAuthAccount.create({
      data: {
        userId: data.userId,
        provider: data.provider,
        providerAccountId: data.providerAccountId,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
        tokenType: data.tokenType,
        scope: data.scope,
      },
      select: oauthAccountWithTokensSelect,
    });

    return account;
  }

  /**
   * Link an OAuth account to an existing user
   * @param userId - User UUID to link to
   * @param data - OAuth account data (without userId)
   */
  async linkOAuthAccount(
    userId: string,
    data: Omit<CreateOAuthAccountInput, 'userId'>
  ): Promise<void> {
    await this.prisma.oAuthAccount.create({
      data: {
        userId,
        provider: data.provider,
        providerAccountId: data.providerAccountId,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
        tokenType: data.tokenType,
        scope: data.scope,
      },
    });
  }

  /**
   * Create a password reset token
   * @param userId - User UUID
   * @param token - Secure random token
   * @param expiresAt - Token expiration date
   */
  async createResetToken(userId: string, token: string, expiresAt: Date): Promise<void> {
    // Delete any existing tokens for this user first
    await this.prisma.passwordResetToken.deleteMany({
      where: { userId },
    });

    await this.prisma.passwordResetToken.create({
      data: {
        userId,
        token,
        expiresAt,
      },
    });
  }

  /**
   * Find a password reset token
   * @param token - Token string
   * @returns Reset token or null
   */
  async findResetToken(token: string): Promise<ResetToken | null> {
    const resetToken = await this.prisma.passwordResetToken.findUnique({
      where: { token },
      select: resetTokenSelect,
    });

    return resetToken;
  }

  /**
   * Consume a password reset token (atomic get and delete)
   * @param token - Token string
   * @returns Reset token if found and deleted, null otherwise
   */
  async consumeResetToken(token: string): Promise<ResetToken | null> {
    try {
      const resetToken = await this.prisma.passwordResetToken.delete({
        where: { token },
        select: resetTokenSelect,
      });
      return resetToken;
    } catch (error: any) {
      // P2025: Record to delete does not exist
      if (error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  }

  /**
   * Atomically consume token and update password
   * @param token - Reset token
   * @param passwordHash - New password hash
   * @returns True if successful, false if token invalid/expired
   */
  async performPasswordReset(token: string, passwordHash: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Find token first (read-only check)
      const resetToken = await tx.passwordResetToken.findUnique({
        where: { token },
      });

      // Token not found
      if (!resetToken) {
        return false;
      }

      // 2. Check expiration
      // If expired, return false without consuming (deleting) the token
      if (resetToken.expiresAt < new Date()) {
        return false;
      }

      // 3. Consume token (delete)
      await tx.passwordResetToken.delete({
        where: { token },
      });

      // 4. Update user password
      await tx.user.update({
        where: { id: resetToken.userId },
        data: { passwordHash },
      });

      return true;
    });
  }

  /**
   * Delete a password reset token
   * @param token - Token string to delete
   */
  async deleteResetToken(token: string): Promise<void> {
    await this.prisma.passwordResetToken.deleteMany({
      where: { token },
    });
  }
}
