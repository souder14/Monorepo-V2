/**
 * Authentication feature module
 *
 * Exports authentication types, repository, and service.
 */

export { AuthRepository } from './AuthRepository';
export { AuthService, AuthError } from './AuthService';
export type { IAuthService } from './AuthService';
export {
  JwtValidator,
  JwtValidationError,
  sanitizeSession,
} from './JwtValidator';
export type {
  JwtPayload,
  JwtValidationResult,
} from './JwtValidator';
export {
  TenantAccessDeniedError,
  TenantContextError,
  verifyUserTenantAccess,
  userBelongsToTenant,
  extractSubdomain,
  extractTenantFromRoute,
  resolveTenantContext,
  createTenantVerificationMiddleware,
} from './TenantVerification';
export type {
  TenantResolutionContext,
  ResolvedTenantContext,
  TenantLookupFn,
} from './TenantVerification';
export {
  UnauthenticatedError,
  InsufficientRoleError,
  hasPermission,
  requireRole,
  requireAuth,
  requireAuthWithRole,
  checkAnyPermission,
  getRoleLevel,
  getRolesWithPermission,
} from './RouteProtection';
export type {
  AuthenticatedContext,
  PermissionCheckResult,
} from './RouteProtection';
export type {
  UserWithAuth,
  OAuthAccount,
  ResetToken,
  CreateUserWithAuthInput,
  CreateOAuthAccountInput,
  IAuthRepository,
  AuthUser,
  OAuthProfile,
  CreateAuthUserInput,
} from './types';
