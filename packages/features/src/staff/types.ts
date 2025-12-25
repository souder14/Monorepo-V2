/**
 * Staff feature types
 * 
 * Types and interfaces for staff management functionality.
 */

import type { Decimal } from '@prisma/client/runtime/library';

/**
 * Working hours for a single day
 */
export interface DaySchedule {
  start: string; // "09:00" format
  end: string;   // "17:00" format
  breaks?: Break[];
}

/**
 * Break period within a day
 */
export interface Break {
  start: string;
  end: string;
}

/**
 * Working hours by day of week
 * Key is day number: 0 = Sunday, 6 = Saturday
 * null means the staff member doesn't work that day
 */
export interface WorkingHours {
  [dayOfWeek: number]: DaySchedule | null;
}

/**
 * Staff entity type with selected fields for performance
 */
export interface Staff {
  id: string;
  tenantId: string;
  userId: string | null;
  name: string;
  email: string;
  phone: string | null;
  specialties: string[];
  commissionRate: Decimal;
  workingHours: WorkingHours;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Input for creating a new staff member
 */
export interface CreateStaffInput {
  tenantId: string;
  userId?: string;
  name: string;
  email: string;
  phone?: string;
  specialties?: string[];
  commissionRate?: number;
  workingHours?: WorkingHours;
}

/**
 * Input for upserting a default staff member during onboarding.
 * 
 * This type is specifically designed for onboarding flows where a default staff member
 * (typically the business owner) needs to be created idempotently.
 * 
 * **Uniqueness Constraint:** The upsert operation uses the composite key `tenantId + email`
 * to determine whether to insert a new record or update an existing one.
 * 
 * **"Default" Definition:**
 * - "Default" refers to the initial/primary staff member created during tenant onboarding
 * - Typically represents the business owner or primary contact
 * - There is no boolean "isDefault" flag in the database; "default" is a conceptual designation
 * - Multiple staff members can exist per tenant, but this method is for the first/primary one
 * 
 * **Required Fields:**
 * - `tenantId`: REQUIRED - The tenant this staff member belongs to
 * - `email`: REQUIRED - Used as part of the unique constraint (tenantId + email)
 * - `name`: REQUIRED - The staff member's display name
 * 
 * **Upsert Semantics:**
 * - On insert: Creates new staff with provided values; omitted optional fields use defaults
 * - On conflict (same tenantId + email): Only provided fields overwrite existing values;
 *   omitted optional fields are preserved from the existing record
 * 
 * Example:
 * ```typescript
 * // Existing staff: { name: "John", phone: "+1234567890", specialties: ["haircut"] }
 * // Upsert with: { tenantId, email, name: "John Doe" }
 * // Result: { name: "John Doe", phone: "+1234567890", specialties: ["haircut"] }
 * // (phone and specialties preserved because they were omitted from the upsert)
 * ```
 * 
 * @see IStaffRepository.upsertDefaultStaff for usage details
 */
export interface UpsertDefaultStaffInput {
  /** Tenant UUID - REQUIRED for uniqueness constraint */
  tenantId: string;
  /** Staff member's email - REQUIRED, used with tenantId for unique constraint */
  email: string;
  /** Staff member's display name - REQUIRED */
  name: string;
  /** Optional user ID to link this staff member to a user account */
  userId?: string;
  /** Optional phone number */
  phone?: string;
  /** Optional array of specialty/skill tags */
  specialties?: string[];
  /** Optional commission rate (0-100), defaults to 0 */
  commissionRate?: number;
  /** Optional working hours schedule by day of week */
  workingHours?: WorkingHours;
}

/**
 * Input for updating a staff member
 */
export interface UpdateStaffInput {
  userId?: string | null;
  name?: string;
  email?: string;
  phone?: string | null;
  specialties?: string[];
  commissionRate?: number;
  workingHours?: WorkingHours;
  isActive?: boolean;
}

/**
 * Filter options for querying staff
 */
export interface StaffFilter {
  tenantId: string;
  isActive?: boolean;
}

/**
 * Staff repository interface
 */
export interface IStaffRepository {
  findById(id: string): Promise<Staff | null>;
  findByTenant(tenantId: string): Promise<Staff[]>;
  findByEmail(tenantId: string, email: string): Promise<Staff | null>;
  findActive(tenantId: string): Promise<Staff[]>;
  create(data: CreateStaffInput): Promise<Staff>;
  
  /**
   * Upsert a default staff member for a tenant during onboarding.
   * 
   * This method creates a new staff member or updates an existing one based on the
   * unique constraint `tenantId + email`. It's specifically designed for onboarding flows
   * where a default staff member (typically the business owner) needs to be created
   * idempotently, handling race conditions where concurrent onboarding processes might
   * attempt to create the same default staff member.
   * 
   * **"Default" Staff Definition:**
   * - "Default" refers to the initial/primary staff member created during tenant onboarding
   * - Typically represents the business owner or primary contact person
   * - There is NO boolean "isDefault" flag in the database
   * - "Default" is a conceptual designation, not a database field
   * - Multiple staff members can exist per tenant; this method is for the first/primary one
   * 
   * **Upsert Behavior:**
   * - **Matching Logic**: Uses the composite unique constraint `tenantId + email`
   * - **Insert**: Creates a new staff member if no record exists with the given tenantId + email
   * - **Update**: Only provided fields overwrite existing values; omitted optional fields are preserved
   * - **Partial Updates**: On conflict, only explicitly provided fields are updated
   * - **Idempotent**: Safe to call multiple times with the same tenantId + email
   * 
   * **Uniqueness Constraints:**
   * - Database enforces `@@unique([tenantId, email])` - this is the upsert key
   * - Database also enforces `userId` uniqueness globally (if provided)
   * - Callers MUST provide both `tenantId` and `email` in the input
   * 
   * **When to use this method:**
   * - During tenant onboarding when creating the initial/default staff member
   * - When you need idempotent staff creation (safe to call multiple times)
   * - When handling concurrent onboarding processes that might race to create default staff
   * - When you want to ensure a staff member exists and update it if it does
   * 
   * **When to use `create()` instead:**
   * - When adding additional staff members after onboarding
   * - When you want to enforce uniqueness and fail if a duplicate exists
   * - When you don't need to handle concurrent creation scenarios
   * - When you want an error if the staff member already exists
   * 
   * **Return Value:**
   * - Returns the created or updated staff member with all fields populated
   * - If a record was updated, returns the updated version with new values
   * - If a record was created, returns the newly created staff member
   * 
   * @param data - Staff upsert input with REQUIRED tenantId, email, and name
   * @returns The created or updated staff member
   * @throws Error if the database operation fails (e.g., invalid tenantId, userId conflict)
   * 
   * @example
   * ```typescript
   * // During onboarding, create default staff for business owner
   * const defaultStaff = await staffRepository.upsertDefaultStaff({
   *   tenantId: 'tenant-123',
   *   name: 'John Doe',
   *   email: 'owner@acme.local',
   *   userId: 'user-456', // Optional: link to user account
   *   phone: '+1234567890',
   *   workingHours: { 1: { start: '09:00', end: '17:00' } }
   * });
   * 
   * // Calling again with same tenantId + email will UPDATE only provided fields
   * // Omitted fields (phone, workingHours) are preserved from existing record
   * const updated = await staffRepository.upsertDefaultStaff({
   *   tenantId: 'tenant-123',
   *   name: 'John Smith', // Name changed
   *   email: 'owner@acme.local', // Same email = update
   *   // phone and workingHours omitted = preserved as '+1234567890' and { 1: { start: '09:00', end: '17:00' } }
   * });
   * ```
   */
  upsertDefaultStaff(data: UpsertDefaultStaffInput): Promise<Staff>;
  
  update(id: string, data: UpdateStaffInput): Promise<Staff>;
  delete(id: string): Promise<void>;
}
