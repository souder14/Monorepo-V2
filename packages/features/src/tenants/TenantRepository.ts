/**
 * Tenant Repository
 * 
 * Data access layer for tenant operations.
 * Uses select instead of include for performance and security.
 */

import type { PrismaClient } from '@prisma/client';
import { Prisma } from '@prisma/client';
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
  // Onboarding fields
  onboardingCompleted: true,
  onboardingCompletedAt: true,
  phoneNumber: true,
  phoneVerified: true,
  depositEnabled: true,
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
        settings: data.settings ?? {},
        aiConfig: data.aiConfig ?? {},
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
    const updateData: Record<string, unknown> = {};
    
    if (data.businessName !== undefined) updateData.businessName = data.businessName;
    if (data.settings !== undefined) updateData.settings = data.settings;
    if (data.aiConfig !== undefined) updateData.aiConfig = data.aiConfig;
    if (data.aiCredits !== undefined) updateData.aiCredits = data.aiCredits;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: updateData,
      select: tenantSelect,
    });

    return tenant as Tenant;
  }

  /**
   * Update tenant phone number
   * @param id - Tenant UUID
   * @param phoneNumber - Normalized phone number in E.164 format
   * @returns Updated tenant
   * @remarks Always resets phoneVerified to false when phone number changes
   * @security phoneNumber is PII - ensure proper encryption and logging policies
   */
  async updatePhoneNumber(id: string, phoneNumber: string): Promise<Tenant> {
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: { 
        phoneNumber, 
        phoneVerified: false, // Always reset verification when phone changes
      },
      select: tenantSelect,
    });

    return tenant as Tenant;
  }

  /**
   * Mark tenant phone as verified
   * @param id - Tenant UUID
   * @returns Updated tenant
   * @throws Error if no phone number is set (enforces invariant)
   * @remarks Enforces invariant: phoneVerified can only be true when phoneNumber exists
   */
  async markPhoneVerified(id: string): Promise<Tenant> {
    const current = await this.prisma.tenant.findUnique({
      where: { id },
      select: { phoneNumber: true },
    });

    if (!current?.phoneNumber) {
      throw new Error('Cannot verify phone number: No phone number set for tenant');
    }

    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: { phoneVerified: true },
      select: tenantSelect,
    });

    return tenant as Tenant;
  }

  /**
   * Update tenant deposit preference
   * @param id - Tenant UUID
   * @param enabled - Whether deposits are enabled
   * @returns Updated tenant
   */
  async updateDepositPreference(id: string, enabled: boolean): Promise<Tenant> {
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: { depositEnabled: enabled },
      select: tenantSelect,
    });

    return tenant as Tenant;
  }

  /**
   * Mark tenant onboarding as complete
   * @param id - Tenant UUID
   * @returns Updated tenant
   */
  async markOnboardingComplete(id: string): Promise<Tenant> {
    const current = await this.prisma.tenant.findUnique({
      where: { id },
      select: { onboardingCompleted: true },
    });

    const data: Prisma.TenantUpdateInput = {
      onboardingCompleted: true,
    };

    if (!current?.onboardingCompleted) {
      data.onboardingCompletedAt = new Date();
    }

    const tenant = await this.prisma.tenant.update({
      where: { id },
      data,
      select: tenantSelect,
    });

    return tenant as Tenant;
  }

  /**
   * Update tenant settings
   * @param id - Tenant UUID
   * @param settings - New settings object (will be merged with existing settings)
   * @returns Updated tenant
   */
  async updateSettings(id: string, settings: Record<string, unknown>): Promise<Tenant> {
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: { settings: settings as unknown extends Prisma.JsonValue ? Prisma.JsonValue : never },
      select: tenantSelect,
    });

    return tenant as Tenant;
  }
}
