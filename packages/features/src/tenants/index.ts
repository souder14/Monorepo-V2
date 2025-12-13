/**
 * Tenant feature package
 * 
 * Exports repository, service, and types for tenant management.
 */

export { TenantRepository } from './TenantRepository';
export { TenantService } from './TenantService';
export type { TenantResolutionContext, TenantServiceDeps } from './TenantService';
export type {
  Tenant,
  CreateTenantInput,
  UpdateTenantInput,
  ITenantRepository,
} from './types';
