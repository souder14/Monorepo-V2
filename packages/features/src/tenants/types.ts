/**
 * Tenant feature types
 * 
 * Types and interfaces for tenant management functionality.
 */

import type { JsonValue } from '@prisma/client/runtime/library';

export type { JsonValue };

/**
 * Tenant entity type with selected fields for performance
 */
export interface Tenant {
  id: string;
  slug: string;
  businessName: string;
  subdomain: string;
  isActive: boolean;
  settings: JsonValue;
  aiConfig: JsonValue;
  aiCredits: number;
  // Onboarding fields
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
export interface CreateTenantInput {
  slug: string;
  businessName: string;
  subdomain: string;
  settings?: JsonValue;
  aiConfig?: JsonValue;
}

/**
 * Input for updating a tenant
 */
export interface UpdateTenantInput {
  businessName?: string;
  settings?: JsonValue;
  aiConfig?: JsonValue;
  aiCredits?: number;
  isActive?: boolean;
}

/**
 * Tenant repository interface
 */
export interface ITenantRepository {
  findById(id: string): Promise<Tenant | null>;
  findBySlug(slug: string): Promise<Tenant | null>;
  findBySubdomain(subdomain: string): Promise<Tenant | null>;
  create(data: CreateTenantInput): Promise<Tenant>;
  update(id: string, data: UpdateTenantInput): Promise<Tenant>;
  // Onboarding methods
  updatePhoneNumber(id: string, phoneNumber: string): Promise<Tenant>;
  markPhoneVerified(id: string): Promise<Tenant>;
  updateDepositPreference(id: string, enabled: boolean): Promise<Tenant>;
  markOnboardingComplete(id: string): Promise<Tenant>;
}
