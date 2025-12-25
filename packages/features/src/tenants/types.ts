/**
 * Tenant feature types
 * 
 * Types and interfaces for tenant management functionality.
 */

import type { JsonValue } from '@prisma/client/runtime/library';

export type { JsonValue };

/**
 * Tenant entity type with selected fields for performance
 * 
 * @remarks
 * PII Handling:
 * - phoneNumber contains Personally Identifiable Information
 * - Must be encrypted at rest per compliance requirements
 * - Never log phoneNumber in application logs
 * - Subject to GDPR/CCPA data retention and deletion policies
 * 
 * Field Constraints:
 * - When onboardingCompleted is true, onboardingCompletedAt MUST be non-null
 * - When onboardingCompleted is false, onboardingCompletedAt MUST be null
 * - When phoneNumber is null, phoneVerified MUST be false
 * - When phoneNumber is non-null, phoneVerified can be either true or false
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
  /** 
   * PII: Phone number in E.164 format (e.g., +14155552671)
   * @security Must be encrypted at rest, never logged
   */
  phoneNumber: string | null;
  /** 
   * Phone verification status
   * @invariant When phoneNumber is null, this MUST be false
   */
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
  updateSettings(id: string, settings: Record<string, unknown>): Promise<Tenant>;
}
