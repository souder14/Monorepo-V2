export { BookingError, ConflictError, ErrorWithCode, NotFoundError, TenantInactiveError, ValidationError } from './shared/errors.mjs';
export { BaseRepository, IEventEmitter, ServiceContext, TenantScopedRepository } from './shared/types.mjs';
export { AuthError, AuthRepository, AuthService, AuthUser, AuthenticatedContext, CreateAuthUserInput, CreateOAuthAccountInput, CreateUserWithAuthInput, IAuthRepository, IAuthService, InsufficientRoleError, JwtPayload, JwtValidationError, JwtValidationResult, JwtValidator, OAuthAccount, OAuthProfile, PermissionCheckResult, ResetToken, ResolvedTenantContext, TenantAccessDeniedError, TenantContextError, TenantLookupFn, TenantResolutionContext, UnauthenticatedError, UserWithAuth, checkAnyPermission, createTenantVerificationMiddleware, extractSubdomain, extractTenantFromRoute, getRoleLevel, getRolesWithPermission, hasPermission, requireAuth, requireAuthWithRole, requireRole, resolveTenantContext, sanitizeSession, userBelongsToTenant, verifyUserTenantAccess } from './auth/index.mjs';
export { Booking, BookingEvent, BookingEventType, BookingFilter, BookingRepository, BookingService, BookingServiceDeps, BookingStatus, CreateBookingInput, IBookingRepository, IBookingService, UpdateBookingInput, VALID_STATUS_TRANSITIONS } from './bookings/index.mjs';
export { C as CreateUserInput, I as IUserRepository, b as JsonArray, a as JsonObject, J as JsonValue, d as UpdateUserInput, c as User, U as UserRole } from './types-Cq-gi9Kz.mjs';
export { UserRepository, UserService, UserServiceDeps } from './users/index.mjs';
export { AvailabilityQuery, AvailabilityService, IAvailabilityService, TimeSlot } from './availability/index.mjs';
export { CreateServiceInput, IServiceRepository, Service, ServiceFilter, ServiceRepository, ServiceService, ServiceServiceDeps, UpdateServiceInput } from './services/index.mjs';
export { Break, CreateStaffInput, DaySchedule, IStaffRepository, Staff, StaffFilter, StaffRepository, StaffService, StaffServiceDeps, UpdateStaffInput, WorkingHours } from './staff/index.mjs';
export { CreateTenantInput, ITenantRepository, Tenant, TenantRepository, TenantService, TenantServiceDeps, UpdateTenantInput } from './tenants/index.mjs';
import { PrismaClient } from '@prisma/client';
import { JsonValue } from '@prisma/client/runtime/library';

/**
 * Onboarding feature types
 *
 * Types and interfaces for onboarding session management.
 */

/**
 * Onboarding step states
 */
type OnboardingStep = 'WELCOME' | 'PHONE_VERIFICATION' | 'SCHEDULE_INPUT' | 'SCHEDULE_CONFIRM' | 'SERVICE_INPUT' | 'SERVICE_CONFIRM' | 'INTEGRATIONS' | 'DEPOSITS' | 'COMPLETE';
/**
 * OnboardingSession entity type with selected fields
 */
interface OnboardingSession {
    id: string;
    tenantId: string;
    currentStep: OnboardingStep;
    messages: JsonValue;
    createdAt: Date;
    updatedAt: Date;
}
/**
 * Input for creating a new onboarding session
 */
interface CreateOnboardingSessionInput {
    tenantId: string;
    currentStep?: OnboardingStep;
    messages?: JsonValue;
}
/**
 * Input for updating an onboarding session
 */
interface UpdateOnboardingSessionInput {
    currentStep?: OnboardingStep;
    messages?: JsonValue;
}
/**
 * Onboarding repository interface
 */
interface IOnboardingRepository {
    saveSession(data: CreateOnboardingSessionInput): Promise<OnboardingSession>;
    loadSession(tenantId: string): Promise<OnboardingSession | null>;
    updateStep(tenantId: string, step: OnboardingStep): Promise<OnboardingSession>;
    updateMessages(tenantId: string, messages: JsonValue): Promise<OnboardingSession>;
    markComplete(tenantId: string): Promise<OnboardingSession>;
}

/**
 * Onboarding Repository
 *
 * Data access layer for onboarding session operations.
 * Uses select instead of include for performance and security.
 */

declare class OnboardingRepository implements IOnboardingRepository {
    private readonly prisma;
    constructor(prisma: PrismaClient);
    /**
     * Save a new onboarding session or update existing one
     * Uses upsert to handle both create and update scenarios
     * @param data - Session creation input
     * @returns Created or updated session
     */
    saveSession(data: CreateOnboardingSessionInput): Promise<OnboardingSession>;
    /**
     * Load an onboarding session for a tenant
     * @param tenantId - Tenant UUID
     * @returns Session or null if not found
     */
    loadSession(tenantId: string): Promise<OnboardingSession | null>;
    /**
     * Update the current step of an onboarding session
     * @param tenantId - Tenant UUID
     * @param step - New step
     * @returns Updated session
     * @throws Error if session not found
     */
    updateStep(tenantId: string, step: OnboardingStep): Promise<OnboardingSession>;
    /**
     * Update the messages of an onboarding session
     * @param tenantId - Tenant UUID
     * @param messages - New messages array
     * @returns Updated session
     * @throws Error if session not found
     */
    updateMessages(tenantId: string, messages: JsonValue): Promise<OnboardingSession>;
    /**
     * Mark an onboarding session as complete
     * @param tenantId - Tenant UUID
     * @returns Updated session
     * @throws Error if session not found
     */
    markComplete(tenantId: string): Promise<OnboardingSession>;
}

export { type CreateOnboardingSessionInput, type IOnboardingRepository, OnboardingRepository, type OnboardingSession, type OnboardingStep, type UpdateOnboardingSessionInput };
