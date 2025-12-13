/**
 * Service Service
 * 
 * Business logic for service operations including validation,
 * creation, updates, and deactivation with booking checks.
 */

import type { PrismaClient } from '@prisma/client';
import { NotFoundError, ValidationError, ConflictError } from '../shared/errors';
import type {
  IServiceRepository,
  Service,
  CreateServiceInput,
  UpdateServiceInput,
} from './types';

/**
 * Dependencies for ServiceService
 */
export interface ServiceServiceDeps {
  serviceRepo: IServiceRepository;
  prisma: PrismaClient;
}

export class ServiceService {
  private readonly serviceRepo: IServiceRepository;
  private readonly prisma: PrismaClient;

  constructor(deps: ServiceServiceDeps) {
    this.serviceRepo = deps.serviceRepo;
    this.prisma = deps.prisma;
  }

  /**
   * Validate service creation input
   * @throws ValidationError if validation fails
   */
  private validateCreateInput(input: CreateServiceInput): void {
    // Validate name
    if (!input.name || input.name.trim().length === 0) {
      throw new ValidationError('Service name is required', 'name');
    }

    // Validate duration
    if (input.durationMinutes === undefined || input.durationMinutes === null) {
      throw new ValidationError('Service duration is required', 'durationMinutes');
    }
    if (input.durationMinutes <= 0) {
      throw new ValidationError('Service duration must be positive', 'durationMinutes');
    }

    // Validate price
    if (input.price === undefined || input.price === null) {
      throw new ValidationError('Service price is required', 'price');
    }
    if (input.price < 0) {
      throw new ValidationError('Service price cannot be negative', 'price');
    }

    // Validate deposit amount if provided
    if (input.depositAmount !== undefined && input.depositAmount < 0) {
      throw new ValidationError('Deposit amount cannot be negative', 'depositAmount');
    }
  }

  /**
   * Validate service update input
   * @throws ValidationError if validation fails
   */
  private validateUpdateInput(input: UpdateServiceInput): void {
    // Validate name if provided
    if (input.name !== undefined && input.name.trim().length === 0) {
      throw new ValidationError('Service name cannot be empty', 'name');
    }

    // Validate duration if provided
    if (input.durationMinutes !== undefined && input.durationMinutes <= 0) {
      throw new ValidationError('Service duration must be positive', 'durationMinutes');
    }

    // Validate price if provided
    if (input.price !== undefined && input.price < 0) {
      throw new ValidationError('Service price cannot be negative', 'price');
    }

    // Validate deposit amount if provided
    if (input.depositAmount !== undefined && input.depositAmount < 0) {
      throw new ValidationError('Deposit amount cannot be negative', 'depositAmount');
    }
  }

  /**
   * Check if service has future confirmed bookings
   * @param serviceId - Service UUID
   * @returns true if service has future confirmed bookings
   */
  private async hasFutureConfirmedBookings(serviceId: string): Promise<boolean> {
    const count = await this.prisma.booking.count({
      where: {
        serviceId,
        status: 'confirmed',
        startTime: { gt: new Date() },
      },
    });

    return count > 0;
  }

  /**
   * Create a new service with validation
   * 
   * @param input - Service creation input
   * @returns Created service
   * @throws ValidationError if required fields are missing or invalid
   */
  async createService(input: CreateServiceInput): Promise<Service> {
    this.validateCreateInput(input);

    return this.serviceRepo.create({
      ...input,
      name: input.name.trim(),
    });
  }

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
  async updateService(serviceId: string, input: UpdateServiceInput): Promise<Service> {
    // Verify service exists
    const existing = await this.serviceRepo.findById(serviceId);
    if (!existing) {
      throw new NotFoundError('Service', serviceId);
    }

    this.validateUpdateInput(input);

    // Check deactivation constraint
    if (input.isActive === false && existing.isActive) {
      const hasFutureBookings = await this.hasFutureConfirmedBookings(serviceId);
      if (hasFutureBookings) {
        throw new ConflictError(
          'Cannot deactivate service with future confirmed bookings'
        );
      }
    }

    // Trim name if provided
    const updateData = { ...input };
    if (updateData.name) {
      updateData.name = updateData.name.trim();
    }

    return this.serviceRepo.update(serviceId, updateData);
  }

  /**
   * Get a service by ID
   * 
   * @param serviceId - Service UUID
   * @returns Service
   * @throws NotFoundError if service doesn't exist
   */
  async getServiceById(serviceId: string): Promise<Service> {
    const service = await this.serviceRepo.findById(serviceId);
    if (!service) {
      throw new NotFoundError('Service', serviceId);
    }
    return service;
  }

  /**
   * List all services for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of services
   */
  async listServices(tenantId: string): Promise<Service[]> {
    return this.serviceRepo.findByTenant(tenantId);
  }

  /**
   * List active services for booking purposes
   * 
   * Returns only active services sorted by category then name.
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of active services sorted by category and name
   */
  async listActiveServices(tenantId: string): Promise<Service[]> {
    return this.serviceRepo.findActive(tenantId);
  }

  /**
   * List services by category
   * 
   * @param tenantId - Tenant UUID
   * @param category - Service category
   * @returns Array of services in the category
   */
  async listServicesByCategory(tenantId: string, category: string): Promise<Service[]> {
    return this.serviceRepo.findByCategory(tenantId, category);
  }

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
  async deactivateService(serviceId: string): Promise<Service> {
    return this.updateService(serviceId, { isActive: false });
  }

  /**
   * Activate a service
   * 
   * @param serviceId - Service UUID
   * @returns Updated service
   * @throws NotFoundError if service doesn't exist
   */
  async activateService(serviceId: string): Promise<Service> {
    return this.updateService(serviceId, { isActive: true });
  }

  /**
   * Delete a service
   * 
   * @param serviceId - Service UUID
   * @throws NotFoundError if service doesn't exist
   * @throws ConflictError if service has any bookings
   */
  async deleteService(serviceId: string): Promise<void> {
    // Verify service exists
    const existing = await this.serviceRepo.findById(serviceId);
    if (!existing) {
      throw new NotFoundError('Service', serviceId);
    }

    // Check for any bookings (not just future ones)
    const bookingCount = await this.prisma.booking.count({
      where: { serviceId },
    });

    if (bookingCount > 0) {
      throw new ConflictError(
        'Cannot delete service with existing bookings. Consider deactivating instead.'
      );
    }

    await this.serviceRepo.delete(serviceId);
  }
}
