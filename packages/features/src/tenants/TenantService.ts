/**
 * Tenant Service
 * 
 * Business logic for tenant operations including resolution from
 * requests and activation/deactivation management.
 */

import { NotFoundError, TenantInactiveError } from '../shared/errors';
import type { ITenantRepository, Tenant, UpdateTenantInput } from './types';

/**
 * Request context for tenant resolution
 */
export interface TenantResolutionContext {
  subdomain?: string;
  slug?: string;
}

/**
 * Dependencies for TenantService
 */
export interface TenantServiceDeps {
  tenantRepo: ITenantRepository;
}

export class TenantService {
  private readonly tenantRepo: ITenantRepository;

  constructor(deps: TenantServiceDeps) {
    this.tenantRepo = deps.tenantRepo;
  }

  /**
   * Resolve tenant from request context (subdomain or slug)
   * 
   * Priority: subdomain > slug
   * 
   * @param context - Request context containing subdomain or slug
   * @returns Resolved tenant or null if not found
   */
  async resolveTenant(context: TenantResolutionContext): Promise<Tenant | null> {
    // Try subdomain first (higher priority)
    if (context.subdomain) {
      const tenant = await this.tenantRepo.findBySubdomain(context.subdomain);
      if (tenant) {
        return tenant;
      }
    }

    // Fall back to slug
    if (context.slug) {
      const tenant = await this.tenantRepo.findBySlug(context.slug);
      if (tenant) {
        return tenant;
      }
    }

    return null;
  }

  /**
   * Get tenant by ID
   * 
   * @param id - Tenant UUID
   * @returns Tenant
   * @throws NotFoundError if tenant doesn't exist
   */
  async getTenantById(id: string): Promise<Tenant> {
    const tenant = await this.tenantRepo.findById(id);
    if (!tenant) {
      throw new NotFoundError('Tenant', id);
    }
    return tenant;
  }

  /**
   * Activate a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Updated tenant
   * @throws NotFoundError if tenant doesn't exist
   */
  async activateTenant(tenantId: string): Promise<Tenant> {
    // Verify tenant exists
    const existing = await this.tenantRepo.findById(tenantId);
    if (!existing) {
      throw new NotFoundError('Tenant', tenantId);
    }

    // Already active - return as-is
    if (existing.isActive) {
      return existing;
    }

    return this.tenantRepo.update(tenantId, { isActive: true });
  }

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
  async deactivateTenant(tenantId: string): Promise<Tenant> {
    // Verify tenant exists
    const existing = await this.tenantRepo.findById(tenantId);
    if (!existing) {
      throw new NotFoundError('Tenant', tenantId);
    }

    // Already inactive - return as-is
    if (!existing.isActive) {
      return existing;
    }

    return this.tenantRepo.update(tenantId, { isActive: false });
  }

  /**
   * Check if a tenant is active
   * 
   * @param tenantId - Tenant UUID
   * @returns true if tenant is active
   * @throws NotFoundError if tenant doesn't exist
   */
  async isTenantActive(tenantId: string): Promise<boolean> {
    const tenant = await this.getTenantById(tenantId);
    return tenant.isActive;
  }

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
  async ensureTenantActive(tenantId: string): Promise<Tenant> {
    const tenant = await this.getTenantById(tenantId);
    if (!tenant.isActive) {
      throw new TenantInactiveError(tenantId);
    }
    return tenant;
  }

  /**
   * Update tenant settings
   * 
   * @param tenantId - Tenant UUID
   * @param data - Fields to update
   * @returns Updated tenant
   * @throws NotFoundError if tenant doesn't exist
   */
  async updateTenant(tenantId: string, data: UpdateTenantInput): Promise<Tenant> {
    // Verify tenant exists
    const existing = await this.tenantRepo.findById(tenantId);
    if (!existing) {
      throw new NotFoundError('Tenant', tenantId);
    }

    return this.tenantRepo.update(tenantId, data);
  }
}
