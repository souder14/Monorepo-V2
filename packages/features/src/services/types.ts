/**
 * Service feature types
 * 
 * Types and interfaces for service management functionality.
 */

import type { Decimal } from '@prisma/client/runtime/library';

/**
 * Service entity type with selected fields for performance
 */
export interface Service {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: Decimal;
  category: string;
  color: string;
  isActive: boolean;
  requiresDeposit: boolean;
  depositAmount: Decimal;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Input for creating a new service
 */
export interface CreateServiceInput {
  tenantId: string;
  name: string;
  description?: string;
  durationMinutes: number;
  price: number;
  category?: string;
  color?: string;
  requiresDeposit?: boolean;
  depositAmount?: number;
}

/**
 * Input for updating a service
 */
export interface UpdateServiceInput {
  name?: string;
  description?: string | null;
  durationMinutes?: number;
  price?: number;
  category?: string;
  color?: string;
  isActive?: boolean;
  requiresDeposit?: boolean;
  depositAmount?: number;
}

/**
 * Filter options for querying services
 */
export interface ServiceFilter {
  tenantId: string;
  category?: string;
  isActive?: boolean;
}

/**
 * Service repository interface
 */
export interface IServiceRepository {
  findById(id: string): Promise<Service | null>;
  findByTenant(tenantId: string): Promise<Service[]>;
  findByCategory(tenantId: string, category: string): Promise<Service[]>;
  findActive(tenantId: string): Promise<Service[]>;
  create(data: CreateServiceInput): Promise<Service>;
  update(id: string, data: UpdateServiceInput): Promise<Service>;
  delete(id: string): Promise<void>;
}
