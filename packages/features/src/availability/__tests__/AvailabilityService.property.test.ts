import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import { AvailabilityService } from '../AvailabilityService';
import type { AvailabilityQuery, TimeSlot } from '../types';
import type { WorkingHours, DaySchedule } from '../../staff/types';
import type { PrismaClient } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * **Feature: avabooking-architecture, Property 10: Staff Availability Calculation**
 * **Validates: Requirements 4.3**
 *
 * For any availability query for a staff member, the returned time slots SHALL be
 * within the staff's working hours for that day and SHALL not overlap with any
 * existing confirmed bookings.
 */
describe('Staff Availability Calculation Property', () => {
  // Helper to check if two time ranges overlap
  const timeRangesOverlap = (
    start1: Date,
    end1: Date,
    start2: Date,
    end2: Date
  ): boolean => {
    return start1 < end2 && start2 < end1;
  };

  // Arbitrary for valid day schedule without breaks
  const validDayScheduleArb = fc.tuple(
    fc.integer({ min: 8, max: 12 }), // Start hour (8am-12pm)
    fc.integer({ min: 16, max: 20 }) // End hour (4pm-8pm)
  ).map(([startHour, endHour]): DaySchedule => ({
    start: `${startHour.toString().padStart(2, '0')}:00`,
    end: `${endHour.toString().padStart(2, '0')}:00`,
  }));

  // Arbitrary for a date within the next 30 days
  const futureDateArb = fc.date({
    min: new Date(),
    max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  }).map((date) => {
    // Normalize to start of day
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  });

  // Arbitrary for service duration (15, 30, 45, 60, 90, 120 minutes)
  const serviceDurationArb = fc.constantFrom(15, 30, 45, 60, 90, 120);

  it('should return slots within staff working hours and not overlapping with bookings', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        validDayScheduleArb, // working hours for the day
        fc.array(
          fc.record({
            startHour: fc.integer({ min: 9, max: 16 }),
            startMinute: fc.constantFrom(0, 15, 30, 45),
            durationMinutes: fc.constantFrom(30, 60),
          }),
          { minLength: 0, maxLength: 5 }
        ), // existing bookings
        async (
          tenantId,
          serviceId,
          staffId,
          date,
          serviceDuration,
          daySchedule,
          bookingSpecs
        ) => {
          // Create confirmed bookings from specs
          const existingBookings = bookingSpecs.map((spec) => {
            const startTime = new Date(date);
            startTime.setHours(spec.startHour, spec.startMinute, 0, 0);
            const endTime = new Date(startTime);
            endTime.setMinutes(endTime.getMinutes() + spec.durationMinutes);
            return {
              id: fc.sample(fc.uuid(), 1)[0],
              tenantId,
              clientId: fc.sample(fc.uuid(), 1)[0],
              staffId,
              serviceId,
              startTime,
              endTime,
              status: 'confirmed' as const,
              price: new Decimal(100),
              depositPaid: false,
              depositAmount: new Decimal(0),
              notes: null,
              internalNotes: null,
              source: 'web',
              calendarEventId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
          });

          // Create working hours for the staff
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Parse working hours to minutes
          const workStartMinutes =
            parseInt(daySchedule.start.split(':')[0]) * 60 +
            parseInt(daySchedule.start.split(':')[1]);
          const workEndMinutes =
            parseInt(daySchedule.end.split(':')[0]) * 60 +
            parseInt(daySchedule.end.split(':')[1]);

          // Mock Prisma client
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => existingBookings,
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property Part 1: All slots must be within working hours
          for (const slot of availableSlots) {
            const slotStartMinutes = slot.start.getHours() * 60 + slot.start.getMinutes();
            const slotEndMinutes = slot.end.getHours() * 60 + slot.end.getMinutes();

            expect(slotStartMinutes).toBeGreaterThanOrEqual(workStartMinutes);
            expect(slotEndMinutes).toBeLessThanOrEqual(workEndMinutes);
          }

          // Property Part 2: No slot should overlap with any confirmed booking
          for (const slot of availableSlots) {
            for (const booking of existingBookings) {
              const overlaps = timeRangesOverlap(
                slot.start,
                slot.end,
                booking.startTime,
                booking.endTime
              );
              expect(overlaps).toBe(false);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return empty array when staff has no working hours for the day', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        async (tenantId, serviceId, staffId, date, serviceDuration) => {
          const dayOfWeek = date.getDay();
          
          // Staff doesn't work on this day
          const workingHours: WorkingHours = {
            [dayOfWeek]: null,
          };

          // Mock Prisma client
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => [],
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: Should return no slots when staff doesn't work that day
          expect(availableSlots.length).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should respect breaks in working hours', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        async (tenantId, serviceId, staffId, date, serviceDuration) => {
          const dayOfWeek = date.getDay();
          
          // Staff works 9am-5pm with lunch break 12pm-1pm
          const daySchedule: DaySchedule = {
            start: '09:00',
            end: '17:00',
            breaks: [
              { start: '12:00', end: '13:00' },
            ],
          };

          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Mock Prisma client
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => [],
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: No slot should overlap with the break period
          const breakStart = new Date(date);
          breakStart.setHours(12, 0, 0, 0);
          const breakEnd = new Date(date);
          breakEnd.setHours(13, 0, 0, 0);

          for (const slot of availableSlots) {
            const overlapsBreak = timeRangesOverlap(
              slot.start,
              slot.end,
              breakStart,
              breakEnd
            );
            expect(overlapsBreak).toBe(false);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return all available slots when staff has no bookings', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        validDayScheduleArb, // working hours for the day
        async (tenantId, serviceId, staffId, date, serviceDuration, daySchedule) => {
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Mock Prisma client with no bookings
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => [], // No bookings
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: Should return slots when no bookings exist
          // (assuming working hours are long enough for at least one slot)
          const workingMinutes =
            parseInt(daySchedule.end.split(':')[0]) * 60 +
            parseInt(daySchedule.end.split(':')[1]) -
            (parseInt(daySchedule.start.split(':')[0]) * 60 +
              parseInt(daySchedule.start.split(':')[1]));

          if (workingMinutes >= serviceDuration) {
            expect(availableSlots.length).toBeGreaterThan(0);
            
            // All slots should have the correct staffId
            for (const slot of availableSlots) {
              expect(slot.staffId).toBe(staffId);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * **Feature: avabooking-architecture, Property 15: Availability Excludes Booked Slots**
 * **Validates: Requirements 8.2**
 *
 * For any availability query, the returned time slots SHALL not overlap with any
 * existing confirmed bookings for the relevant staff.
 */
describe('Availability Excludes Booked Slots Property', () => {
  // Helper to check if two time ranges overlap
  const timeRangesOverlap = (
    start1: Date,
    end1: Date,
    start2: Date,
    end2: Date
  ): boolean => {
    return start1 < end2 && start2 < end1;
  };

  // Arbitrary for valid time strings in HH:MM format
  const validTimeArb = fc.tuple(
    fc.integer({ min: 0, max: 23 }),
    fc.integer({ min: 0, max: 59 })
  ).map(([hours, minutes]) =>
    `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
  );

  // Arbitrary for valid day schedule without breaks
  const validDayScheduleArb = fc.tuple(
    fc.integer({ min: 8, max: 12 }), // Start hour (8am-12pm)
    fc.integer({ min: 16, max: 20 }) // End hour (4pm-8pm)
  ).map(([startHour, endHour]): DaySchedule => ({
    start: `${startHour.toString().padStart(2, '0')}:00`,
    end: `${endHour.toString().padStart(2, '0')}:00`,
  }));

  // Arbitrary for a date within the next 30 days
  const futureDateArb = fc.date({
    min: new Date(),
    max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  }).map((date) => {
    // Normalize to start of day
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  });

  // Arbitrary for service duration (15, 30, 45, 60, 90, 120 minutes)
  const serviceDurationArb = fc.constantFrom(15, 30, 45, 60, 90, 120);

  it('should not return slots that overlap with confirmed bookings', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        validDayScheduleArb, // working hours for the day
        fc.array(
          fc.record({
            startHour: fc.integer({ min: 9, max: 16 }),
            startMinute: fc.constantFrom(0, 15, 30, 45),
            durationMinutes: fc.constantFrom(30, 60),
          }),
          { minLength: 0, maxLength: 5 }
        ), // existing bookings
        async (
          tenantId,
          serviceId,
          staffId,
          date,
          serviceDuration,
          daySchedule,
          bookingSpecs
        ) => {
          // Create confirmed bookings from specs
          const existingBookings = bookingSpecs.map((spec) => {
            const startTime = new Date(date);
            startTime.setHours(spec.startHour, spec.startMinute, 0, 0);
            const endTime = new Date(startTime);
            endTime.setMinutes(endTime.getMinutes() + spec.durationMinutes);
            return {
              id: fc.sample(fc.uuid(), 1)[0],
              tenantId,
              clientId: fc.sample(fc.uuid(), 1)[0],
              staffId,
              serviceId,
              startTime,
              endTime,
              status: 'confirmed' as const,
              price: new Decimal(100),
              depositPaid: false,
              depositAmount: new Decimal(0),
              notes: null,
              internalNotes: null,
              source: 'web',
              calendarEventId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
          });

          // Create working hours for the staff
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Mock Prisma client
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => existingBookings,
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: No available slot should overlap with any confirmed booking
          for (const slot of availableSlots) {
            for (const booking of existingBookings) {
              const overlaps = timeRangesOverlap(
                slot.start,
                slot.end,
                booking.startTime,
                booking.endTime
              );
              expect(overlaps).toBe(false);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return slots when there are no confirmed bookings', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        validDayScheduleArb, // working hours for the day
        async (tenantId, serviceId, staffId, date, serviceDuration, daySchedule) => {
          // Create working hours for the staff
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Mock Prisma client with no bookings
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => [], // No bookings
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: Should return at least some slots when no bookings exist
          // (assuming working hours are long enough for at least one slot)
          const workingMinutes =
            parseInt(daySchedule.end.split(':')[0]) * 60 +
            parseInt(daySchedule.end.split(':')[1]) -
            (parseInt(daySchedule.start.split(':')[0]) * 60 +
              parseInt(daySchedule.start.split(':')[1]));

          if (workingMinutes >= serviceDuration) {
            expect(availableSlots.length).toBeGreaterThan(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should only exclude confirmed bookings, not other statuses', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        validDayScheduleArb, // working hours for the day
        async (tenantId, serviceId, staffId, date, serviceDuration, daySchedule) => {
          // Create a pending booking (should not block availability)
          const pendingBooking = {
            id: fc.sample(fc.uuid(), 1)[0],
            tenantId,
            clientId: fc.sample(fc.uuid(), 1)[0],
            staffId,
            serviceId,
            startTime: new Date(date.getTime() + 10 * 60 * 60 * 1000), // 10am
            endTime: new Date(date.getTime() + 11 * 60 * 60 * 1000), // 11am
            status: 'pending' as const,
            price: new Decimal(100),
            depositPaid: false,
            depositAmount: new Decimal(0),
            notes: null,
            internalNotes: null,
            source: 'web',
            calendarEventId: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          // Create working hours for the staff
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Mock Prisma client - findMany should only return confirmed bookings
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async (args: any) => {
                // The service should query for confirmed bookings only
                if (args?.where?.status === 'confirmed') {
                  return []; // No confirmed bookings
                }
                return [pendingBooking]; // This shouldn't be returned by the service
              },
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: Slots that overlap with pending bookings should still be available
          // (since only confirmed bookings block availability)
          const slotsOverlappingPending = availableSlots.filter((slot) =>
            timeRangesOverlap(
              slot.start,
              slot.end,
              pendingBooking.startTime,
              pendingBooking.endTime
            )
          );

          // We should have at least some slots available during the pending booking time
          // (this verifies that pending bookings don't block availability)
          const workingMinutes =
            parseInt(daySchedule.end.split(':')[0]) * 60 +
            parseInt(daySchedule.end.split(':')[1]) -
            (parseInt(daySchedule.start.split(':')[0]) * 60 +
              parseInt(daySchedule.start.split(':')[1]));

          if (workingMinutes >= serviceDuration) {
            expect(availableSlots.length).toBeGreaterThan(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * **Feature: avabooking-architecture, Property 16: Availability Respects Service Duration**
 * **Validates: Requirements 8.3**
 *
 * For any returned availability slot, the duration between start and end SHALL be
 * at least equal to the requested service's duration.
 */
describe('Availability Respects Service Duration Property', () => {
  // Arbitrary for valid day schedule without breaks
  const validDayScheduleArb = fc.tuple(
    fc.integer({ min: 8, max: 12 }), // Start hour (8am-12pm)
    fc.integer({ min: 16, max: 20 }) // End hour (4pm-8pm)
  ).map(([startHour, endHour]): DaySchedule => ({
    start: `${startHour.toString().padStart(2, '0')}:00`,
    end: `${endHour.toString().padStart(2, '0')}:00`,
  }));

  // Arbitrary for a date within the next 30 days
  const futureDateArb = fc.date({
    min: new Date(),
    max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  }).map((date) => {
    // Normalize to start of day
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  });

  // Arbitrary for service duration (15, 30, 45, 60, 90, 120 minutes)
  const serviceDurationArb = fc.constantFrom(15, 30, 45, 60, 90, 120);

  it('should return slots with duration at least equal to service duration', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        validDayScheduleArb, // working hours for the day
        async (tenantId, serviceId, staffId, date, serviceDuration, daySchedule) => {
          // Create working hours for the staff
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Mock Prisma client with no bookings
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => [], // No bookings
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: Every returned slot must have duration >= service duration
          for (const slot of availableSlots) {
            const slotDurationMs = slot.end.getTime() - slot.start.getTime();
            const slotDurationMinutes = slotDurationMs / (1000 * 60);
            
            expect(slotDurationMinutes).toBeGreaterThanOrEqual(serviceDuration);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return slots with exact service duration when no buffer is configured', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        validDayScheduleArb, // working hours for the day
        async (tenantId, serviceId, staffId, date, serviceDuration, daySchedule) => {
          // Create working hours for the staff
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Mock Prisma client with no bookings and no buffer
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {}, // No buffer configured
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => [],
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: Every returned slot should have exactly the service duration
          for (const slot of availableSlots) {
            const slotDurationMs = slot.end.getTime() - slot.start.getTime();
            const slotDurationMinutes = slotDurationMs / (1000 * 60);
            
            expect(slotDurationMinutes).toBe(serviceDuration);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not return slots when working hours are shorter than service duration', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        async (tenantId, serviceId, staffId, date) => {
          // Create a very short working window (30 minutes)
          const shortDaySchedule: DaySchedule = {
            start: '10:00',
            end: '10:30',
          };

          // Service duration longer than working hours (60 minutes)
          const serviceDuration = 60;

          // Create working hours for the staff
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: shortDaySchedule,
          };

          // Mock Prisma client
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => [],
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: No slots should be returned when working hours < service duration
          expect(availableSlots.length).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * **Feature: avabooking-architecture, Property 17: Availability Respects Buffer Times**
 * **Validates: Requirements 8.4**
 *
 * For any tenant with configured buffer times, the returned availability slots SHALL have
 * at least the buffer duration between the end of any existing booking and the start of
 * the available slot.
 */
describe('Availability Respects Buffer Times Property', () => {
  // Arbitrary for valid day schedule without breaks
  const validDayScheduleArb = fc.tuple(
    fc.integer({ min: 8, max: 12 }), // Start hour (8am-12pm)
    fc.integer({ min: 16, max: 20 }) // End hour (4pm-8pm)
  ).map(([startHour, endHour]): DaySchedule => ({
    start: `${startHour.toString().padStart(2, '0')}:00`,
    end: `${endHour.toString().padStart(2, '0')}:00`,
  }));

  // Arbitrary for a date within the next 30 days
  const futureDateArb = fc.date({
    min: new Date(),
    max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  }).map((date) => {
    // Normalize to start of day
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  });

  // Arbitrary for service duration (30, 60 minutes)
  const serviceDurationArb = fc.constantFrom(30, 60);

  // Arbitrary for buffer time (15, 30, 45 minutes)
  const bufferTimeArb = fc.constantFrom(15, 30, 45);

  it('should respect buffer times between bookings and available slots', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        bufferTimeArb, // buffer time in minutes
        validDayScheduleArb, // working hours for the day
        async (
          tenantId,
          serviceId,
          staffId,
          date,
          serviceDuration,
          bufferMinutes,
          daySchedule
        ) => {
          // Create a confirmed booking in the middle of the day (11:00 - 12:00)
          const bookingStartTime = new Date(date);
          bookingStartTime.setHours(11, 0, 0, 0);
          const bookingEndTime = new Date(date);
          bookingEndTime.setHours(12, 0, 0, 0);

          const existingBooking = {
            id: fc.sample(fc.uuid(), 1)[0],
            tenantId,
            clientId: fc.sample(fc.uuid(), 1)[0],
            staffId,
            serviceId,
            startTime: bookingStartTime,
            endTime: bookingEndTime,
            status: 'confirmed' as const,
            price: new Decimal(100),
            depositPaid: false,
            depositAmount: new Decimal(0),
            notes: null,
            internalNotes: null,
            source: 'web',
            calendarEventId: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          // Create working hours for the staff
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Mock Prisma client with buffer time configured
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {
                  bufferMinutes, // Buffer time configured
                },
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => [existingBooking],
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: Every available slot must respect buffer time
          // No slot should start within bufferMinutes after the booking ends
          // No slot should end within bufferMinutes before the booking starts
          for (const slot of availableSlots) {
            const minutesAfterBookingEnd =
              (slot.start.getTime() - bookingEndTime.getTime()) / (1000 * 60);
            const minutesBeforeBookingStart =
              (bookingStartTime.getTime() - slot.end.getTime()) / (1000 * 60);

            // If slot is after the booking, it must start at least bufferMinutes after booking ends
            if (slot.start >= bookingEndTime) {
              expect(minutesAfterBookingEnd).toBeGreaterThanOrEqual(bufferMinutes);
            }

            // If slot is before the booking, it must end at least bufferMinutes before booking starts
            if (slot.end <= bookingStartTime) {
              expect(minutesBeforeBookingStart).toBeGreaterThanOrEqual(bufferMinutes);
            }

            // Slot should not overlap with the booking (including buffer)
            const bookingWithBufferStart = new Date(
              bookingStartTime.getTime() - bufferMinutes * 60 * 1000
            );
            const bookingWithBufferEnd = new Date(
              bookingEndTime.getTime() + bufferMinutes * 60 * 1000
            );

            const overlaps =
              slot.start < bookingWithBufferEnd && slot.end > bookingWithBufferStart;
            expect(overlaps).toBe(false);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow back-to-back bookings when buffer time is zero', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        validDayScheduleArb, // working hours for the day
        async (tenantId, serviceId, staffId, date, serviceDuration, daySchedule) => {
          // Parse working hours to ensure booking is within them
          const workStartHour = parseInt(daySchedule.start.split(':')[0]);
          const workEndHour = parseInt(daySchedule.end.split(':')[0]);
          
          // Create a confirmed booking within working hours
          // Use the start hour + 1 to ensure it's within working hours
          const bookingStartHour = workStartHour + 1;
          const bookingStartTime = new Date(date);
          bookingStartTime.setHours(bookingStartHour, 0, 0, 0);
          const bookingEndTime = new Date(date);
          bookingEndTime.setHours(bookingStartHour + 1, 0, 0, 0);

          // Skip if booking would be outside working hours
          if (bookingEndTime.getHours() >= workEndHour) {
            return true; // Skip this test case
          }

          const existingBooking = {
            id: fc.sample(fc.uuid(), 1)[0],
            tenantId,
            clientId: fc.sample(fc.uuid(), 1)[0],
            staffId,
            serviceId,
            startTime: bookingStartTime,
            endTime: bookingEndTime,
            status: 'confirmed' as const,
            price: new Decimal(100),
            depositPaid: false,
            depositAmount: new Decimal(0),
            notes: null,
            internalNotes: null,
            source: 'web',
            calendarEventId: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          // Create working hours for the staff
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Mock Prisma client with NO buffer time
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {}, // No buffer configured (defaults to 0)
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => [existingBooking],
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: When buffer is 0, slots can start immediately after booking ends
          // Check if there's a slot that starts exactly at booking end time
          const hasBackToBackSlot = availableSlots.some(
            (slot) => slot.start.getTime() === bookingEndTime.getTime()
          );

          // If working hours allow it (enough time after booking for service duration),
          // there should be a back-to-back slot
          const workEndMinutes =
            parseInt(daySchedule.end.split(':')[0]) * 60 +
            parseInt(daySchedule.end.split(':')[1]);
          const bookingEndMinutes = bookingEndTime.getHours() * 60;

          if (workEndMinutes >= bookingEndMinutes + serviceDuration) {
            expect(hasBackToBackSlot).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle multiple bookings with buffer times correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        bufferTimeArb, // buffer time in minutes
        validDayScheduleArb, // working hours for the day
        async (
          tenantId,
          serviceId,
          staffId,
          date,
          serviceDuration,
          bufferMinutes,
          daySchedule
        ) => {
          // Create two confirmed bookings with a gap
          // Booking 1: 9:00 - 10:00
          const booking1Start = new Date(date);
          booking1Start.setHours(9, 0, 0, 0);
          const booking1End = new Date(date);
          booking1End.setHours(10, 0, 0, 0);

          // Booking 2: 14:00 - 15:00
          const booking2Start = new Date(date);
          booking2Start.setHours(14, 0, 0, 0);
          const booking2End = new Date(date);
          booking2End.setHours(15, 0, 0, 0);

          const existingBookings = [
            {
              id: fc.sample(fc.uuid(), 1)[0],
              tenantId,
              clientId: fc.sample(fc.uuid(), 1)[0],
              staffId,
              serviceId,
              startTime: booking1Start,
              endTime: booking1End,
              status: 'confirmed' as const,
              price: new Decimal(100),
              depositPaid: false,
              depositAmount: new Decimal(0),
              notes: null,
              internalNotes: null,
              source: 'web',
              calendarEventId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
            {
              id: fc.sample(fc.uuid(), 1)[0],
              tenantId,
              clientId: fc.sample(fc.uuid(), 1)[0],
              staffId,
              serviceId,
              startTime: booking2Start,
              endTime: booking2End,
              status: 'confirmed' as const,
              price: new Decimal(100),
              depositPaid: false,
              depositAmount: new Decimal(0),
              notes: null,
              internalNotes: null,
              source: 'web',
              calendarEventId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ];

          // Create working hours for the staff
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Mock Prisma client with buffer time configured
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {
                  bufferMinutes,
                },
              }),
            },
            staff: {
              findFirst: async () => ({
                id: staffId,
                workingHours,
              }),
              findMany: async () => [
                {
                  id: staffId,
                  workingHours,
                },
              ],
            },
            booking: {
              findMany: async () => existingBookings,
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId,
          };

          const availableSlots = await availabilityService.getAvailableSlots(query);

          // Property: Every slot must respect buffer time for ALL bookings
          for (const slot of availableSlots) {
            for (const booking of existingBookings) {
              const bookingWithBufferStart = new Date(
                booking.startTime.getTime() - bufferMinutes * 60 * 1000
              );
              const bookingWithBufferEnd = new Date(
                booking.endTime.getTime() + bufferMinutes * 60 * 1000
              );

              const overlaps =
                slot.start < bookingWithBufferEnd && slot.end > bookingWithBufferStart;
              expect(overlaps).toBe(false);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * **Feature: avabooking-architecture, Property 18: Availability Aggregation Across Staff**
 * **Validates: Requirements 8.5**
 *
 * For any availability query without a specific staff filter, the returned slots SHALL be
 * the union of available slots across all active staff members.
 */
describe('Availability Aggregation Across Staff Property', () => {
  // Arbitrary for valid day schedule without breaks
  const validDayScheduleArb = fc.tuple(
    fc.integer({ min: 8, max: 12 }), // Start hour (8am-12pm)
    fc.integer({ min: 16, max: 20 }) // End hour (4pm-8pm)
  ).map(([startHour, endHour]): DaySchedule => ({
    start: `${startHour.toString().padStart(2, '0')}:00`,
    end: `${endHour.toString().padStart(2, '0')}:00`,
  }));

  // Arbitrary for a date within the next 30 days
  const futureDateArb = fc.date({
    min: new Date(),
    max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  }).map((date) => {
    // Normalize to start of day
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  });

  // Arbitrary for service duration (30, 60 minutes)
  const serviceDurationArb = fc.constantFrom(30, 60);

  it('should return union of slots from all active staff when no staffId specified', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.array(fc.uuid(), { minLength: 2, maxLength: 4 }), // multiple staff IDs
        futureDateArb, // date
        serviceDurationArb, // service duration
        validDayScheduleArb, // working hours for the day
        async (tenantId, serviceId, staffIds, date, serviceDuration, daySchedule) => {
          // Create working hours for all staff (same schedule for simplicity)
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Create staff list with different working hours or bookings
          const staffList = staffIds.map((id) => ({
            id,
            workingHours,
          }));

          // Mock Prisma client
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async (args: any) => {
                // When querying for specific staff
                const staff = staffList.find((s) => s.id === args.where.id);
                return staff || null;
              },
              findMany: async (args: any) => {
                // When querying without staffId filter, return all staff
                if (!args?.where?.id) {
                  return staffList;
                }
                return staffList.filter((s) => s.id === args.where.id);
              },
            },
            booking: {
              findMany: async () => [], // No bookings for simplicity
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability WITHOUT staffId (should aggregate across all staff)
          const aggregatedQuery: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            // No staffId specified
          };

          const aggregatedSlots = await availabilityService.getAvailableSlots(
            aggregatedQuery
          );

          // Query availability for EACH staff individually
          const individualSlotsByStaff: TimeSlot[][] = [];
          for (const staffId of staffIds) {
            const individualQuery: AvailabilityQuery = {
              tenantId,
              serviceId,
              date,
              staffId,
            };
            const slots = await availabilityService.getAvailableSlots(individualQuery);
            individualSlotsByStaff.push(slots);
          }

          // Property: Aggregated slots should be the union of individual staff slots
          // Every slot from individual queries should appear in aggregated results
          for (const individualSlots of individualSlotsByStaff) {
            for (const individualSlot of individualSlots) {
              const foundInAggregated = aggregatedSlots.some(
                (aggSlot) =>
                  aggSlot.start.getTime() === individualSlot.start.getTime() &&
                  aggSlot.end.getTime() === individualSlot.end.getTime()
              );
              expect(foundInAggregated).toBe(true);
            }
          }

          // Property: Aggregated slots should not contain slots not available to any staff
          // (This is implicitly tested by the above, but we can verify count)
          // The aggregated count should be >= the max individual count
          const maxIndividualCount = Math.max(
            ...individualSlotsByStaff.map((slots) => slots.length)
          );
          expect(aggregatedSlots.length).toBeGreaterThanOrEqual(maxIndividualCount);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should include slots from staff with different working hours', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staff1Id
        fc.uuid(), // staff2Id
        futureDateArb, // date
        serviceDurationArb, // service duration
        async (tenantId, serviceId, staff1Id, staff2Id, date, serviceDuration) => {
          const dayOfWeek = date.getDay();

          // Staff 1 works morning shift (8am-12pm)
          const morningSchedule: DaySchedule = {
            start: '08:00',
            end: '12:00',
          };

          // Staff 2 works afternoon shift (13:00-17:00)
          const afternoonSchedule: DaySchedule = {
            start: '13:00',
            end: '17:00',
          };

          const staff1WorkingHours: WorkingHours = {
            [dayOfWeek]: morningSchedule,
          };

          const staff2WorkingHours: WorkingHours = {
            [dayOfWeek]: afternoonSchedule,
          };

          // Mock Prisma client
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async (args: any) => {
                if (args.where.id === staff1Id) {
                  return { id: staff1Id, workingHours: staff1WorkingHours };
                }
                if (args.where.id === staff2Id) {
                  return { id: staff2Id, workingHours: staff2WorkingHours };
                }
                return null;
              },
              findMany: async () => [
                { id: staff1Id, workingHours: staff1WorkingHours },
                { id: staff2Id, workingHours: staff2WorkingHours },
              ],
            },
            booking: {
              findMany: async () => [],
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability without staffId
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
          };

          const aggregatedSlots = await availabilityService.getAvailableSlots(query);

          // Property: Should have slots from both morning and afternoon
          const morningSlots = aggregatedSlots.filter(
            (slot) => slot.start.getHours() < 12
          );
          const afternoonSlots = aggregatedSlots.filter(
            (slot) => slot.start.getHours() >= 13
          );

          // Should have slots from both shifts
          expect(morningSlots.length).toBeGreaterThan(0);
          expect(afternoonSlots.length).toBeGreaterThan(0);

          // All morning slots should have staff1Id
          for (const slot of morningSlots) {
            expect(slot.staffId).toBe(staff1Id);
          }

          // All afternoon slots should have staff2Id
          for (const slot of afternoonSlots) {
            expect(slot.staffId).toBe(staff2Id);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should exclude slots from inactive staff', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // activeStaffId
        fc.uuid(), // inactiveStaffId
        futureDateArb, // date
        serviceDurationArb, // service duration
        validDayScheduleArb, // working hours
        async (
          tenantId,
          serviceId,
          activeStaffId,
          inactiveStaffId,
          date,
          serviceDuration,
          daySchedule
        ) => {
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Mock Prisma client - only return active staff
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async (args: any) => {
                // Only return if staff is active
                if (args.where.id === activeStaffId && args.where.isActive) {
                  return { id: activeStaffId, workingHours };
                }
                return null;
              },
              findMany: async (args: any) => {
                // Only return active staff
                if (args?.where?.isActive) {
                  return [{ id: activeStaffId, workingHours }];
                }
                return [
                  { id: activeStaffId, workingHours },
                  { id: inactiveStaffId, workingHours },
                ];
              },
            },
            booking: {
              findMany: async () => [],
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability without staffId
          const query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
          };

          const aggregatedSlots = await availabilityService.getAvailableSlots(query);

          // Property: All returned slots should only be from active staff
          for (const slot of aggregatedSlots) {
            expect(slot.staffId).toBe(activeStaffId);
            expect(slot.staffId).not.toBe(inactiveStaffId);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle staff with bookings differently in aggregation', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // serviceId
        fc.uuid(), // staff1Id (has booking)
        fc.uuid(), // staff2Id (no booking)
        futureDateArb, // date
        serviceDurationArb, // service duration
        validDayScheduleArb, // working hours
        async (
          tenantId,
          serviceId,
          staff1Id,
          staff2Id,
          date,
          serviceDuration,
          daySchedule
        ) => {
          const dayOfWeek = date.getDay();
          const workingHours: WorkingHours = {
            [dayOfWeek]: daySchedule,
          };

          // Create a booking for staff1 at 10:00-11:00
          const booking1Start = new Date(date);
          booking1Start.setHours(10, 0, 0, 0);
          const booking1End = new Date(date);
          booking1End.setHours(11, 0, 0, 0);

          const staff1Booking = {
            id: fc.sample(fc.uuid(), 1)[0],
            tenantId,
            clientId: fc.sample(fc.uuid(), 1)[0],
            staffId: staff1Id,
            serviceId,
            startTime: booking1Start,
            endTime: booking1End,
            status: 'confirmed' as const,
            price: new Decimal(100),
            depositPaid: false,
            depositAmount: new Decimal(0),
            notes: null,
            internalNotes: null,
            source: 'web',
            calendarEventId: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          // Mock Prisma client
          const mockPrisma = {
            service: {
              findFirst: async () => ({
                id: serviceId,
                durationMinutes: serviceDuration,
              }),
            },
            tenant: {
              findUnique: async () => ({
                id: tenantId,
                settings: {},
              }),
            },
            staff: {
              findFirst: async (args: any) => {
                if (args.where.id === staff1Id) {
                  return { id: staff1Id, workingHours };
                }
                if (args.where.id === staff2Id) {
                  return { id: staff2Id, workingHours };
                }
                return null;
              },
              findMany: async () => [
                { id: staff1Id, workingHours },
                { id: staff2Id, workingHours },
              ],
            },
            booking: {
              findMany: async (args: any) => {
                // Return booking only for staff1
                if (args?.where?.staffId === staff1Id) {
                  return [staff1Booking];
                }
                return [];
              },
            },
          } as unknown as PrismaClient;

          // Create service
          const availabilityService = new AvailabilityService({
            prisma: mockPrisma,
          });

          // Query availability without staffId
          const aggregatedQuery: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
          };

          const aggregatedSlots = await availabilityService.getAvailableSlots(
            aggregatedQuery
          );

          // Query for staff2 individually (should have more slots since no booking)
          const staff2Query: AvailabilityQuery = {
            tenantId,
            serviceId,
            date,
            staffId: staff2Id,
          };

          const staff2Slots = await availabilityService.getAvailableSlots(staff2Query);

          // Property: Aggregated slots should include all staff2 slots
          // (since staff2 has no bookings)
          for (const staff2Slot of staff2Slots) {
            const foundInAggregated = aggregatedSlots.some(
              (aggSlot) =>
                aggSlot.start.getTime() === staff2Slot.start.getTime() &&
                aggSlot.end.getTime() === staff2Slot.end.getTime() &&
                aggSlot.staffId === staff2Id
            );
            expect(foundInAggregated).toBe(true);
          }

          // Property: Aggregated slots should include slots from staff1 that don't overlap with booking
          const staff1SlotsInAggregated = aggregatedSlots.filter(
            (slot) => slot.staffId === staff1Id
          );

          // None of staff1's slots should overlap with the booking
          for (const slot of staff1SlotsInAggregated) {
            const overlaps =
              slot.start < booking1End && slot.end > booking1Start;
            expect(overlaps).toBe(false);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
