/**
 * @avabooking/features - Feature packages
 * 
 * Exports shared utilities, error classes, and types used across
 * all feature packages (bookings, services, users, staff, tenants, availability, onboarding, auth).
 */

// Re-export shared utilities
export * from './shared';

// Re-export feature packages
export * from './auth';
export * from './bookings';
export * from './users';
export * from './availability';
export * from './services';
export * from './staff';

// Re-export tenants with explicit names to avoid conflicts with auth
export {
  TenantRepository,
  TenantService,
} from './tenants';
export type {
  TenantServiceDeps,
  Tenant,
  CreateTenantInput,
  UpdateTenantInput,
  ITenantRepository,
} from './tenants';
// Note: TenantResolutionContext is exported from auth module

// Re-export onboarding
export { OnboardingRepository, OnboardingService } from './onboarding';
export type {
  OnboardingSession,
  OnboardingStep,
  CreateOnboardingSessionInput,
  UpdateOnboardingSessionInput,
  IOnboardingRepository,
  DaySchedule,
  ServiceItem,
  ILLMProvider,
  ParseResult,
  PhoneVerificationResult,
  OAuthInitResult,
  DepositResult,
  OnboardingServiceDeps,
} from './onboarding';
