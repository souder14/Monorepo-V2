import { PrismaClient } from '@prisma/client';
import { JsonValue } from '@prisma/client/runtime/library';

/**
 * Tenant feature types
 *
 * Types and interfaces for tenant management functionality.
 */

/**
 * Tenant entity type with selected fields for performance
 */
interface Tenant {
    id: string;
    slug: string;
    businessName: string;
    subdomain: string;
    isActive: boolean;
    settings: JsonValue;
    aiConfig: JsonValue;
    aiCredits: number;
    onboardingCompleted: boolean;
    onboardingCompletedAt: Date | null;
    phoneNumber: string | null;
    phoneVerified: boolean;
    depositEnabled: boolean;
    createdAt: Date;
    updatedAt: Date;
}
/**
 * Input for creating a new tenant
 */
interface CreateTenantInput {
    slug: string;
    businessName: string;
    subdomain: string;
    settings?: JsonValue;
    aiConfig?: JsonValue;
}
/**
 * Input for updating a tenant
 */
interface UpdateTenantInput {
    businessName?: string;
    settings?: JsonValue;
    aiConfig?: JsonValue;
    aiCredits?: number;
    isActive?: boolean;
}
/**
 * Tenant repository interface
 */
interface ITenantRepository {
    findById(id: string): Promise<Tenant | null>;
    findBySlug(slug: string): Promise<Tenant | null>;
    findBySubdomain(subdomain: string): Promise<Tenant | null>;
    create(data: CreateTenantInput): Promise<Tenant>;
    update(id: string, data: UpdateTenantInput): Promise<Tenant>;
    updatePhoneNumber(id: string, phoneNumber: string): Promise<Tenant>;
    markPhoneVerified(id: string): Promise<Tenant>;
    updateDepositPreference(id: string, enabled: boolean): Promise<Tenant>;
    markOnboardingComplete(id: string): Promise<Tenant>;
}

/**
 * Tenant Repository
 *
 * Data access layer for tenant operations.
 * Uses select instead of include for performance and security.
 */

declare class TenantRepository implements ITenantRepository {
    private readonly prisma;
    constructor(prisma: PrismaClient);
    /**
     * Find a tenant by ID
     * @param id - Tenant UUID
     * @returns Tenant or null if not found
     */
    findById(id: string): Promise<Tenant | null>;
    /**
     * Find a tenant by slug
     * @param slug - Unique tenant slug
     * @returns Tenant or null if not found
     */
    findBySlug(slug: string): Promise<Tenant | null>;
    /**
     * Find a tenant by subdomain
     * @param subdomain - Unique tenant subdomain
     * @returns Tenant or null if not found
     */
    findBySubdomain(subdomain: string): Promise<Tenant | null>;
    /**
     * Create a new tenant
     * @param data - Tenant creation input
     * @returns Created tenant
     */
    create(data: CreateTenantInput): Promise<Tenant>;
    /**
     * Update an existing tenant
     * @param id - Tenant UUID
     * @param data - Fields to update
     * @returns Updated tenant
     */
    update(id: string, data: UpdateTenantInput): Promise<Tenant>;
    /**
     * Update tenant phone number
     * @param id - Tenant UUID
     * @param phoneNumber - Normalized phone number
     * @returns Updated tenant
     */
    updatePhoneNumber(id: string, phoneNumber: string): Promise<Tenant>;
    /**
     * Mark tenant phone as verified
     * @param id - Tenant UUID
     * @returns Updated tenant
     */
    markPhoneVerified(id: string): Promise<Tenant>;
    /**
     * Update tenant deposit preference
     * @param id - Tenant UUID
     * @param enabled - Whether deposits are enabled
     * @returns Updated tenant
     */
    updateDepositPreference(id: string, enabled: boolean): Promise<Tenant>;
    /**
     * Mark tenant onboarding as complete
     * @param id - Tenant UUID
     * @returns Updated tenant
     */
    markOnboardingComplete(id: string): Promise<Tenant>;
}

/**
 * Tenant Service
 *
 * Business logic for tenant operations including resolution from
 * requests and activation/deactivation management.
 */

/**
 * Request context for tenant resolution
 */
interface TenantResolutionContext {
    subdomain?: string;
    slug?: string;
}
/**
 * Dependencies for TenantService
 */
interface TenantServiceDeps {
    tenantRepo: ITenantRepository;
}
declare class TenantService {
    private readonly tenantRepo;
    constructor(deps: TenantServiceDeps);
    /**
     * Resolve tenant from request context (subdomain or slug)
     *
     * Priority: subdomain > slug
     *
     * @param context - Request context containing subdomain or slug
     * @returns Resolved tenant or null if not found
     */
    resolveTenant(context: TenantResolutionContext): Promise<Tenant | null>;
    /**
     * Get tenant by ID
     *
     * @param id - Tenant UUID
     * @returns Tenant
     * @throws NotFoundError if tenant doesn't exist
     */
    getTenantById(id: string): Promise<Tenant>;
    /**
     * Activate a tenant
     *
     * @param tenantId - Tenant UUID
     * @returns Updated tenant
     * @throws NotFoundError if tenant doesn't exist
     */
    activateTenant(tenantId: string): Promise<Tenant>;
    /**
     * Deactivate a tenant
     *
     * Deactivated tenants cannot create new bookings but existing
     * data remains queryable.
     *
     * @param tenantId - Tenant UUID
     * @returns Updated tenant
     * @throws NotFoundError if tenant doesn't exist
     */
    deactivateTenant(tenantId: string): Promise<Tenant>;
    /**
     * Check if a tenant is active
     *
     * @param tenantId - Tenant UUID
     * @returns true if tenant is active
     * @throws NotFoundError if tenant doesn't exist
     */
    isTenantActive(tenantId: string): Promise<boolean>;
    /**
     * Ensure tenant is active, throwing if not
     *
     * Use this before operations that require an active tenant
     * (e.g., creating bookings)
     *
     * @param tenantId - Tenant UUID
     * @throws NotFoundError if tenant doesn't exist
     * @throws TenantInactiveError if tenant is deactivated
     */
    ensureTenantActive(tenantId: string): Promise<Tenant>;
    /**
     * Update tenant settings
     *
     * @param tenantId - Tenant UUID
     * @param data - Fields to update
     * @returns Updated tenant
     * @throws NotFoundError if tenant doesn't exist
     */
    updateTenant(tenantId: string, data: UpdateTenantInput): Promise<Tenant>;
}

export { type CreateTenantInput, type ITenantRepository, type Tenant, TenantRepository, type TenantResolutionContext, TenantService, type TenantServiceDeps, type UpdateTenantInput };
