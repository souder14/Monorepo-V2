/**
 * User feature types
 * 
 * Types and interfaces for user management functionality.
 */

/**
 * User role enum matching Prisma schema
 */
export type UserRole = 'admin' | 'staff' | 'client';

/**
 * JSON value type for notification preferences
 */
export type JsonValue = string | number | boolean | null | JsonObject | JsonArray;
export type JsonObject = { [key: string]: JsonValue };
export type JsonArray = JsonValue[];

/**
 * User entity type with selected fields for performance
 */
export interface User {
  id: string;
  tenantId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  role: UserRole;
  authUserId: string | null;
  isActive: boolean;
  profileImageUrl: string | null;
  notificationPreferences: JsonValue;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Input for creating a new user
 */
export interface CreateUserInput {
  tenantId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  role?: UserRole;
  authUserId?: string;
  profileImageUrl?: string;
  notificationPreferences?: JsonValue;
}

/**
 * Input for updating a user
 */
export interface UpdateUserInput {
  email?: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  role?: UserRole;
  authUserId?: string | null;
  isActive?: boolean;
  profileImageUrl?: string | null;
  notificationPreferences?: JsonValue;
}

/**
 * User repository interface
 */
export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(tenantId: string, email: string): Promise<User | null>;
  findByTenant(tenantId: string): Promise<User[]>;
  findByRole(tenantId: string, role: UserRole): Promise<User[]>;
  create(data: CreateUserInput): Promise<User>;
  update(id: string, data: UpdateUserInput): Promise<User>;
}
