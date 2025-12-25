/**
 * Staff Repository
 * 
 * Data access layer for staff operations.
 * Uses select instead of include for performance and security.
 */

import type { PrismaClient } from '@prisma/client';
import type {
  Staff,
  CreateStaffInput,
  UpdateStaffInput,
  UpsertDefaultStaffInput,
  IStaffRepository,
  WorkingHours,
} from './types';

/**
 * Select fields for staff queries - ensures consistent field selection
 * and prevents accidental exposure of sensitive data
 */
const staffSelect = {
  id: true,
  tenantId: true,
  userId: true,
  name: true,
  email: true,
  phone: true,
  specialties: true,
  commissionRate: true,
  workingHours: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Transform raw Prisma result to Staff type with proper workingHours typing
 */
function transformStaff(raw: {
  id: string;
  tenantId: string;
  userId: string | null;
  name: string;
  email: string;
  phone: string | null;
  specialties: string[];
  commissionRate: unknown;
  workingHours: unknown;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): Staff {
  return {
    ...raw,
    commissionRate: raw.commissionRate as Staff['commissionRate'],
    workingHours: (raw.workingHours as WorkingHours) ?? {},
  };
}

export class StaffRepository implements IStaffRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Find a staff member by ID
   * @param id - Staff UUID
   * @returns Staff or null if not found
   */
  async findById(id: string): Promise<Staff | null> {
    const staff = await this.prisma.staff.findUnique({
      where: { id },
      select: staffSelect,
    });

    if (!staff) return null;
    return transformStaff(staff);
  }

  /**
   * Find all staff members for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of staff members
   */
  async findByTenant(tenantId: string): Promise<Staff[]> {
    const staffList = await this.prisma.staff.findMany({
      where: { tenantId },
      select: staffSelect,
      orderBy: { name: 'asc' },
    });

    return staffList.map(transformStaff);
  }

  /**
   * Find a staff member by email within a tenant
   * @param tenantId - Tenant UUID
   * @param email - Staff email
   * @returns Staff or null if not found
   */
  async findByEmail(tenantId: string, email: string): Promise<Staff | null> {
    const staff = await this.prisma.staff.findUnique({
      where: {
        tenantId_email: { tenantId, email },
      },
      select: staffSelect,
    });

    if (!staff) return null;
    return transformStaff(staff);
  }

  /**
   * Find active staff members for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of active staff members
   */
  async findActive(tenantId: string): Promise<Staff[]> {
    const staffList = await this.prisma.staff.findMany({
      where: { tenantId, isActive: true },
      select: staffSelect,
      orderBy: { name: 'asc' },
    });

    return staffList.map(transformStaff);
  }

  /**
   * Create a new staff member
   * @param data - Staff creation input
   * @returns Created staff member
   */
  async create(data: CreateStaffInput): Promise<Staff> {
    const staff = await this.prisma.staff.create({
      data: {
        tenantId: data.tenantId,
        userId: data.userId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        specialties: data.specialties ?? [],
        commissionRate: data.commissionRate ?? 0,
        workingHours: (data.workingHours ?? {}) as object,
      },
      select: staffSelect,
    });

    return transformStaff(staff);
  }

  /**
   * Upsert a default staff member
   * Uses upsert to handle race conditions where default staff might be created concurrently
   * @param data - Staff upsert input with required tenantId, email, and name
   * @returns Created or updated staff member
   */
  async upsertDefaultStaff(data: UpsertDefaultStaffInput): Promise<Staff> {
    // Build update data conditionally - only update fields that are explicitly provided
    const updateData: Record<string, unknown> = {};
    
    if (data.userId !== undefined) updateData.userId = data.userId;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.specialties !== undefined) updateData.specialties = data.specialties;
    if (data.commissionRate !== undefined) updateData.commissionRate = data.commissionRate;
    if (data.workingHours !== undefined) updateData.workingHours = data.workingHours as object;

    const staff = await this.prisma.staff.upsert({
      where: {
        tenantId_email: {
          tenantId: data.tenantId,
          email: data.email,
        },
      },
      create: {
        tenantId: data.tenantId,
        userId: data.userId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        specialties: data.specialties ?? [],
        commissionRate: data.commissionRate ?? 0,
        workingHours: (data.workingHours ?? {}) as object,
      },
      update: updateData,
      select: staffSelect,
    });

    return transformStaff(staff);
  }

  /**
   * Update an existing staff member
   * @param id - Staff UUID
   * @param data - Fields to update
   * @returns Updated staff member
   */
  async update(id: string, data: UpdateStaffInput): Promise<Staff> {
    // Build update data, converting workingHours to JSON-compatible format
    const updateData: Record<string, unknown> = {};
    
    if (data.userId !== undefined) updateData.userId = data.userId;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.email !== undefined) updateData.email = data.email;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.specialties !== undefined) updateData.specialties = data.specialties;
    if (data.commissionRate !== undefined) updateData.commissionRate = data.commissionRate;
    if (data.workingHours !== undefined) updateData.workingHours = data.workingHours as object;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    const staff = await this.prisma.staff.update({
      where: { id },
      data: updateData,
      select: staffSelect,
    });

    return transformStaff(staff);
  }

  /**
   * Delete a staff member
   * @param id - Staff UUID
   */
  async delete(id: string): Promise<void> {
    await this.prisma.staff.delete({
      where: { id },
    });
  }
}
