/**
 * Tenant Repository
 * 
 * Data access layer for tenant operations.
 * Uses select instead of include for performance and security.
 */

import type { PrismaClient, Prisma } from '@prisma/client';
import type {
  Tenant,
  CreateTenantInput,
  UpdateTenantInput,
  ITenantRepository,
} from './types';

/**
 * Select fields for tenant queries - ensures consistent field selection
 * and prevents accidental exposure of sensitive data
 */
const tenantSelect = {
  id: true,
  slug: true,
  businessName: true,
  subdomain: true,
  isActive: true,
  settings: true,
  aiConfig: true,
  aiCredits: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class TenantRepository implements ITenantRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Find a tenant by ID
   * @param id - Tenant UUID
   * @returns Tenant or null if not found
   */
  async findById(id: string): Promise<Tenant | null> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      select: tenantSelect,
    });

    return tenant as Tenant | null;
  }

  /**
   * Find a tenant by slug
   * @param slug - Unique tenant slug
   * @returns Tenant or null if not found
   */
  async findBySlug(slug: string): Promise<Tenant | null> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug },
      select: tenantSelect,
    });

    return tenant as Tenant | null;
  }

  /**
   * Find a tenant by subdomain
   * @param subdomain - Unique tenant subdomain
   * @returns Tenant or null if not found
   */
  async findBySubdomain(subdomain: string): Promise<Tenant | null> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { subdomain },
      select: tenantSelect,
    });

    return tenant as Tenant | null;
  }

  /**
   * Create a new tenant
   * @param data - Tenant creation input
   * @returns Created tenant
   */
  async create(data: CreateTenantInput): Promise<Tenant> {
    const tenant = await this.prisma.tenant.create({
      data: {
        slug: data.slug,
        businessName: data.businessName,
        subdomain: data.subdomain,
        settings: (data.settings ?? {}) as Prisma.InputJsonValue,
        aiConfig: (data.aiConfig ?? {}) as Prisma.InputJsonValue,
      },
      select: tenantSelect,
    });

    return tenant as Tenant;
  }

  /**
   * Update an existing tenant
   * @param id - Tenant UUID
   * @param data - Fields to update
   * @returns Updated tenant
   */
  async update(id: string, data: UpdateTenantInput): Promise<Tenant> {
    const updateData: Prisma.TenantUpdateInput = {
      ...(data.businessName !== undefined && { businessName: data.businessName }),
      ...(data.settings !== undefined && { settings: data.settings as Prisma.InputJsonValue }),
      ...(data.aiConfig !== undefined && { aiConfig: data.aiConfig as Prisma.InputJsonValue }),
      ...(data.aiCredits !== undefined && { aiCredits: data.aiCredits }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
    };

    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: updateData,
      select: tenantSelect,
    });

    return tenant as Tenant;
  }
}
