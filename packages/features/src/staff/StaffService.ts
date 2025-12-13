/**
 * Staff Service
 * 
 * Business logic for staff operations including validation,
 * creation, updates, and working hours validation.
 */

import type { PrismaClient } from '@prisma/client';
import { NotFoundError, ValidationError, ConflictError } from '../shared/errors';
import type {
  IStaffRepository,
  Staff,
  CreateStaffInput,
  UpdateStaffInput,
  WorkingHours,
  DaySchedule,
  Break,
} from './types';

/**
 * Dependencies for StaffService
 */
export interface StaffServiceDeps {
  staffRepo: IStaffRepository;
  prisma: PrismaClient;
}

/**
 * Parse time string "HH:MM" to minutes since midnight
 */
function parseTimeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Check if two time ranges overlap
 * @param start1 - Start of first range in minutes
 * @param end1 - End of first range in minutes
 * @param start2 - Start of second range in minutes
 * @param end2 - End of second range in minutes
 * @returns true if ranges overlap
 */
function rangesOverlap(
  start1: number,
  end1: number,
  start2: number,
  end2: number
): boolean {
  return start1 < end2 && start2 < end1;
}

export class StaffService {
  private readonly staffRepo: IStaffRepository;
  private readonly prisma: PrismaClient;

  constructor(deps: StaffServiceDeps) {
    this.staffRepo = deps.staffRepo;
    this.prisma = deps.prisma;
  }

  /**
   * Validate time format "HH:MM"
   * @param time - Time string to validate
   * @returns true if valid
   */
  private isValidTimeFormat(time: string): boolean {
    const regex = /^([01]\d|2[0-3]):[0-5]\d$/;
    return regex.test(time);
  }

  /**
   * Validate a single day schedule
   * @param schedule - Day schedule to validate
   * @param dayOfWeek - Day number for error messages
   * @throws ValidationError if schedule is invalid
   */
  private validateDaySchedule(schedule: DaySchedule, dayOfWeek: number): void {
    // Validate time formats
    if (!this.isValidTimeFormat(schedule.start)) {
      throw new ValidationError(
        `Invalid start time format for day ${dayOfWeek}: ${schedule.start}. Expected HH:MM format.`,
        'workingHours'
      );
    }
    if (!this.isValidTimeFormat(schedule.end)) {
      throw new ValidationError(
        `Invalid end time format for day ${dayOfWeek}: ${schedule.end}. Expected HH:MM format.`,
        'workingHours'
      );
    }

    const startMinutes = parseTimeToMinutes(schedule.start);
    const endMinutes = parseTimeToMinutes(schedule.end);

    // Validate start is before end
    if (startMinutes >= endMinutes) {
      throw new ValidationError(
        `Working hours start time must be before end time for day ${dayOfWeek}`,
        'workingHours'
      );
    }

    // Validate breaks if present
    if (schedule.breaks && schedule.breaks.length > 0) {
      this.validateBreaks(schedule.breaks, startMinutes, endMinutes, dayOfWeek);
    }
  }

  /**
   * Validate breaks within a day schedule
   * @param breaks - Array of breaks to validate
   * @param dayStart - Day start time in minutes
   * @param dayEnd - Day end time in minutes
   * @param dayOfWeek - Day number for error messages
   * @throws ValidationError if breaks are invalid or overlap
   */
  private validateBreaks(
    breaks: Break[],
    dayStart: number,
    dayEnd: number,
    dayOfWeek: number
  ): void {
    const breakRanges: Array<{ start: number; end: number }> = [];

    for (const brk of breaks) {
      // Validate time formats
      if (!this.isValidTimeFormat(brk.start)) {
        throw new ValidationError(
          `Invalid break start time format for day ${dayOfWeek}: ${brk.start}. Expected HH:MM format.`,
          'workingHours'
        );
      }
      if (!this.isValidTimeFormat(brk.end)) {
        throw new ValidationError(
          `Invalid break end time format for day ${dayOfWeek}: ${brk.end}. Expected HH:MM format.`,
          'workingHours'
        );
      }

      const breakStart = parseTimeToMinutes(brk.start);
      const breakEnd = parseTimeToMinutes(brk.end);

      // Validate break start is before end
      if (breakStart >= breakEnd) {
        throw new ValidationError(
          `Break start time must be before end time for day ${dayOfWeek}`,
          'workingHours'
        );
      }

      // Validate break is within working hours
      if (breakStart < dayStart || breakEnd > dayEnd) {
        throw new ValidationError(
          `Break must be within working hours for day ${dayOfWeek}`,
          'workingHours'
        );
      }

      // Check for overlap with other breaks
      for (const existing of breakRanges) {
        if (rangesOverlap(breakStart, breakEnd, existing.start, existing.end)) {
          throw new ValidationError(
            `Breaks overlap within day ${dayOfWeek}`,
            'workingHours'
          );
        }
      }

      breakRanges.push({ start: breakStart, end: breakEnd });
    }
  }

  /**
   * Validate working hours structure and check for overlaps
   * @param workingHours - Working hours to validate
   * @throws ValidationError if working hours are invalid or have overlapping ranges
   */
  validateWorkingHours(workingHours: WorkingHours): void {
    // Validate each day
    for (const [dayStr, schedule] of Object.entries(workingHours)) {
      const dayOfWeek = parseInt(dayStr, 10);

      // Validate day of week is valid (0-6)
      if (isNaN(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
        throw new ValidationError(
          `Invalid day of week: ${dayStr}. Must be 0-6 (Sunday-Saturday).`,
          'workingHours'
        );
      }

      // Skip null schedules (day off)
      if (schedule === null) {
        continue;
      }

      this.validateDaySchedule(schedule, dayOfWeek);
    }
  }

  /**
   * Validate staff creation input
   * @throws ValidationError if validation fails
   */
  private validateCreateInput(input: CreateStaffInput): void {
    // Validate name
    if (!input.name || input.name.trim().length === 0) {
      throw new ValidationError('Staff name is required', 'name');
    }

    // Validate email
    if (!input.email || input.email.trim().length === 0) {
      throw new ValidationError('Staff email is required', 'email');
    }

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(input.email)) {
      throw new ValidationError('Invalid email format', 'email');
    }

    // Validate commission rate if provided
    if (input.commissionRate !== undefined) {
      if (input.commissionRate < 0 || input.commissionRate > 100) {
        throw new ValidationError(
          'Commission rate must be between 0 and 100',
          'commissionRate'
        );
      }
    }

    // Validate working hours if provided
    if (input.workingHours) {
      this.validateWorkingHours(input.workingHours);
    }
  }

  /**
   * Validate staff update input
   * @throws ValidationError if validation fails
   */
  private validateUpdateInput(input: UpdateStaffInput): void {
    // Validate name if provided
    if (input.name !== undefined && input.name.trim().length === 0) {
      throw new ValidationError('Staff name cannot be empty', 'name');
    }

    // Validate email if provided
    if (input.email !== undefined) {
      if (input.email.trim().length === 0) {
        throw new ValidationError('Staff email cannot be empty', 'email');
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(input.email)) {
        throw new ValidationError('Invalid email format', 'email');
      }
    }

    // Validate commission rate if provided
    if (input.commissionRate !== undefined) {
      if (input.commissionRate < 0 || input.commissionRate > 100) {
        throw new ValidationError(
          'Commission rate must be between 0 and 100',
          'commissionRate'
        );
      }
    }

    // Validate working hours if provided
    if (input.workingHours) {
      this.validateWorkingHours(input.workingHours);
    }
  }

  /**
   * Create a new staff member with validation
   * 
   * @param input - Staff creation input
   * @returns Created staff member
   * @throws ValidationError if required fields are missing or invalid
   * @throws ConflictError if email already exists for tenant
   */
  async createStaff(input: CreateStaffInput): Promise<Staff> {
    this.validateCreateInput(input);

    // Check for existing staff with same email in tenant
    const existing = await this.staffRepo.findByEmail(
      input.tenantId,
      input.email.trim().toLowerCase()
    );
    if (existing) {
      throw new ConflictError(
        `Staff member with email ${input.email} already exists for this tenant`
      );
    }

    return this.staffRepo.create({
      ...input,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
    });
  }

  /**
   * Update an existing staff member
   * 
   * @param staffId - Staff UUID
   * @param input - Fields to update
   * @returns Updated staff member
   * @throws NotFoundError if staff doesn't exist
   * @throws ValidationError if input is invalid
   * @throws ConflictError if email already exists for another staff in tenant
   */
  async updateStaff(staffId: string, input: UpdateStaffInput): Promise<Staff> {
    // Verify staff exists
    const existing = await this.staffRepo.findById(staffId);
    if (!existing) {
      throw new NotFoundError('Staff', staffId);
    }

    this.validateUpdateInput(input);

    // Check email uniqueness if being updated
    if (input.email && input.email.toLowerCase() !== existing.email.toLowerCase()) {
      const emailExists = await this.staffRepo.findByEmail(
        existing.tenantId,
        input.email.trim().toLowerCase()
      );
      if (emailExists) {
        throw new ConflictError(
          `Staff member with email ${input.email} already exists for this tenant`
        );
      }
    }

    // Prepare update data
    const updateData: UpdateStaffInput = { ...input };
    if (updateData.name) {
      updateData.name = updateData.name.trim();
    }
    if (updateData.email) {
      updateData.email = updateData.email.trim().toLowerCase();
    }

    return this.staffRepo.update(staffId, updateData);
  }

  /**
   * Get a staff member by ID
   * 
   * @param staffId - Staff UUID
   * @returns Staff member
   * @throws NotFoundError if staff doesn't exist
   */
  async getStaffById(staffId: string): Promise<Staff> {
    const staff = await this.staffRepo.findById(staffId);
    if (!staff) {
      throw new NotFoundError('Staff', staffId);
    }
    return staff;
  }

  /**
   * List all staff members for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of staff members
   */
  async listStaff(tenantId: string): Promise<Staff[]> {
    return this.staffRepo.findByTenant(tenantId);
  }

  /**
   * List active staff members for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of active staff members
   */
  async listActiveStaff(tenantId: string): Promise<Staff[]> {
    return this.staffRepo.findActive(tenantId);
  }

  /**
   * Deactivate a staff member
   * 
   * @param staffId - Staff UUID
   * @returns Updated staff member
   * @throws NotFoundError if staff doesn't exist
   */
  async deactivateStaff(staffId: string): Promise<Staff> {
    return this.updateStaff(staffId, { isActive: false });
  }

  /**
   * Activate a staff member
   * 
   * @param staffId - Staff UUID
   * @returns Updated staff member
   * @throws NotFoundError if staff doesn't exist
   */
  async activateStaff(staffId: string): Promise<Staff> {
    return this.updateStaff(staffId, { isActive: true });
  }

  /**
   * Delete a staff member
   * 
   * @param staffId - Staff UUID
   * @throws NotFoundError if staff doesn't exist
   * @throws ConflictError if staff has any bookings
   */
  async deleteStaff(staffId: string): Promise<void> {
    // Verify staff exists
    const existing = await this.staffRepo.findById(staffId);
    if (!existing) {
      throw new NotFoundError('Staff', staffId);
    }

    // Check for any bookings
    const bookingCount = await this.prisma.booking.count({
      where: { staffId },
    });

    if (bookingCount > 0) {
      throw new ConflictError(
        'Cannot delete staff member with existing bookings. Consider deactivating instead.'
      );
    }

    await this.staffRepo.delete(staffId);
  }
}
