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
  findSensitiveFields,
  sanitizeSession,
  SENSITIVE_FIELDS,
} from './JwtValidator';
export type {
  JwtPayload,
  JwtValidationResult,
} from './JwtValidator';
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
