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
