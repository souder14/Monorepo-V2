/**
 * Service Repository
 * 
 * Data access layer for service operations.
 * Uses select instead of include for performance and security.
 */

import type { PrismaClient } from '@prisma/client';
import type {
  Service,
  CreateServiceInput,
  UpdateServiceInput,
  IServiceRepository,
} from './types';

/**
 * Select fields for service queries - ensures consistent field selection
 * and prevents accidental exposure of sensitive data
 */
const serviceSelect = {
  id: true,
  tenantId: true,
  name: true,
  description: true,
  durationMinutes: true,
  price: true,
  category: true,
  color: true,
  isActive: true,
  requiresDeposit: true,
  depositAmount: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class ServiceRepository implements IServiceRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Find a service by ID
   * @param id - Service UUID
   * @returns Service or null if not found
   */
  async findById(id: string): Promise<Service | null> {
    const service = await this.prisma.service.findUnique({
      where: { id },
      select: serviceSelect,
    });

    return service;
  }

  /**
   * Find all services for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of services
   */
  async findByTenant(tenantId: string): Promise<Service[]> {
    const services = await this.prisma.service.findMany({
      where: { tenantId },
      select: serviceSelect,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });

    return services;
  }

  /**
   * Find services by category for a tenant
   * @param tenantId - Tenant UUID
   * @param category - Service category
   * @returns Array of services in the category
   */
  async findByCategory(tenantId: string, category: string): Promise<Service[]> {
    const services = await this.prisma.service.findMany({
      where: { tenantId, category },
      select: serviceSelect,
      orderBy: { name: 'asc' },
    });

    return services;
  }

  /**
   * Find active services for a tenant, sorted by category then name
   * Used for booking service selection
   * @param tenantId - Tenant UUID
   * @returns Array of active services sorted by category and name
   */
  async findActive(tenantId: string): Promise<Service[]> {
    const services = await this.prisma.service.findMany({
      where: { tenantId, isActive: true },
      select: serviceSelect,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });

    return services;
  }

  /**
   * Create a new service
   * @param data - Service creation input
   * @returns Created service
   */
  async create(data: CreateServiceInput): Promise<Service> {
    const service = await this.prisma.service.create({
      data: {
        tenantId: data.tenantId,
        name: data.name,
        description: data.description,
        durationMinutes: data.durationMinutes,
        price: data.price,
        category: data.category ?? 'general',
        color: data.color ?? '#0ea5e9',
        requiresDeposit: data.requiresDeposit ?? false,
        depositAmount: data.depositAmount ?? 0,
      },
      select: serviceSelect,
    });

    return service;
  }

  /**
   * Update an existing service
   * @param id - Service UUID
   * @param data - Fields to update
   * @returns Updated service
   */
  async update(id: string, data: UpdateServiceInput): Promise<Service> {
    const service = await this.prisma.service.update({
      where: { id },
      data,
      select: serviceSelect,
    });

    return service;
  }

  /**
   * Delete a service
   * @param id - Service UUID
   */
  async delete(id: string): Promise<void> {
    await this.prisma.service.delete({
      where: { id },
    });
  }
}
