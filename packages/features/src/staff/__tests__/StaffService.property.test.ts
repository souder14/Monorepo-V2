import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { StaffService } from '../StaffService';
import { ValidationError } from '../../shared/errors';
import type { IStaffRepository, Staff, CreateStaffInput, UpsertDefaultStaffInput, WorkingHours, DaySchedule, Break } from '../types';
import type { PrismaClient } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * **Feature: avabooking-architecture, Property 11: Working Hours Validation**
 * **Validates: Requirements 4.4**
 *
 * For any staff creation or update with working hours, if any time ranges overlap
 * within the same day, the Staff_Service SHALL reject the operation.
 */
describe('Working Hours Validation Property', () => {
  // Factory to create a mock repository
  const createMockRepository = (): IStaffRepository => ({
    findById: async () => null,
    findByTenant: async () => [],
    findByEmail: async () => null,
    findActive: async () => [],
    create: async (data: CreateStaffInput): Promise<Staff> => ({
      id: 'test-id',
      tenantId: data.tenantId,
      userId: data.userId ?? null,
      name: data.name,
      email: data.email,
      phone: data.phone ?? null,
      specialties: data.specialties ?? [],
      commissionRate: new Decimal(data.commissionRate ?? 0),
      workingHours: data.workingHours ?? {},
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    upsertDefaultStaff: async (data: UpsertDefaultStaffInput): Promise<Staff> => ({
      id: 'test-id',
      tenantId: data.tenantId,
      userId: data.userId ?? null,
      name: data.name,
      email: data.email,
      phone: data.phone ?? null,
      specialties: data.specialties ?? [],
      commissionRate: new Decimal(data.commissionRate ?? 0),
      workingHours: data.workingHours ?? {},
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    update: async () => { throw new Error('Not implemented'); },
    delete: async () => { throw new Error('Not implemented'); },
  });

  // Mock PrismaClient (not used in validation tests)
  const mockPrisma = {} as PrismaClient;

  // Arbitrary for valid time strings in HH:MM format
  const validTimeArb = fc.tuple(
    fc.integer({ min: 0, max: 23 }),
    fc.integer({ min: 0, max: 59 })
  ).map(([hours, minutes]) => 
    `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
  );

  // Arbitrary for valid day schedule without breaks
  const validDayScheduleArb = fc.tuple(
    validTimeArb,
    validTimeArb
  ).filter(([start, end]) => start < end)
    .map(([start, end]): DaySchedule => ({ start, end }));

  // Arbitrary for valid working hours (no overlapping breaks)
  const validWorkingHoursArb = fc.dictionary(
    fc.integer({ min: 0, max: 6 }).map(String),
    fc.option(validDayScheduleArb, { nil: null }),
    { minKeys: 0, maxKeys: 7 }
  ).map((dict): WorkingHours => {
    const result: WorkingHours = {};
    for (const [key, value] of Object.entries(dict)) {
      result[parseInt(key, 10)] = value;
    }
    return result;
  });

  // Arbitrary for valid staff creation input
  const validStaffInputArb = fc.record({
    tenantId: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
    email: fc.emailAddress(),
    phone: fc.option(fc.string({ minLength: 10, maxLength: 15 }), { nil: undefined }),
    workingHours: validWorkingHoursArb,
  });

  it('should accept valid working hours without overlapping breaks', async () => {
    await fc.assert(
      fc.asyncProperty(validStaffInputArb, async (input) => {
        const staffService = new StaffService({
          staffRepo: createMockRepository(),
          prisma: mockPrisma,
        });

        // Act: Create staff with valid working hours
        const result = await staffService.createStaff(input);

        // Assert: Should succeed
        expect(result).toBeDefined();
        expect(result.name).toBe(input.name.trim());
      }),
      { numRuns: 100 }
    );
  });

  it('should reject working hours with invalid time format', async () => {
    // Arbitrary for invalid time formats
    const invalidTimeArb = fc.oneof(
      fc.constant('25:00'), // Invalid hour
      fc.constant('12:60'), // Invalid minute
      fc.constant('1:30'),  // Missing leading zero
      fc.constant('12:5'),  // Missing leading zero
      fc.constant('12-30'), // Wrong separator
      fc.constant('abc'),   // Non-numeric
      fc.constant(''),      // Empty
    );

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        invalidTimeArb,
        validTimeArb,
        fc.integer({ min: 0, max: 6 }),
        async (tenantId, name, email, invalidTime, validTime, dayOfWeek) => {
          const staffService = new StaffService({
            staffRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          const workingHours: WorkingHours = {
            [dayOfWeek]: {
              start: invalidTime,
              end: validTime,
            },
          };

          // Act & Assert: Should throw ValidationError
          await expect(
            staffService.createStaff({
              tenantId,
              name,
              email,
              workingHours,
            })
          ).rejects.toThrow(ValidationError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject working hours where start time is after or equal to end time', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        validTimeArb,
        validTimeArb,
        fc.integer({ min: 0, max: 6 }),
        async (tenantId, name, email, time1, time2, dayOfWeek) => {
          // Ensure start >= end
          const [start, end] = time1 >= time2 ? [time1, time2] : [time2, time1];
          
          const staffService = new StaffService({
            staffRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          const workingHours: WorkingHours = {
            [dayOfWeek]: {
              start,
              end,
            },
          };

          // Act & Assert: Should throw ValidationError
          await expect(
            staffService.createStaff({
              tenantId,
              name,
              email,
              workingHours,
            })
          ).rejects.toThrow(ValidationError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject working hours with overlapping breaks', async () => {
    // Generate two time ranges that overlap
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        fc.integer({ min: 0, max: 6 }),
        async (tenantId, name, email, dayOfWeek) => {
          const staffService = new StaffService({
            staffRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Create overlapping breaks: 10:00-11:00 and 10:30-11:30
          const breaks: Break[] = [
            { start: '10:00', end: '11:00' },
            { start: '10:30', end: '11:30' },
          ];

          const workingHours: WorkingHours = {
            [dayOfWeek]: {
              start: '09:00',
              end: '17:00',
              breaks,
            },
          };

          // Act & Assert: Should throw ValidationError
          await expect(
            staffService.createStaff({
              tenantId,
              name,
              email,
              workingHours,
            })
          ).rejects.toThrow(ValidationError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject breaks outside working hours', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        fc.integer({ min: 0, max: 6 }),
        async (tenantId, name, email, dayOfWeek) => {
          const staffService = new StaffService({
            staffRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Break outside working hours: working 09:00-17:00, break 17:30-18:00
          const breaks: Break[] = [
            { start: '17:30', end: '18:00' },
          ];

          const workingHours: WorkingHours = {
            [dayOfWeek]: {
              start: '09:00',
              end: '17:00',
              breaks,
            },
          };

          // Act & Assert: Should throw ValidationError
          await expect(
            staffService.createStaff({
              tenantId,
              name,
              email,
              workingHours,
            })
          ).rejects.toThrow(ValidationError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject breaks where start time is after or equal to end time', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        fc.integer({ min: 0, max: 6 }),
        async (tenantId, name, email, dayOfWeek) => {
          const staffService = new StaffService({
            staffRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Break with start >= end
          const breaks: Break[] = [
            { start: '12:00', end: '12:00' }, // Equal
          ];

          const workingHours: WorkingHours = {
            [dayOfWeek]: {
              start: '09:00',
              end: '17:00',
              breaks,
            },
          };

          // Act & Assert: Should throw ValidationError
          await expect(
            staffService.createStaff({
              tenantId,
              name,
              email,
              workingHours,
            })
          ).rejects.toThrow(ValidationError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject invalid day of week in working hours', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        fc.integer({ min: 7, max: 100 }), // Invalid day of week
        async (tenantId, name, email, invalidDay) => {
          const staffService = new StaffService({
            staffRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          const workingHours: WorkingHours = {
            [invalidDay]: {
              start: '09:00',
              end: '17:00',
            },
          };

          // Act & Assert: Should throw ValidationError
          await expect(
            staffService.createStaff({
              tenantId,
              name,
              email,
              workingHours,
            })
          ).rejects.toThrow(ValidationError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept working hours with non-overlapping breaks', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        fc.integer({ min: 0, max: 6 }),
        async (tenantId, name, email, dayOfWeek) => {
          const staffService = new StaffService({
            staffRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Non-overlapping breaks: 10:00-11:00 and 14:00-15:00
          const breaks: Break[] = [
            { start: '10:00', end: '11:00' },
            { start: '14:00', end: '15:00' },
          ];

          const workingHours: WorkingHours = {
            [dayOfWeek]: {
              start: '09:00',
              end: '17:00',
              breaks,
            },
          };

          // Act: Create staff with non-overlapping breaks
          const result = await staffService.createStaff({
            tenantId,
            name,
            email,
            workingHours,
          });

          // Assert: Should succeed
          expect(result).toBeDefined();
          expect(result.workingHours[dayOfWeek]?.breaks).toHaveLength(2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept null schedules for days off', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        async (tenantId, name, email) => {
          const staffService = new StaffService({
            staffRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Working hours with some days off (null)
          const workingHours: WorkingHours = {
            0: null, // Sunday off
            1: { start: '09:00', end: '17:00' },
            2: { start: '09:00', end: '17:00' },
            3: { start: '09:00', end: '17:00' },
            4: { start: '09:00', end: '17:00' },
            5: { start: '09:00', end: '17:00' },
            6: null, // Saturday off
          };

          // Act: Create staff with days off
          const result = await staffService.createStaff({
            tenantId,
            name,
            email,
            workingHours,
          });

          // Assert: Should succeed
          expect(result).toBeDefined();
          expect(result.workingHours[0]).toBeNull();
          expect(result.workingHours[6]).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });
});
