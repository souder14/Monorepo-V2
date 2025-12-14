/**
 * Route Protection Utilities
 *
 * Provides utilities for protecting API routes with authentication
 * and role-based access control.
 *
 * Implements Requirements 7.2, 7.3, 7.5 for API route protection.
 */

import { ErrorWithCode } from '../shared/errors';
import type { UserRole } from '../users/types';

/**
 * Error thrown when authentication is required but not provided
 */
export class UnauthenticatedError extends ErrorWithCode {
  constructor(message: string = 'Authentication required') {
    super(message, 'UNAUTHENTICATED', 401);
    this.name = 'UnauthenticatedError';
  }
}

/**
 * Error thrown when user lacks required permissions
 */
export class InsufficientRoleError extends ErrorWithCode {
  public readonly userRole: UserRole;
  public readonly requiredRole: UserRole;

  constructor(userRole: UserRole, requiredRole: UserRole) {
    super(
      `Insufficient permissions: requires ${requiredRole} role`,
      'INSUFFICIENT_ROLE',
      403
    );
    this.name = 'InsufficientRoleError';
    this.userRole = userRole;
    this.requiredRole = requiredRole;
  }
}

/**
 * Role hierarchy levels
 * Higher number = more permissions
 */
const ROLE_HIERARCHY: Record<UserRole, number> = {
  admin: 3,
  staff: 2,
  client: 1,
};

/**
 * Check if a user role has sufficient permissions for a required role
 *
 * @param userRole - The user's current role
 * @param requiredRole - The minimum required role
 * @returns true if user has sufficient permissions
 */
export function hasPermission(userRole: UserRole, requiredRole: UserRole): boolean {
  const userLevel = ROLE_HIERARCHY[userRole] ?? 0;
  const requiredLevel = ROLE_HIERARCHY[requiredRole] ?? 0;
  return userLevel >= requiredLevel;
}

/**
 * Verify that a user has the required role
 *
 * @param userRole - The user's current role
 * @param requiredRole - The minimum required role
 * @throws InsufficientRoleError if user lacks required role (Requirement 7.3)
 */
export function requireRole(userRole: UserRole, requiredRole: UserRole): void {
  if (!hasPermission(userRole, requiredRole)) {
    throw new InsufficientRoleError(userRole, requiredRole);
  }
}

/**
 * Authenticated user context for API routes
 */
export interface AuthenticatedContext {
  userId: string;
  email: string;
  role: UserRole;
  tenantId: string;
  tenantSlug: string;
}

/**
 * Verify that a request is authenticated
 *
 * @param context - The authentication context (may be null/undefined)
 * @returns The authenticated context
 * @throws UnauthenticatedError if not authenticated (Requirement 7.2)
 */
export function requireAuth(
  context: AuthenticatedContext | null | undefined
): AuthenticatedContext {
  if (!context || !context.userId) {
    throw new UnauthenticatedError();
  }
  return context;
}

/**
 * Verify authentication and role in one call
 *
 * @param context - The authentication context (may be null/undefined)
 * @param requiredRole - The minimum required role
 * @returns The authenticated context
 * @throws UnauthenticatedError if not authenticated (Requirement 7.2)
 * @throws InsufficientRoleError if role is insufficient (Requirement 7.3)
 */
export function requireAuthWithRole(
  context: AuthenticatedContext | null | undefined,
  requiredRole: UserRole
): AuthenticatedContext {
  const authContext = requireAuth(context);
  requireRole(authContext.role, requiredRole);
  return authContext;
}

/**
 * Permission check result
 */
export interface PermissionCheckResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Check multiple permissions at once
 *
 * @param userRole - The user's current role
 * @param requiredRoles - Array of roles, user must have at least one
 * @returns Permission check result
 */
export function checkAnyPermission(
  userRole: UserRole,
  requiredRoles: UserRole[]
): PermissionCheckResult {
  for (const role of requiredRoles) {
    if (hasPermission(userRole, role)) {
      return { allowed: true };
    }
  }
  return {
    allowed: false,
    reason: `Requires one of: ${requiredRoles.join(', ')}`,
  };
}

/**
 * Get the role hierarchy level for a role
 *
 * @param role - The role to check
 * @returns The hierarchy level (higher = more permissions)
 */
export function getRoleLevel(role: UserRole): number {
  return ROLE_HIERARCHY[role] ?? 0;
}

/**
 * Get all roles that have at least the specified permission level
 *
 * @param minimumRole - The minimum role level
 * @returns Array of roles with sufficient permissions
 */
export function getRolesWithPermission(minimumRole: UserRole): UserRole[] {
  const minimumLevel = ROLE_HIERARCHY[minimumRole] ?? 0;
  return (Object.entries(ROLE_HIERARCHY) as [UserRole, number][])
    .filter(([, level]) => level >= minimumLevel)
    .map(([role]) => role);
}
