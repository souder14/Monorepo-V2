import { PrismaClient } from '@prisma/client';
import { I as IServiceRepository, S as Service, C as CreateServiceInput, U as UpdateServiceInput } from '../types-DZu4DF9M.mjs';
export { a as ServiceFilter } from '../types-DZu4DF9M.mjs';
import '@prisma/client/runtime/library';

/**
 * Service Repository
 *
 * Data access layer for service operations.
 * Uses select instead of include for performance and security.
 */

declare class ServiceRepository implements IServiceRepository {
    private readonly prisma;
    constructor(prisma: PrismaClient);
    /**
     * Find a service by ID
     * @param id - Service UUID
     * @returns Service or null if not found
     */
    findById(id: string): Promise<Service | null>;
    /**
     * Find all services for a tenant
     * @param tenantId - Tenant UUID
     * @returns Array of services
     */
    findByTenant(tenantId: string): Promise<Service[]>;
    /**
     * Find services by category for a tenant
     * @param tenantId - Tenant UUID
     * @param category - Service category
     * @returns Array of services in the category
     */
    findByCategory(tenantId: string, category: string): Promise<Service[]>;
    /**
     * Find active services for a tenant, sorted by category then name
     * Used for booking service selection
     * @param tenantId - Tenant UUID
     * @returns Array of active services sorted by category and name
     */
    findActive(tenantId: string): Promise<Service[]>;
    /**
     * Create a new service
     * @param data - Service creation input
     * @returns Created service
     */
    create(data: CreateServiceInput): Promise<Service>;
    /**
     * Update an existing service
     * @param id - Service UUID
     * @param data - Fields to update
     * @returns Updated service
     */
    update(id: string, data: UpdateServiceInput): Promise<Service>;
    /**
     * Delete a service
     * @param id - Service UUID
     */
    delete(id: string): Promise<void>;
}

/**
 * Service Service
 *
 * Business logic for service operations including validation,
 * creation, updates, and deactivation with booking checks.
 */

/**
 * Dependencies for ServiceService
 */
interface ServiceServiceDeps {
    serviceRepo: IServiceRepository;
    prisma: PrismaClient;
}
declare class ServiceService {
    private readonly serviceRepo;
    private readonly prisma;
    constructor(deps: ServiceServiceDeps);
    /**
     * Validate service creation input
     * @throws ValidationError if validation fails
     */
    private validateCreateInput;
    /**
     * Validate service update input
     * @throws ValidationError if validation fails
     */
    private validateUpdateInput;
    /**
     * Check if service has future confirmed bookings
     * @param serviceId - Service UUID
     * @returns true if service has future confirmed bookings
     */
    private hasFutureConfirmedBookings;
    /**
     * Create a new service with validation
     *
     * @param input - Service creation input
     * @returns Created service
     * @throws ValidationError if required fields are missing or invalid
     */
    createService(input: CreateServiceInput): Promise<Service>;
    /**
     * Update an existing service
     *
     * Prevents deactivation if service has future confirmed bookings.
     *
     * @param serviceId - Service UUID
     * @param input - Fields to update
     * @returns Updated service
     * @throws NotFoundError if service doesn't exist
     * @throws ValidationError if input is invalid
     * @throws ConflictError if trying to deactivate with future bookings
     */
    updateService(serviceId: string, input: UpdateServiceInput): Promise<Service>;
    /**
     * Get a service by ID
     *
     * @param serviceId - Service UUID
     * @returns Service
     * @throws NotFoundError if service doesn't exist
     */
    getServiceById(serviceId: string): Promise<Service>;
    /**
     * List all services for a tenant
     *
     * @param tenantId - Tenant UUID
     * @returns Array of services
     */
    listServices(tenantId: string): Promise<Service[]>;
    /**
     * List active services for booking purposes
     *
     * Returns only active services sorted by category then name.
     *
     * @param tenantId - Tenant UUID
     * @returns Array of active services sorted by category and name
     */
    listActiveServices(tenantId: string): Promise<Service[]>;
    /**
     * List services by category
     *
     * @param tenantId - Tenant UUID
     * @param category - Service category
     * @returns Array of services in the category
     */
    listServicesByCategory(tenantId: string, category: string): Promise<Service[]>;
    /**
     * Deactivate a service
     *
     * Convenience method for deactivating a service.
     *
     * @param serviceId - Service UUID
     * @returns Updated service
     * @throws NotFoundError if service doesn't exist
     * @throws ConflictError if service has future confirmed bookings
     */
    deactivateService(serviceId: string): Promise<Service>;
    /**
     * Activate a service
     *
     * @param serviceId - Service UUID
     * @returns Updated service
     * @throws NotFoundError if service doesn't exist
     */
    activateService(serviceId: string): Promise<Service>;
    /**
     * Delete a service
     *
     * @param serviceId - Service UUID
     * @throws NotFoundError if service doesn't exist
     * @throws ConflictError if service has any bookings
     */
    deleteService(serviceId: string): Promise<void>;
}

export { CreateServiceInput, IServiceRepository, Service, ServiceRepository, ServiceService, type ServiceServiceDeps, UpdateServiceInput };
