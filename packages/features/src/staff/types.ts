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
  upsertDefaultStaff(data: CreateStaffInput): Promise<Staff>;
  update(id: string, data: UpdateStaffInput): Promise<Staff>;
  delete(id: string): Promise<void>;
}
