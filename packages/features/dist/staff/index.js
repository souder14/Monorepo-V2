"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/staff/index.ts
var staff_exports = {};
__export(staff_exports, {
  StaffRepository: () => StaffRepository,
  StaffService: () => StaffService
});
module.exports = __toCommonJS(staff_exports);

// src/staff/StaffRepository.ts
var staffSelect = {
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
  updatedAt: true
};
function transformStaff(raw) {
  return {
    ...raw,
    commissionRate: raw.commissionRate,
    workingHours: raw.workingHours ?? {}
  };
}
var StaffRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a staff member by ID
   * @param id - Staff UUID
   * @returns Staff or null if not found
   */
  async findById(id) {
    const staff = await this.prisma.staff.findUnique({
      where: { id },
      select: staffSelect
    });
    if (!staff) return null;
    return transformStaff(staff);
  }
  /**
   * Find all staff members for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of staff members
   */
  async findByTenant(tenantId) {
    const staffList = await this.prisma.staff.findMany({
      where: { tenantId },
      select: staffSelect,
      orderBy: { name: "asc" }
    });
    return staffList.map(transformStaff);
  }
  /**
   * Find a staff member by email within a tenant
   * @param tenantId - Tenant UUID
   * @param email - Staff email
   * @returns Staff or null if not found
   */
  async findByEmail(tenantId, email) {
    const staff = await this.prisma.staff.findUnique({
      where: {
        tenantId_email: { tenantId, email }
      },
      select: staffSelect
    });
    if (!staff) return null;
    return transformStaff(staff);
  }
  /**
   * Find active staff members for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of active staff members
   */
  async findActive(tenantId) {
    const staffList = await this.prisma.staff.findMany({
      where: { tenantId, isActive: true },
      select: staffSelect,
      orderBy: { name: "asc" }
    });
    return staffList.map(transformStaff);
  }
  /**
   * Create a new staff member
   * @param data - Staff creation input
   * @returns Created staff member
   */
  async create(data) {
    const staff = await this.prisma.staff.create({
      data: {
        tenantId: data.tenantId,
        userId: data.userId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        specialties: data.specialties ?? [],
        commissionRate: data.commissionRate ?? 0,
        workingHours: data.workingHours ?? {}
      },
      select: staffSelect
    });
    return transformStaff(staff);
  }
  /**
   * Upsert a default staff member
   * Uses upsert to handle race conditions where default staff might be created concurrently
   * @param data - Staff upsert input with required tenantId, email, and name
   * @returns Created or updated staff member
   */
  async upsertDefaultStaff(data) {
    const updateData = {};
    if (data.userId !== void 0) updateData.userId = data.userId;
    if (data.name !== void 0) updateData.name = data.name;
    if (data.phone !== void 0) updateData.phone = data.phone;
    if (data.specialties !== void 0) updateData.specialties = data.specialties;
    if (data.commissionRate !== void 0) updateData.commissionRate = data.commissionRate;
    if (data.workingHours !== void 0) updateData.workingHours = data.workingHours;
    const staff = await this.prisma.staff.upsert({
      where: {
        tenantId_email: {
          tenantId: data.tenantId,
          email: data.email
        }
      },
      create: {
        tenantId: data.tenantId,
        userId: data.userId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        specialties: data.specialties ?? [],
        commissionRate: data.commissionRate ?? 0,
        workingHours: data.workingHours ?? {}
      },
      update: updateData,
      select: staffSelect
    });
    return transformStaff(staff);
  }
  /**
   * Update an existing staff member
   * @param id - Staff UUID
   * @param data - Fields to update
   * @returns Updated staff member
   */
  async update(id, data) {
    const updateData = {};
    if (data.userId !== void 0) updateData.userId = data.userId;
    if (data.name !== void 0) updateData.name = data.name;
    if (data.email !== void 0) updateData.email = data.email;
    if (data.phone !== void 0) updateData.phone = data.phone;
    if (data.specialties !== void 0) updateData.specialties = data.specialties;
    if (data.commissionRate !== void 0) updateData.commissionRate = data.commissionRate;
    if (data.workingHours !== void 0) updateData.workingHours = data.workingHours;
    if (data.isActive !== void 0) updateData.isActive = data.isActive;
    const staff = await this.prisma.staff.update({
      where: { id },
      data: updateData,
      select: staffSelect
    });
    return transformStaff(staff);
  }
  /**
   * Delete a staff member
   * @param id - Staff UUID
   */
  async delete(id) {
    await this.prisma.staff.delete({
      where: { id }
    });
  }
};

// src/shared/errors.ts
var ErrorWithCode = class extends Error {
  constructor(message, code, statusCode = 400) {
    super(message);
    this.name = "ErrorWithCode";
    this.code = code;
    this.statusCode = statusCode;
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
};
var ValidationError = class extends ErrorWithCode {
  constructor(message, field) {
    super(message, "VALIDATION_ERROR", 400);
    this.name = "ValidationError";
    this.field = field;
  }
};
var NotFoundError = class extends ErrorWithCode {
  constructor(entity, id) {
    super(`${entity} with id ${id} not found`, "NOT_FOUND", 404);
    this.name = "NotFoundError";
    this.entity = entity;
    this.entityId = id;
  }
};
var ConflictError = class extends ErrorWithCode {
  constructor(message) {
    super(message, "CONFLICT", 409);
    this.name = "ConflictError";
  }
};

// src/staff/StaffService.ts
function parseTimeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
function rangesOverlap(start1, end1, start2, end2) {
  return start1 < end2 && start2 < end1;
}
var StaffService = class {
  constructor(deps) {
    this.staffRepo = deps.staffRepo;
    this.prisma = deps.prisma;
  }
  /**
   * Validate time format "HH:MM"
   * @param time - Time string to validate
   * @returns true if valid
   */
  isValidTimeFormat(time) {
    const regex = /^([01]\d|2[0-3]):[0-5]\d$/;
    return regex.test(time);
  }
  /**
   * Validate a single day schedule
   * @param schedule - Day schedule to validate
   * @param dayOfWeek - Day number for error messages
   * @throws ValidationError if schedule is invalid
   */
  validateDaySchedule(schedule, dayOfWeek) {
    if (!this.isValidTimeFormat(schedule.start)) {
      throw new ValidationError(
        `Invalid start time format for day ${dayOfWeek}: ${schedule.start}. Expected HH:MM format.`,
        "workingHours"
      );
    }
    if (!this.isValidTimeFormat(schedule.end)) {
      throw new ValidationError(
        `Invalid end time format for day ${dayOfWeek}: ${schedule.end}. Expected HH:MM format.`,
        "workingHours"
      );
    }
    const startMinutes = parseTimeToMinutes(schedule.start);
    const endMinutes = parseTimeToMinutes(schedule.end);
    if (startMinutes >= endMinutes) {
      throw new ValidationError(
        `Working hours start time must be before end time for day ${dayOfWeek}`,
        "workingHours"
      );
    }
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
  validateBreaks(breaks, dayStart, dayEnd, dayOfWeek) {
    const breakRanges = [];
    for (const brk of breaks) {
      if (!this.isValidTimeFormat(brk.start)) {
        throw new ValidationError(
          `Invalid break start time format for day ${dayOfWeek}: ${brk.start}. Expected HH:MM format.`,
          "workingHours"
        );
      }
      if (!this.isValidTimeFormat(brk.end)) {
        throw new ValidationError(
          `Invalid break end time format for day ${dayOfWeek}: ${brk.end}. Expected HH:MM format.`,
          "workingHours"
        );
      }
      const breakStart = parseTimeToMinutes(brk.start);
      const breakEnd = parseTimeToMinutes(brk.end);
      if (breakStart >= breakEnd) {
        throw new ValidationError(
          `Break start time must be before end time for day ${dayOfWeek}`,
          "workingHours"
        );
      }
      if (breakStart < dayStart || breakEnd > dayEnd) {
        throw new ValidationError(
          `Break must be within working hours for day ${dayOfWeek}`,
          "workingHours"
        );
      }
      for (const existing of breakRanges) {
        if (rangesOverlap(breakStart, breakEnd, existing.start, existing.end)) {
          throw new ValidationError(
            `Breaks overlap within day ${dayOfWeek}`,
            "workingHours"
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
  validateWorkingHours(workingHours) {
    for (const [dayStr, schedule] of Object.entries(workingHours)) {
      const dayOfWeek = parseInt(dayStr, 10);
      if (isNaN(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
        throw new ValidationError(
          `Invalid day of week: ${dayStr}. Must be 0-6 (Sunday-Saturday).`,
          "workingHours"
        );
      }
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
  validateCreateInput(input) {
    if (!input.name || input.name.trim().length === 0) {
      throw new ValidationError("Staff name is required", "name");
    }
    if (!input.email || input.email.trim().length === 0) {
      throw new ValidationError("Staff email is required", "email");
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(input.email)) {
      throw new ValidationError("Invalid email format", "email");
    }
    if (input.commissionRate !== void 0) {
      if (input.commissionRate < 0 || input.commissionRate > 100) {
        throw new ValidationError(
          "Commission rate must be between 0 and 100",
          "commissionRate"
        );
      }
    }
    if (input.workingHours) {
      this.validateWorkingHours(input.workingHours);
    }
  }
  /**
   * Validate staff update input
   * @throws ValidationError if validation fails
   */
  validateUpdateInput(input) {
    if (input.name !== void 0 && input.name.trim().length === 0) {
      throw new ValidationError("Staff name cannot be empty", "name");
    }
    if (input.email !== void 0) {
      if (input.email.trim().length === 0) {
        throw new ValidationError("Staff email cannot be empty", "email");
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(input.email)) {
        throw new ValidationError("Invalid email format", "email");
      }
    }
    if (input.commissionRate !== void 0) {
      if (input.commissionRate < 0 || input.commissionRate > 100) {
        throw new ValidationError(
          "Commission rate must be between 0 and 100",
          "commissionRate"
        );
      }
    }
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
  async createStaff(input) {
    this.validateCreateInput(input);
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
      email: input.email.trim().toLowerCase()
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
  async updateStaff(staffId, input) {
    const existing = await this.staffRepo.findById(staffId);
    if (!existing) {
      throw new NotFoundError("Staff", staffId);
    }
    this.validateUpdateInput(input);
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
    const updateData = { ...input };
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
  async getStaffById(staffId) {
    const staff = await this.staffRepo.findById(staffId);
    if (!staff) {
      throw new NotFoundError("Staff", staffId);
    }
    return staff;
  }
  /**
   * List all staff members for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of staff members
   */
  async listStaff(tenantId) {
    return this.staffRepo.findByTenant(tenantId);
  }
  /**
   * List active staff members for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of active staff members
   */
  async listActiveStaff(tenantId) {
    return this.staffRepo.findActive(tenantId);
  }
  /**
   * Deactivate a staff member
   * 
   * @param staffId - Staff UUID
   * @returns Updated staff member
   * @throws NotFoundError if staff doesn't exist
   */
  async deactivateStaff(staffId) {
    return this.updateStaff(staffId, { isActive: false });
  }
  /**
   * Activate a staff member
   * 
   * @param staffId - Staff UUID
   * @returns Updated staff member
   * @throws NotFoundError if staff doesn't exist
   */
  async activateStaff(staffId) {
    return this.updateStaff(staffId, { isActive: true });
  }
  /**
   * Delete a staff member
   * 
   * @param staffId - Staff UUID
   * @throws NotFoundError if staff doesn't exist
   * @throws ConflictError if staff has any bookings
   */
  async deleteStaff(staffId) {
    const existing = await this.staffRepo.findById(staffId);
    if (!existing) {
      throw new NotFoundError("Staff", staffId);
    }
    const bookingCount = await this.prisma.booking.count({
      where: { staffId }
    });
    if (bookingCount > 0) {
      throw new ConflictError(
        "Cannot delete staff member with existing bookings. Consider deactivating instead."
      );
    }
    await this.staffRepo.delete(staffId);
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  StaffRepository,
  StaffService
});
//# sourceMappingURL=index.js.map