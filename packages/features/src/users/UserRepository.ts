/**
 * User Repository
 * 
 * Data access layer for user operations.
 * Uses select instead of include for performance and security.
 */

import type { PrismaClient } from '@prisma/client';
import type {
  User,
  UserRole,
  CreateUserInput,
  UpdateUserInput,
  IUserRepository,
  JsonValue,
} from './types';

/**
 * Select fields for user queries - ensures consistent field selection
 * and prevents accidental exposure of sensitive data
 */
const userSelect = {
  id: true,
  tenantId: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  authUserId: true,
  isActive: true,
  profileImageUrl: true,
  notificationPreferences: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Transform raw Prisma result to User type with proper typing
 */
function transformUser(raw: {
  id: string;
  tenantId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  role: string;
  authUserId: string | null;
  isActive: boolean;
  profileImageUrl: string | null;
  notificationPreferences: unknown;
  createdAt: Date;
  updatedAt: Date;
}): User {
  return {
    ...raw,
    role: raw.role as UserRole,
    notificationPreferences: (raw.notificationPreferences as JsonValue) ?? {},
  };
}

export class UserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Find a user by ID
   * @param id - User UUID
   * @returns User or null if not found
   */
  async findById(id: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userSelect,
    });

    if (!user) return null;
    return transformUser(user);
  }

  /**
   * Find a user by email within a tenant
   * @param tenantId - Tenant UUID
   * @param email - User email
   * @returns User or null if not found
   */
  async findByEmail(tenantId: string, email: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: {
        tenantId_email: { tenantId, email },
      },
      select: userSelect,
    });

    if (!user) return null;
    return transformUser(user);
  }

  /**
   * Find all users for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of users
   */
  async findByTenant(tenantId: string): Promise<User[]> {
    const users = await this.prisma.user.findMany({
      where: { tenantId },
      select: userSelect,
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });

    return users.map(transformUser);
  }

  /**
   * Find users by role within a tenant
   * @param tenantId - Tenant UUID
   * @param role - User role
   * @returns Array of users with the specified role
   */
  async findByRole(tenantId: string, role: UserRole): Promise<User[]> {
    const users = await this.prisma.user.findMany({
      where: { tenantId, role },
      select: userSelect,
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });

    return users.map(transformUser);
  }

  /**
   * Create a new user
   * @param data - User creation input
   * @returns Created user
   */
  async create(data: CreateUserInput): Promise<User> {
    const user = await this.prisma.user.create({
      data: {
        tenantId: data.tenantId,
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: data.role ?? 'client',
        authUserId: data.authUserId,
        profileImageUrl: data.profileImageUrl,
        notificationPreferences: (data.notificationPreferences ?? {}) as object,
      },
      select: userSelect,
    });

    return transformUser(user);
  }

  /**
   * Update an existing user
   * @param id - User UUID
   * @param data - Fields to update
   * @returns Updated user
   */
  async update(id: string, data: UpdateUserInput): Promise<User> {
    // Build update data, converting notificationPreferences to JSON-compatible format
    const updateData: Record<string, unknown> = {};

    if (data.email !== undefined) updateData.email = data.email;
    if (data.firstName !== undefined) updateData.firstName = data.firstName;
    if (data.lastName !== undefined) updateData.lastName = data.lastName;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.role !== undefined) updateData.role = data.role;
    if (data.authUserId !== undefined) updateData.authUserId = data.authUserId;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if (data.profileImageUrl !== undefined) updateData.profileImageUrl = data.profileImageUrl;
    if (data.notificationPreferences !== undefined) {
      updateData.notificationPreferences = data.notificationPreferences as object;
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: updateData,
      select: userSelect,
    });

    return transformUser(user);
  }
}
