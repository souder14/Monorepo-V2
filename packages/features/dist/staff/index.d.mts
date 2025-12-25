import { PrismaClient } from '@prisma/client';
import { I as IStaffRepository, S as Staff, C as CreateStaffInput, U as UpsertDefaultStaffInput, a as UpdateStaffInput, W as WorkingHours } from '../types-DFd80Jy2.mjs';
export { B as Break, D as DaySchedule, b as StaffFilter } from '../types-DFd80Jy2.mjs';
import '@prisma/client/runtime/library';

/**
 * Staff Repository
 *
 * Data access layer for staff operations.
 * Uses select instead of include for performance and security.
 */

declare class StaffRepository implements IStaffRepository {
    private readonly prisma;
    constructor(prisma: PrismaClient);
    /**
     * Find a staff member by ID
     * @param id - Staff UUID
     * @returns Staff or null if not found
     */
    findById(id: string): Promise<Staff | null>;
    /**
     * Find all staff members for a tenant
     * @param tenantId - Tenant UUID
     * @returns Array of staff members
     */
    findByTenant(tenantId: string): Promise<Staff[]>;
    /**
     * Find a staff member by email within a tenant
     * @param tenantId - Tenant UUID
     * @param email - Staff email
     * @returns Staff or null if not found
     */
    findByEmail(tenantId: string, email: string): Promise<Staff | null>;
    /**
     * Find active staff members for a tenant
     * @param tenantId - Tenant UUID
     * @returns Array of active staff members
     */
    findActive(tenantId: string): Promise<Staff[]>;
    /**
     * Create a new staff member
     * @param data - Staff creation input
     * @returns Created staff member
     */
    create(data: CreateStaffInput): Promise<Staff>;
    /**
     * Upsert a default staff member
     * Uses upsert to handle race conditions where default staff might be created concurrently
     * @param data - Staff upsert input with required tenantId, email, and name
     * @returns Created or updated staff member
     */
    upsertDefaultStaff(data: UpsertDefaultStaffInput): Promise<Staff>;
    /**
     * Update an existing staff member
     * @param id - Staff UUID
     * @param data - Fields to update
     * @returns Updated staff member
     */
    update(id: string, data: UpdateStaffInput): Promise<Staff>;
    /**
     * Delete a staff member
     * @param id - Staff UUID
     */
    delete(id: string): Promise<void>;
}

/**
 * Staff Service
 *
 * Business logic for staff operations including validation,
 * creation, updates, and working hours validation.
 */

/**
 * Dependencies for StaffService
 */
interface StaffServiceDeps {
    staffRepo: IStaffRepository;
    prisma: PrismaClient;
}
declare class StaffService {
    private readonly staffRepo;
    private readonly prisma;
    constructor(deps: StaffServiceDeps);
    /**
     * Validate time format "HH:MM"
     * @param time - Time string to validate
     * @returns true if valid
     */
    private isValidTimeFormat;
    /**
     * Validate a single day schedule
     * @param schedule - Day schedule to validate
     * @param dayOfWeek - Day number for error messages
     * @throws ValidationError if schedule is invalid
     */
    private validateDaySchedule;
    /**
     * Validate breaks within a day schedule
     * @param breaks - Array of breaks to validate
     * @param dayStart - Day start time in minutes
     * @param dayEnd - Day end time in minutes
     * @param dayOfWeek - Day number for error messages
     * @throws ValidationError if breaks are invalid or overlap
     */
    private validateBreaks;
    /**
     * Validate working hours structure and check for overlaps
     * @param workingHours - Working hours to validate
     * @throws ValidationError if working hours are invalid or have overlapping ranges
     */
    validateWorkingHours(workingHours: WorkingHours): void;
    /**
     * Validate staff creation input
     * @throws ValidationError if validation fails
     */
    private validateCreateInput;
    /**
     * Validate staff update input
     * @throws ValidationError if validation fails
     */
    private validateUpdateInput;
    /**
     * Create a new staff member with validation
     *
     * @param input - Staff creation input
     * @returns Created staff member
     * @throws ValidationError if required fields are missing or invalid
     * @throws ConflictError if email already exists for tenant
     */
    createStaff(input: CreateStaffInput): Promise<Staff>;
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
    updateStaff(staffId: string, input: UpdateStaffInput): Promise<Staff>;
    /**
     * Get a staff member by ID
     *
     * @param staffId - Staff UUID
     * @returns Staff member
     * @throws NotFoundError if staff doesn't exist
     */
    getStaffById(staffId: string): Promise<Staff>;
    /**
     * List all staff members for a tenant
     *
     * @param tenantId - Tenant UUID
     * @returns Array of staff members
     */
    listStaff(tenantId: string): Promise<Staff[]>;
    /**
     * List active staff members for a tenant
     *
     * @param tenantId - Tenant UUID
     * @returns Array of active staff members
     */
    listActiveStaff(tenantId: string): Promise<Staff[]>;
    /**
     * Deactivate a staff member
     *
     * @param staffId - Staff UUID
     * @returns Updated staff member
     * @throws NotFoundError if staff doesn't exist
     */
    deactivateStaff(staffId: string): Promise<Staff>;
    /**
     * Activate a staff member
     *
     * @param staffId - Staff UUID
     * @returns Updated staff member
     * @throws NotFoundError if staff doesn't exist
     */
    activateStaff(staffId: string): Promise<Staff>;
    /**
     * Delete a staff member
     *
     * @param staffId - Staff UUID
     * @throws NotFoundError if staff doesn't exist
     * @throws ConflictError if staff has any bookings
     */
    deleteStaff(staffId: string): Promise<void>;
}

export { CreateStaffInput, IStaffRepository, Staff, StaffRepository, StaffService, type StaffServiceDeps, UpdateStaffInput, UpsertDefaultStaffInput, WorkingHours };
