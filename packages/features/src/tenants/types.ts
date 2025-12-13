/**
 * Tenant feature types
 * 
 * Types and interfaces for tenant management functionality.
 */

/**
 * JSON value type for settings fields
 */
export type JsonValue = string | number | boolean | null | JsonObject | JsonArray;
export type JsonObject = { [key: string]: JsonValue };
export type JsonArray = JsonValue[];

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
}
