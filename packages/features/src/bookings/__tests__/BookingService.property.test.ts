import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { BookingService } from '../BookingService';
import { ConflictError } from '../../shared/errors';
import type { IBookingRepository, Booking, CreateBookingInput, BookingFilter, BookingStatus, UpdateBookingInput } from '../types';
import type { PrismaClient } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * **Feature: avabooking-architecture, Property 3: Booking Slot Availability Validation**
 * **Validates: Requirements 2.2**
 *
 * For any booking creation attempt where the requested time slot overlaps with
 * an existing confirmed booking for the same staff member, the Booking_Service
 * SHALL reject the creation.
 */
describe('Booking Slot Availability Validation Property', () => {
  // Helper to create a mock booking
  const createMockBooking = (overrides: Partial<Booking>): Booking => ({
    id: 'test-booking-id',
    tenantId: 'test-tenant-id',
    clientId: 'test-client-id',
    staffId: null,
    serviceId: 'test-service-id',
    startTime: new Date(),
    endTime: new Date(Date.now() + 60 * 60 * 1000),
    status: 'confirmed',
    price: new Decimal(100),
    depositPaid: false,
    depositAmount: new Decimal(0),
    notes: null,
    internalNotes: null,
    source: 'web',
    calendarEventId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  // Factory to create a mock repository with existing bookings
  const createMockRepository = (existingBookings: Booking[]): IBookingRepository => ({
    findById: async (id: string) => existingBookings.find((b) => b.id === id) ?? null,
    findByTenant: async (tenantId: string) => existingBookings.filter((b) => b.tenantId === tenantId),
    findByFilter: async (filter: BookingFilter) => {
      return existingBookings.filter((b) => {
        if (b.tenantId !== filter.tenantId) return false;
        if (filter.clientId && b.clientId !== filter.clientId) return false;
        if (filter.staffId && b.staffId !== filter.staffId) return false;
        if (filter.status && b.status !== filter.status) return false;
        return true;
      });
    },
    findByDateRange: async (tenantId: string, start: Date, end: Date) => {
      return existingBookings.filter(
        (b) => b.tenantId === tenantId && b.startTime >= start && b.startTime <= end
      );
    },
    create: async (data: CreateBookingInput & { endTime: Date; price: Decimal }): Promise<Booking> => ({
      id: 'new-booking-id',
      tenantId: data.tenantId,
      clientId: data.clientId,
      staffId: data.staffId ?? null,
      serviceId: data.serviceId,
      startTime: data.startTime,
      endTime: data.endTime,
      status: 'pending',
      price: data.price,
      depositPaid: false,
      depositAmount: new Decimal(0),
      notes: data.notes ?? null,
      internalNotes: null,
      source: 'web',
      calendarEventId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    updateStatus: async (id: string, status: BookingStatus): Promise<Booking> => {
      const booking = existingBookings.find((b) => b.id === id);
      if (!booking) throw new Error('Booking not found');
      return { ...booking, status };
    },
    update: async (id: string, data: UpdateBookingInput): Promise<Booking> => {
      const booking = existingBookings.find((b) => b.id === id);
      if (!booking) throw new Error('Booking not found');
      return { ...booking, ...data };
    },
    delete: async () => {},
  });

  // Create mock PrismaClient that simulates overlap checking
  const createMockPrisma = (
    existingBookings: Booking[],
    tenantActive: boolean = true,
    serviceExists: boolean = true,
    serviceActive: boolean = true
  ): PrismaClient => {
    return {
      tenant: {
        findUnique: async () => tenantActive ? { isActive: true } : { isActive: false },
      },
      service: {
        findUnique: async () => serviceExists ? {
          id: 'test-service-id',
          tenantId: 'test-tenant-id',
          isActive: serviceActive,
          durationMinutes: 60,
          price: new Decimal(100),
        } : null,
      },
      booking: {
        count: async ({ where }: { where: any }) => {
          // Simulate overlap checking logic matching BookingService.validateSlotAvailability
          const tenantId = where.tenantId;
          const staffId = where.staffId;
          const orConditions = where.OR;

          if (!orConditions || orConditions.length === 0) return 0;

          // Extract the new booking time boundaries from the OR conditions
          // The BookingService uses this pattern:
          // OR: [
          //   { AND: [{ startTime: { lte: startTime } }, { endTime: { gt: startTime } }] },  // starts during
          //   { AND: [{ startTime: { lt: endTime } }, { endTime: { gte: endTime } }] },      // ends during
          //   { AND: [{ startTime: { gte: startTime } }, { endTime: { lte: endTime } }] },   // contained
          // ]
          
          // Get the new booking start time from first condition
          const newStart = orConditions[0]?.AND?.[0]?.startTime?.lte;
          // Get the new booking end time from second condition
          const newEnd = orConditions[1]?.AND?.[0]?.startTime?.lt;

          if (!newStart || !newEnd) return 0;

          // Count overlapping confirmed bookings
          return existingBookings.filter((b) => {
            if (b.tenantId !== tenantId) return false;
            if (b.staffId !== staffId) return false;
            if (b.status !== 'confirmed') return false;

            // Check for overlap: two intervals [a,b) and [c,d) overlap if a < d && c < b
            const existingStart = b.startTime.getTime();
            const existingEnd = b.endTime.getTime();
            const checkStart = newStart.getTime();
            const checkEnd = newEnd.getTime();

            // Check overlap
            return existingStart < checkEnd && checkStart < existingEnd;
          }).length;
        },
      },
    } as unknown as PrismaClient;
  };

  // Arbitrary for time offsets (in minutes)
  const timeOffsetArb = fc.integer({ min: 0, max: 24 * 60 }); // 0 to 24 hours in minutes

  // Arbitrary for service duration (in minutes)
  const durationArb = fc.integer({ min: 15, max: 240 }); // 15 min to 4 hours

  it('should reject booking when new slot starts during existing confirmed booking', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // staffId
        fc.uuid(), // serviceId
        timeOffsetArb, // existing booking start offset
        durationArb, // existing booking duration
        async (tenantId, clientId, staffId, serviceId, existingStartOffset, existingDuration) => {
          // Arrange: Create an existing confirmed booking
          const baseTime = new Date('2025-01-15T09:00:00Z');
          const existingStart = new Date(baseTime.getTime() + existingStartOffset * 60 * 1000);
          const existingEnd = new Date(existingStart.getTime() + existingDuration * 60 * 1000);

          const existingBooking = createMockBooking({
            id: 'existing-booking-id',
            tenantId,
            staffId,
            serviceId,
            startTime: existingStart,
            endTime: existingEnd,
            status: 'confirmed',
          });

          // New booking starts during the existing booking (overlap)
          // Ensure overlapOffset is strictly less than existingDuration so new booking starts BEFORE existing ends
          const overlapOffset = Math.floor(existingDuration / 2); // Start halfway through existing booking
          const newStart = new Date(existingStart.getTime() + overlapOffset * 60 * 1000);

          const mockPrisma = createMockPrisma([existingBooking], true, true, true);
          // Override service to return correct tenant and duration
          (mockPrisma.service as any).findUnique = async () => ({
            id: serviceId,
            tenantId,
            isActive: true,
            durationMinutes: 60,
            price: new Decimal(100),
          });

          const bookingService = new BookingService({
            bookingRepo: createMockRepository([existingBooking]),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw ConflictError
          await expect(
            bookingService.createBooking({
              tenantId,
              clientId,
              staffId,
              serviceId,
              startTime: newStart,
            })
          ).rejects.toThrow(ConflictError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject booking when new slot ends during existing confirmed booking', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // staffId
        fc.uuid(), // serviceId
        timeOffsetArb, // existing booking start offset
        async (tenantId, clientId, staffId, serviceId, existingStartOffset) => {
          // Arrange: Create an existing confirmed booking
          const baseTime = new Date('2025-01-15T09:00:00Z');
          const existingStart = new Date(baseTime.getTime() + existingStartOffset * 60 * 1000);
          const existingEnd = new Date(existingStart.getTime() + 60 * 60 * 1000); // 60 min duration

          const existingBooking = createMockBooking({
            id: 'existing-booking-id',
            tenantId,
            staffId,
            serviceId,
            startTime: existingStart,
            endTime: existingEnd,
            status: 'confirmed',
          });

          // New booking starts before existing but ends during it
          // New booking: 60 min duration, starts 30 min before existing
          const newStart = new Date(existingStart.getTime() - 30 * 60 * 1000);

          const mockPrisma = createMockPrisma([existingBooking], true, true, true);
          (mockPrisma.service as any).findUnique = async () => ({
            id: serviceId,
            tenantId,
            isActive: true,
            durationMinutes: 60, // New booking will end 30 min into existing
            price: new Decimal(100),
          });

          const bookingService = new BookingService({
            bookingRepo: createMockRepository([existingBooking]),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw ConflictError
          await expect(
            bookingService.createBooking({
              tenantId,
              clientId,
              staffId,
              serviceId,
              startTime: newStart,
            })
          ).rejects.toThrow(ConflictError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject booking when new slot completely contains existing confirmed booking', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // staffId
        fc.uuid(), // serviceId
        timeOffsetArb, // existing booking start offset
        async (tenantId, clientId, staffId, serviceId, existingStartOffset) => {
          // Arrange: Create a short existing confirmed booking
          const baseTime = new Date('2025-01-15T09:00:00Z');
          const existingStart = new Date(baseTime.getTime() + existingStartOffset * 60 * 1000);
          const existingEnd = new Date(existingStart.getTime() + 30 * 60 * 1000); // 30 min duration

          const existingBooking = createMockBooking({
            id: 'existing-booking-id',
            tenantId,
            staffId,
            serviceId,
            startTime: existingStart,
            endTime: existingEnd,
            status: 'confirmed',
          });

          // New booking starts before and ends after existing (contains it)
          const newStart = new Date(existingStart.getTime() - 15 * 60 * 1000);

          const mockPrisma = createMockPrisma([existingBooking], true, true, true);
          (mockPrisma.service as any).findUnique = async () => ({
            id: serviceId,
            tenantId,
            isActive: true,
            durationMinutes: 60, // New booking will contain the 30 min existing
            price: new Decimal(100),
          });

          const bookingService = new BookingService({
            bookingRepo: createMockRepository([existingBooking]),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw ConflictError
          await expect(
            bookingService.createBooking({
              tenantId,
              clientId,
              staffId,
              serviceId,
              startTime: newStart,
            })
          ).rejects.toThrow(ConflictError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow booking when slot does not overlap with existing confirmed bookings', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // staffId
        fc.uuid(), // serviceId
        timeOffsetArb, // existing booking start offset
        fc.integer({ min: 61, max: 300 }), // gap between bookings (> 60 min service duration)
        async (tenantId, clientId, staffId, serviceId, existingStartOffset, gapMinutes) => {
          // Arrange: Create an existing confirmed booking
          const baseTime = new Date('2025-01-15T09:00:00Z');
          const existingStart = new Date(baseTime.getTime() + existingStartOffset * 60 * 1000);
          const existingEnd = new Date(existingStart.getTime() + 60 * 60 * 1000); // 60 min duration

          const existingBooking = createMockBooking({
            id: 'existing-booking-id',
            tenantId,
            staffId,
            serviceId,
            startTime: existingStart,
            endTime: existingEnd,
            status: 'confirmed',
          });

          // New booking starts after existing ends (no overlap)
          const newStart = new Date(existingEnd.getTime() + (gapMinutes - 60) * 60 * 1000);

          // Pass existing booking to Prisma mock so overlap check is actually exercised
          const mockPrisma = createMockPrisma([existingBooking], true, true, true);
          (mockPrisma.service as any).findUnique = async () => ({
            id: serviceId,
            tenantId,
            isActive: true,
            durationMinutes: 60,
            price: new Decimal(100),
          });

          const bookingService = new BookingService({
            bookingRepo: createMockRepository([existingBooking]),
            prisma: mockPrisma,
          });

          // Act: Create booking
          const result = await bookingService.createBooking({
            tenantId,
            clientId,
            staffId,
            serviceId,
            startTime: newStart,
          });

          // Assert: Should succeed
          expect(result).toBeDefined();
          expect(result.tenantId).toBe(tenantId);
          expect(result.staffId).toBe(staffId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow booking for different staff member even with overlapping time', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // staffId1
        fc.uuid(), // staffId2 (different staff)
        fc.uuid(), // serviceId
        timeOffsetArb, // booking start offset
        async (tenantId, clientId, staffId1, staffId2, serviceId, startOffset) => {
          // Skip if staff IDs are the same
          fc.pre(staffId1 !== staffId2);

          // Arrange: Create an existing confirmed booking for staff1
          const baseTime = new Date('2025-01-15T09:00:00Z');
          const bookingStart = new Date(baseTime.getTime() + startOffset * 60 * 1000);
          const bookingEnd = new Date(bookingStart.getTime() + 60 * 60 * 1000);

          const existingBooking = createMockBooking({
            id: 'existing-booking-id',
            tenantId,
            staffId: staffId1,
            serviceId,
            startTime: bookingStart,
            endTime: bookingEnd,
            status: 'confirmed',
          });

          // New booking for staff2 at the same time (should be allowed)
          // Pass existing booking to Prisma mock - overlap check should pass since staffId differs
          const mockPrisma = createMockPrisma([existingBooking], true, true, true);
          (mockPrisma.service as any).findUnique = async () => ({
            id: serviceId,
            tenantId,
            isActive: true,
            durationMinutes: 60,
            price: new Decimal(100),
          });

          const bookingService = new BookingService({
            bookingRepo: createMockRepository([existingBooking]),
            prisma: mockPrisma,
          });

          // Act: Create booking for different staff
          const result = await bookingService.createBooking({
            tenantId,
            clientId,
            staffId: staffId2,
            serviceId,
            startTime: bookingStart, // Same time as existing
          });

          // Assert: Should succeed since it's a different staff member
          expect(result).toBeDefined();
          expect(result.staffId).toBe(staffId2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow booking when existing booking is not confirmed (pending/cancelled)', async () => {
    const nonConfirmedStatusArb = fc.constantFrom<BookingStatus>('pending', 'cancelled', 'completed', 'no_show');

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // staffId
        fc.uuid(), // serviceId
        timeOffsetArb, // booking start offset
        nonConfirmedStatusArb, // non-confirmed status
        async (tenantId, clientId, staffId, serviceId, startOffset, existingStatus) => {
          // Arrange: Create an existing non-confirmed booking
          const baseTime = new Date('2025-01-15T09:00:00Z');
          const bookingStart = new Date(baseTime.getTime() + startOffset * 60 * 1000);
          const bookingEnd = new Date(bookingStart.getTime() + 60 * 60 * 1000);

          const existingBooking = createMockBooking({
            id: 'existing-booking-id',
            tenantId,
            staffId,
            serviceId,
            startTime: bookingStart,
            endTime: bookingEnd,
            status: existingStatus, // Not confirmed
          });

          // New booking at the same time (should be allowed since existing is not confirmed)
          // Pass existing booking to Prisma mock - overlap check should pass since status is not 'confirmed'
          const mockPrisma = createMockPrisma([existingBooking], true, true, true);
          (mockPrisma.service as any).findUnique = async () => ({
            id: serviceId,
            tenantId,
            isActive: true,
            durationMinutes: 60,
            price: new Decimal(100),
          });

          const bookingService = new BookingService({
            bookingRepo: createMockRepository([existingBooking]),
            prisma: mockPrisma,
          });

          // Act: Create booking at same time
          const result = await bookingService.createBooking({
            tenantId,
            clientId,
            staffId,
            serviceId,
            startTime: bookingStart,
          });

          // Assert: Should succeed since existing booking is not confirmed
          expect(result).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: avabooking-architecture, Property 5: Booking Status Transition Validity**
 * **Validates: Requirements 2.4**
 *
 * For any booking status update attempt, the transition SHALL succeed only if
 * the new status is in the valid transitions set for the current status
 * (pending→[confirmed,cancelled], confirmed→[completed,cancelled,no_show],
 * cancelled→[], completed→[], no_show→[]).
 */
describe('Booking Status Transition Validity Property', () => {
  // Valid status transitions map (from types.ts)
  const VALID_STATUS_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['completed', 'cancelled', 'no_show'],
    cancelled: [],
    completed: [],
    no_show: [],
  };

  // All possible booking statuses
  const ALL_STATUSES: BookingStatus[] = ['pending', 'confirmed', 'cancelled', 'completed', 'no_show'];

  // Helper to create a mock booking with a specific status
  const createMockBooking = (overrides: Partial<Booking>): Booking => ({
    id: 'test-booking-id',
    tenantId: 'test-tenant-id',
    clientId: 'test-client-id',
    staffId: null,
    serviceId: 'test-service-id',
    startTime: new Date(),
    endTime: new Date(Date.now() + 60 * 60 * 1000),
    status: 'pending',
    price: new Decimal(100),
    depositPaid: false,
    depositAmount: new Decimal(0),
    notes: null,
    internalNotes: null,
    source: 'web',
    calendarEventId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  // Factory to create a mock repository with a booking in a specific status
  const createMockRepository = (booking: Booking): IBookingRepository => ({
    findById: async (id: string) => (id === booking.id ? booking : null),
    findByTenant: async () => [booking],
    findByFilter: async () => [booking],
    findByDateRange: async () => [booking],
    create: async (data: CreateBookingInput & { endTime: Date; price: Decimal }): Promise<Booking> => ({
      ...booking,
      ...data,
      staffId: data.staffId ?? null,
      notes: data.notes ?? null,
    }),
    updateStatus: async (id: string, status: BookingStatus): Promise<Booking> => {
      if (id !== booking.id) throw new Error('Booking not found');
      return { ...booking, status };
    },
    update: async (id: string, data: UpdateBookingInput): Promise<Booking> => {
      if (id !== booking.id) throw new Error('Booking not found');
      return { ...booking, ...data };
    },
    delete: async () => {},
  });

  // Create minimal mock PrismaClient (not used for status transitions)
  const createMockPrisma = (): PrismaClient => {
    return {
      tenant: { findUnique: async () => ({ isActive: true }) },
      service: { findUnique: async () => null },
      booking: { count: async () => 0 },
    } as unknown as PrismaClient;
  };

  // Arbitrary for booking status
  const bookingStatusArb = fc.constantFrom<BookingStatus>(...ALL_STATUSES);

  it('should allow valid status transitions and reject invalid ones', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // bookingId
        bookingStatusArb, // currentStatus
        bookingStatusArb, // newStatus
        async (bookingId, currentStatus, newStatus) => {
          // Arrange: Create a booking with the current status
          const booking = createMockBooking({
            id: bookingId,
            status: currentStatus,
          });
          const tenantId = booking.tenantId;

          const bookingService = new BookingService({
            bookingRepo: createMockRepository(booking),
            prisma: createMockPrisma(),
          });

          // Determine if this transition should be valid
          const validTransitions = VALID_STATUS_TRANSITIONS[currentStatus];
          const shouldSucceed = validTransitions.includes(newStatus);

          // Act: Try to perform the status transition
          let succeeded = false;
          let errorCode = '';

          try {
            // Use the appropriate method based on the target status
            switch (newStatus) {
              case 'confirmed':
                await bookingService.confirmBooking(bookingId, tenantId);
                break;
              case 'cancelled':
                await bookingService.cancelBooking(bookingId, tenantId);
                break;
              case 'completed':
                await bookingService.completeBooking(bookingId, tenantId);
                break;
              case 'no_show':
                await bookingService.markNoShow(bookingId, tenantId);
                break;
              case 'pending':
                // There's no method to transition TO pending, so this should always fail
                // We'll simulate by checking canTransition
                if (!bookingService.canTransition(currentStatus, newStatus)) {
                  throw { code: 'BOOKING_INVALID_STATUS_TRANSITION' };
                }
                break;
            }
            succeeded = true;
          } catch (error: any) {
            errorCode = error.code || '';
          }

          // Assert: Transition should succeed iff it's valid
          if (shouldSucceed) {
            expect(succeeded).toBe(true);
          } else {
            expect(succeeded).toBe(false);
            expect(errorCode).toBe('BOOKING_INVALID_STATUS_TRANSITION');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('canTransition should return true only for valid transitions', () => {
    fc.assert(
      fc.property(
        bookingStatusArb, // currentStatus
        bookingStatusArb, // newStatus
        (currentStatus, newStatus) => {
          // Arrange
          const booking = createMockBooking({ status: currentStatus });
          const bookingService = new BookingService({
            bookingRepo: createMockRepository(booking),
            prisma: createMockPrisma(),
          });

          // Act
          const canTransition = bookingService.canTransition(currentStatus, newStatus);

          // Assert: canTransition should match the expected valid transitions
          const validTransitions = VALID_STATUS_TRANSITIONS[currentStatus];
          const expected = validTransitions.includes(newStatus);

          return canTransition === expected;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('terminal statuses should have no valid outgoing transitions', () => {
    const terminalStatuses: BookingStatus[] = ['cancelled', 'completed', 'no_show'];

    fc.assert(
      fc.property(
        fc.constantFrom<BookingStatus>(...terminalStatuses), // terminalStatus
        bookingStatusArb, // anyTargetStatus
        (terminalStatus, anyTargetStatus) => {
          // Arrange
          const booking = createMockBooking({ status: terminalStatus });
          const bookingService = new BookingService({
            bookingRepo: createMockRepository(booking),
            prisma: createMockPrisma(),
          });

          // Act
          const canTransition = bookingService.canTransition(terminalStatus, anyTargetStatus);

          // Assert: Terminal statuses should never allow transitions
          return canTransition === false;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('pending status should only transition to confirmed or cancelled', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // bookingId
        bookingStatusArb, // targetStatus
        async (bookingId, targetStatus) => {
          // Arrange: Create a pending booking
          const booking = createMockBooking({
            id: bookingId,
            status: 'pending',
          });
          const tenantId = booking.tenantId;

          const bookingService = new BookingService({
            bookingRepo: createMockRepository(booking),
            prisma: createMockPrisma(),
          });

          // Determine expected outcome
          const validFromPending = ['confirmed', 'cancelled'];
          const shouldSucceed = validFromPending.includes(targetStatus);

          // Act
          let succeeded = false;
          try {
            switch (targetStatus) {
              case 'confirmed':
                await bookingService.confirmBooking(bookingId, tenantId);
                break;
              case 'cancelled':
                await bookingService.cancelBooking(bookingId, tenantId);
                break;
              case 'completed':
                await bookingService.completeBooking(bookingId, tenantId);
                break;
              case 'no_show':
                await bookingService.markNoShow(bookingId, tenantId);
                break;
              case 'pending':
                // No method to transition to pending
                if (!bookingService.canTransition('pending', 'pending')) {
                  throw { code: 'BOOKING_INVALID_STATUS_TRANSITION' };
                }
                break;
            }
            succeeded = true;
          } catch {
            succeeded = false;
          }

          // Assert
          expect(succeeded).toBe(shouldSucceed);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('confirmed status should only transition to completed, cancelled, or no_show', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // bookingId
        bookingStatusArb, // targetStatus
        async (bookingId, targetStatus) => {
          // Arrange: Create a confirmed booking
          const booking = createMockBooking({
            id: bookingId,
            status: 'confirmed',
          });
          const tenantId = booking.tenantId;

          const bookingService = new BookingService({
            bookingRepo: createMockRepository(booking),
            prisma: createMockPrisma(),
          });

          // Determine expected outcome
          const validFromConfirmed = ['completed', 'cancelled', 'no_show'];
          const shouldSucceed = validFromConfirmed.includes(targetStatus);

          // Act
          let succeeded = false;
          try {
            switch (targetStatus) {
              case 'confirmed':
                await bookingService.confirmBooking(bookingId, tenantId);
                break;
              case 'cancelled':
                await bookingService.cancelBooking(bookingId, tenantId);
                break;
              case 'completed':
                await bookingService.completeBooking(bookingId, tenantId);
                break;
              case 'no_show':
                await bookingService.markNoShow(bookingId, tenantId);
                break;
              case 'pending':
                if (!bookingService.canTransition('confirmed', 'pending')) {
                  throw { code: 'BOOKING_INVALID_STATUS_TRANSITION' };
                }
                break;
            }
            succeeded = true;
          } catch {
            succeeded = false;
          }

          // Assert
          expect(succeeded).toBe(shouldSucceed);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * **Feature: avabooking-architecture, Property 4: Service Existence Validation for Bookings**
 * **Validates: Requirements 2.3**
 *
 * For any booking creation attempt, if the specified service does not exist
 * or is inactive for the tenant, the Booking_Service SHALL reject the creation.
 */
describe('Service Existence Validation Property', () => {
  // Helper to create a mock booking
  const createMockBooking = (overrides: Partial<Booking>): Booking => ({
    id: 'test-booking-id',
    tenantId: 'test-tenant-id',
    clientId: 'test-client-id',
    staffId: null,
    serviceId: 'test-service-id',
    startTime: new Date(),
    endTime: new Date(Date.now() + 60 * 60 * 1000),
    status: 'confirmed',
    price: new Decimal(100),
    depositPaid: false,
    depositAmount: new Decimal(0),
    notes: null,
    internalNotes: null,
    source: 'web',
    calendarEventId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  // Factory to create a mock repository
  const createMockRepository = (): IBookingRepository => ({
    findById: async () => null,
    findByTenant: async () => [],
    findByFilter: async () => [],
    findByDateRange: async () => [],
    create: async (data: CreateBookingInput & { endTime: Date; price: Decimal }): Promise<Booking> => ({
      id: 'new-booking-id',
      tenantId: data.tenantId,
      clientId: data.clientId,
      staffId: data.staffId ?? null,
      serviceId: data.serviceId,
      startTime: data.startTime,
      endTime: data.endTime,
      status: 'pending',
      price: data.price,
      depositPaid: false,
      depositAmount: new Decimal(0),
      notes: data.notes ?? null,
      internalNotes: null,
      source: 'web',
      calendarEventId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    updateStatus: async (id: string, status: BookingStatus): Promise<Booking> => {
      throw new Error('Booking not found');
    },
    update: async (id: string, data: UpdateBookingInput): Promise<Booking> => {
      throw new Error('Booking not found');
    },
    delete: async () => {},
  });

  // Create mock PrismaClient with configurable service state
  const createMockPrisma = (config: {
    tenantActive?: boolean;
    serviceExists?: boolean;
    serviceActive?: boolean;
    serviceTenantId?: string;
  }): PrismaClient => {
    const {
      tenantActive = true,
      serviceExists = true,
      serviceActive = true,
      serviceTenantId,
    } = config;

    return {
      tenant: {
        findUnique: async () => tenantActive ? { isActive: true } : { isActive: false },
      },
      service: {
        findUnique: async () => serviceExists ? {
          id: 'test-service-id',
          tenantId: serviceTenantId ?? 'test-tenant-id',
          isActive: serviceActive,
          durationMinutes: 60,
          price: new Decimal(100),
        } : null,
      },
      booking: {
        count: async () => 0, // No overlapping bookings
      },
    } as unknown as PrismaClient;
  };

  it('should reject booking when service does not exist', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // serviceId (non-existent)
        fc.date({ min: new Date(), max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }), // startTime
        async (tenantId, clientId, serviceId, startTime) => {
          // Arrange: Service does not exist
          const mockPrisma = createMockPrisma({
            tenantActive: true,
            serviceExists: false,
          });

          const bookingService = new BookingService({
            bookingRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw NotFoundError
          let threwError = false;
          let errorName = '';
          try {
            await bookingService.createBooking({
              tenantId,
              clientId,
              serviceId,
              startTime,
            });
          } catch (error: any) {
            threwError = true;
            errorName = error.name;
          }

          expect(threwError).toBe(true);
          expect(errorName).toBe('NotFoundError');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject booking when service is inactive', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // serviceId
        fc.date({ min: new Date(), max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }), // startTime
        async (tenantId, clientId, serviceId, startTime) => {
          // Arrange: Service exists but is inactive
          const mockPrisma = createMockPrisma({
            tenantActive: true,
            serviceExists: true,
            serviceActive: false,
            serviceTenantId: tenantId,
          });

          const bookingService = new BookingService({
            bookingRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw BookingError with SERVICE_INACTIVE code
          let threwError = false;
          let errorCode = '';
          try {
            await bookingService.createBooking({
              tenantId,
              clientId,
              serviceId,
              startTime,
            });
          } catch (error: any) {
            threwError = true;
            errorCode = error.code;
          }

          expect(threwError).toBe(true);
          expect(errorCode).toBe('BOOKING_SERVICE_INACTIVE');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject booking when service belongs to different tenant', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId (requesting tenant)
        fc.uuid(), // differentTenantId (service owner)
        fc.uuid(), // clientId
        fc.uuid(), // serviceId
        fc.date({ min: new Date(), max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }), // startTime
        async (tenantId, differentTenantId, clientId, serviceId, startTime) => {
          // Skip if tenant IDs are the same
          fc.pre(tenantId !== differentTenantId);

          // Arrange: Service exists but belongs to a different tenant
          const mockPrisma = createMockPrisma({
            tenantActive: true,
            serviceExists: true,
            serviceActive: true,
            serviceTenantId: differentTenantId, // Different tenant owns the service
          });

          const bookingService = new BookingService({
            bookingRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw ValidationError
          let threwError = false;
          let errorName = '';
          try {
            await bookingService.createBooking({
              tenantId,
              clientId,
              serviceId,
              startTime,
            });
          } catch (error: any) {
            threwError = true;
            errorName = error.name;
          }

          expect(threwError).toBe(true);
          expect(errorName).toBe('ValidationError');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow booking when service exists and is active for the tenant', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // serviceId
        fc.date({ min: new Date(), max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }), // startTime
        async (tenantId, clientId, serviceId, startTime) => {
          // Arrange: Service exists, is active, and belongs to the tenant
          const mockPrisma = createMockPrisma({
            tenantActive: true,
            serviceExists: true,
            serviceActive: true,
            serviceTenantId: tenantId, // Same tenant
          });

          const bookingService = new BookingService({
            bookingRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Act: Create booking
          const result = await bookingService.createBooking({
            tenantId,
            clientId,
            serviceId,
            startTime,
          });

          // Assert: Should succeed
          expect(result).toBeDefined();
          expect(result.tenantId).toBe(tenantId);
          expect(result.serviceId).toBe(serviceId);
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: avabooking-architecture, Property 6: Booking Event Emission**
 * **Validates: Requirements 2.6**
 *
 * For any successful booking creation or status update, the Booking_Service
 * SHALL emit exactly one corresponding event.
 */
describe('Booking Event Emission Property', () => {
  // Helper to create a mock booking
  const createMockBooking = (overrides: Partial<Booking>): Booking => ({
    id: 'test-booking-id',
    tenantId: 'test-tenant-id',
    clientId: 'test-client-id',
    staffId: null,
    serviceId: 'test-service-id',
    startTime: new Date(),
    endTime: new Date(Date.now() + 60 * 60 * 1000),
    status: 'pending',
    price: new Decimal(100),
    depositPaid: false,
    depositAmount: new Decimal(0),
    notes: null,
    internalNotes: null,
    source: 'web',
    calendarEventId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  // Factory to create a mock repository
  const createMockRepository = (existingBookings: Booking[] = []): IBookingRepository => ({
    findById: async (id: string) => existingBookings.find((b) => b.id === id) ?? null,
    findByTenant: async (tenantId: string) => existingBookings.filter((b) => b.tenantId === tenantId),
    findByFilter: async (filter: BookingFilter) => {
      return existingBookings.filter((b) => {
        if (b.tenantId !== filter.tenantId) return false;
        if (filter.clientId && b.clientId !== filter.clientId) return false;
        if (filter.staffId && b.staffId !== filter.staffId) return false;
        if (filter.status && b.status !== filter.status) return false;
        return true;
      });
    },
    findByDateRange: async (tenantId: string, start: Date, end: Date) => {
      return existingBookings.filter(
        (b) => b.tenantId === tenantId && b.startTime >= start && b.startTime <= end
      );
    },
    create: async (data: CreateBookingInput & { endTime: Date; price: Decimal }): Promise<Booking> => ({
      id: 'new-booking-id',
      tenantId: data.tenantId,
      clientId: data.clientId,
      staffId: data.staffId ?? null,
      serviceId: data.serviceId,
      startTime: data.startTime,
      endTime: data.endTime,
      status: 'pending',
      price: data.price,
      depositPaid: false,
      depositAmount: new Decimal(0),
      notes: data.notes ?? null,
      internalNotes: null,
      source: 'web',
      calendarEventId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    updateStatus: async (id: string, status: BookingStatus): Promise<Booking> => {
      const booking = existingBookings.find((b) => b.id === id);
      if (!booking) throw new Error('Booking not found');
      return { ...booking, status };
    },
    update: async (id: string, data: UpdateBookingInput): Promise<Booking> => {
      const booking = existingBookings.find((b) => b.id === id);
      if (!booking) throw new Error('Booking not found');
      return { ...booking, ...data };
    },
    delete: async () => {},
  });

  // Create mock PrismaClient for booking creation
  const createMockPrisma = (tenantId: string): PrismaClient => {
    return {
      tenant: {
        findUnique: async () => ({ isActive: true }),
      },
      service: {
        findUnique: async () => ({
          id: 'test-service-id',
          tenantId,
          isActive: true,
          durationMinutes: 60,
          price: new Decimal(100),
        }),
      },
      booking: {
        count: async () => 0, // No overlapping bookings
      },
    } as unknown as PrismaClient;
  };

  // Tracking event emitter for testing
  interface TrackedEvent {
    type: string;
    payload: unknown;
  }

  const createTrackingEventEmitter = () => {
    const emittedEvents: TrackedEvent[] = [];
    return {
      emitter: {
        emit: (event: string, payload: unknown) => {
          emittedEvents.push({ type: event, payload });
        },
        on: () => {},
        off: () => {},
      },
      getEmittedEvents: () => emittedEvents,
      clear: () => {
        emittedEvents.length = 0;
      },
    };
  };

  it('should emit exactly one booking.created event when a booking is successfully created', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // serviceId
        fc.date({ min: new Date(), max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }), // startTime
        async (tenantId, clientId, serviceId, startTime) => {
          // Arrange
          const tracker = createTrackingEventEmitter();
          const mockPrisma = createMockPrisma(tenantId);

          const bookingService = new BookingService({
            bookingRepo: createMockRepository([]),
            prisma: mockPrisma,
            eventEmitter: tracker.emitter,
          });

          // Act
          const booking = await bookingService.createBooking({
            tenantId,
            clientId,
            serviceId,
            startTime,
          });

          // Assert: Exactly one event emitted
          const events = tracker.getEmittedEvents();
          expect(events.length).toBe(1);
          expect(events[0].type).toBe('booking.created');

          // Verify event payload
          const payload = events[0].payload as { bookingId: string; tenantId: string };
          expect(payload.bookingId).toBe(booking.id);
          expect(payload.tenantId).toBe(tenantId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should emit exactly one booking.confirmed event when a booking is confirmed', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // bookingId
        fc.uuid(), // tenantId
        async (bookingId, tenantId) => {
          // Arrange: Create a pending booking
          const pendingBooking = createMockBooking({
            id: bookingId,
            tenantId,
            status: 'pending',
          });

          const tracker = createTrackingEventEmitter();
          const bookingService = new BookingService({
            bookingRepo: createMockRepository([pendingBooking]),
            prisma: createMockPrisma(tenantId),
            eventEmitter: tracker.emitter,
          });

          // Act
          await bookingService.confirmBooking(bookingId, tenantId);

          // Assert: Exactly one event emitted
          const events = tracker.getEmittedEvents();
          expect(events.length).toBe(1);
          expect(events[0].type).toBe('booking.confirmed');

          // Verify event payload
          const payload = events[0].payload as { bookingId: string; tenantId: string };
          expect(payload.bookingId).toBe(bookingId);
          expect(payload.tenantId).toBe(tenantId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should emit exactly one booking.cancelled event when a booking is cancelled', async () => {
    // Test both pending and confirmed bookings can be cancelled
    const cancellableStatusArb = fc.constantFrom<BookingStatus>('pending', 'confirmed');

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // bookingId
        fc.uuid(), // tenantId
        cancellableStatusArb, // initial status
        fc.option(fc.string({ maxLength: 200 }), { nil: undefined }), // optional reason
        async (bookingId, tenantId, initialStatus, reason) => {
          // Arrange: Create a booking that can be cancelled
          const booking = createMockBooking({
            id: bookingId,
            tenantId,
            status: initialStatus,
          });

          const tracker = createTrackingEventEmitter();
          const bookingService = new BookingService({
            bookingRepo: createMockRepository([booking]),
            prisma: createMockPrisma(tenantId),
            eventEmitter: tracker.emitter,
          });

          // Act
          await bookingService.cancelBooking(bookingId, tenantId, reason);

          // Assert: Exactly one event emitted
          const events = tracker.getEmittedEvents();
          expect(events.length).toBe(1);
          expect(events[0].type).toBe('booking.cancelled');

          // Verify event payload
          const payload = events[0].payload as { bookingId: string; tenantId: string; metadata?: { reason?: string } };
          expect(payload.bookingId).toBe(bookingId);
          expect(payload.tenantId).toBe(tenantId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should emit exactly one booking.completed event when a booking is completed', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // bookingId
        fc.uuid(), // tenantId
        async (bookingId, tenantId) => {
          // Arrange: Create a confirmed booking (only confirmed can be completed)
          const confirmedBooking = createMockBooking({
            id: bookingId,
            tenantId,
            status: 'confirmed',
          });

          const tracker = createTrackingEventEmitter();
          const bookingService = new BookingService({
            bookingRepo: createMockRepository([confirmedBooking]),
            prisma: createMockPrisma(tenantId),
            eventEmitter: tracker.emitter,
          });

          // Act
          await bookingService.completeBooking(bookingId, tenantId);

          // Assert: Exactly one event emitted
          const events = tracker.getEmittedEvents();
          expect(events.length).toBe(1);
          expect(events[0].type).toBe('booking.completed');

          // Verify event payload
          const payload = events[0].payload as { bookingId: string; tenantId: string };
          expect(payload.bookingId).toBe(bookingId);
          expect(payload.tenantId).toBe(tenantId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should emit exactly one booking.no_show event when a booking is marked as no-show', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // bookingId
        fc.uuid(), // tenantId
        async (bookingId, tenantId) => {
          // Arrange: Create a confirmed booking (only confirmed can be marked no-show)
          const confirmedBooking = createMockBooking({
            id: bookingId,
            tenantId,
            status: 'confirmed',
          });

          const tracker = createTrackingEventEmitter();
          const bookingService = new BookingService({
            bookingRepo: createMockRepository([confirmedBooking]),
            prisma: createMockPrisma(tenantId),
            eventEmitter: tracker.emitter,
          });

          // Act
          await bookingService.markNoShow(bookingId, tenantId);

          // Assert: Exactly one event emitted
          const events = tracker.getEmittedEvents();
          expect(events.length).toBe(1);
          expect(events[0].type).toBe('booking.no_show');

          // Verify event payload
          const payload = events[0].payload as { bookingId: string; tenantId: string };
          expect(payload.bookingId).toBe(bookingId);
          expect(payload.tenantId).toBe(tenantId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should emit event with correct type for each status transition', async () => {
    // Map of valid transitions and their expected event types
    const transitionEventMap: Array<{
      fromStatus: BookingStatus;
      toStatus: BookingStatus;
      expectedEvent: string;
      method: 'confirmBooking' | 'cancelBooking' | 'completeBooking' | 'markNoShow';
    }> = [
      { fromStatus: 'pending', toStatus: 'confirmed', expectedEvent: 'booking.confirmed', method: 'confirmBooking' },
      { fromStatus: 'pending', toStatus: 'cancelled', expectedEvent: 'booking.cancelled', method: 'cancelBooking' },
      { fromStatus: 'confirmed', toStatus: 'completed', expectedEvent: 'booking.completed', method: 'completeBooking' },
      { fromStatus: 'confirmed', toStatus: 'cancelled', expectedEvent: 'booking.cancelled', method: 'cancelBooking' },
      { fromStatus: 'confirmed', toStatus: 'no_show', expectedEvent: 'booking.no_show', method: 'markNoShow' },
    ];

    // Type-safe helper to invoke transition methods
    const invokeTransition = async (
      service: BookingService,
      method: 'confirmBooking' | 'cancelBooking' | 'completeBooking' | 'markNoShow',
      bookingId: string,
      tenantId: string
    ): Promise<Booking> => {
      switch (method) {
        case 'confirmBooking':
          return service.confirmBooking(bookingId, tenantId);
        case 'cancelBooking':
          return service.cancelBooking(bookingId, tenantId);
        case 'completeBooking':
          return service.completeBooking(bookingId, tenantId);
        case 'markNoShow':
          return service.markNoShow(bookingId, tenantId);
      }
    };

    const transitionArb = fc.constantFrom(...transitionEventMap);

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // bookingId
        fc.uuid(), // tenantId
        transitionArb, // transition config
        async (bookingId, tenantId, transition) => {
          // Arrange: Create a booking with the initial status
          const booking = createMockBooking({
            id: bookingId,
            tenantId,
            status: transition.fromStatus,
          });

          const tracker = createTrackingEventEmitter();
          const bookingService = new BookingService({
            bookingRepo: createMockRepository([booking]),
            prisma: createMockPrisma(tenantId),
            eventEmitter: tracker.emitter,
          });

          // Act: Perform the transition using type-safe helper
          await invokeTransition(bookingService, transition.method, bookingId, tenantId);

          // Assert: Exactly one event with correct type
          const events = tracker.getEmittedEvents();
          expect(events.length).toBe(1);
          expect(events[0].type).toBe(transition.expectedEvent);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not emit events when status transition fails', async () => {
    // Invalid transitions that should fail
    const invalidTransitions: Array<{
      fromStatus: BookingStatus;
      method: 'confirmBooking' | 'cancelBooking' | 'completeBooking' | 'markNoShow';
    }> = [
      { fromStatus: 'cancelled', method: 'confirmBooking' },
      { fromStatus: 'cancelled', method: 'completeBooking' },
      { fromStatus: 'completed', method: 'cancelBooking' },
      { fromStatus: 'no_show', method: 'confirmBooking' },
      { fromStatus: 'pending', method: 'completeBooking' }, // Can't complete pending
      { fromStatus: 'pending', method: 'markNoShow' }, // Can't mark pending as no-show
    ];

    // Type-safe helper to invoke transition methods
    const invokeTransition = async (
      service: BookingService,
      method: 'confirmBooking' | 'cancelBooking' | 'completeBooking' | 'markNoShow',
      bookingId: string,
      tenantId: string
    ): Promise<Booking> => {
      switch (method) {
        case 'confirmBooking':
          return service.confirmBooking(bookingId, tenantId);
        case 'cancelBooking':
          return service.cancelBooking(bookingId, tenantId);
        case 'completeBooking':
          return service.completeBooking(bookingId, tenantId);
        case 'markNoShow':
          return service.markNoShow(bookingId, tenantId);
      }
    };

    const invalidTransitionArb = fc.constantFrom(...invalidTransitions);

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // bookingId
        fc.uuid(), // tenantId
        invalidTransitionArb, // invalid transition config
        async (bookingId, tenantId, transition) => {
          // Arrange: Create a booking with the initial status
          const booking = createMockBooking({
            id: bookingId,
            tenantId,
            status: transition.fromStatus,
          });

          const tracker = createTrackingEventEmitter();
          const bookingService = new BookingService({
            bookingRepo: createMockRepository([booking]),
            prisma: createMockPrisma(tenantId),
            eventEmitter: tracker.emitter,
          });

          // Act: Try to perform invalid transition using type-safe helper
          try {
            await invokeTransition(bookingService, transition.method, bookingId, tenantId);
          } catch {
            // Expected to throw
          }

          // Assert: No events should be emitted for failed transitions
          const events = tracker.getEmittedEvents();
          expect(events.length).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * **Feature: avabooking-architecture, Property 14: Deactivated Tenant Booking Prevention**
 * **Validates: Requirements 5.4**
 *
 * For any booking creation attempt for a deactivated tenant, the Booking_Service
 * SHALL reject the creation while existing bookings remain queryable.
 */
describe('Deactivated Tenant Booking Prevention Property', () => {
  // Helper to create a mock booking
  const createMockBooking = (overrides: Partial<Booking>): Booking => ({
    id: 'test-booking-id',
    tenantId: 'test-tenant-id',
    clientId: 'test-client-id',
    staffId: null,
    serviceId: 'test-service-id',
    startTime: new Date(),
    endTime: new Date(Date.now() + 60 * 60 * 1000),
    status: 'pending',
    price: new Decimal(100),
    depositPaid: false,
    depositAmount: new Decimal(0),
    notes: null,
    internalNotes: null,
    source: 'web',
    calendarEventId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  // Factory to create a mock repository with existing bookings
  const createMockRepository = (existingBookings: Booking[] = []): IBookingRepository => ({
    findById: async (id: string) => existingBookings.find((b) => b.id === id) ?? null,
    findByTenant: async (tenantId: string) => existingBookings.filter((b) => b.tenantId === tenantId),
    findByFilter: async (filter: BookingFilter) => {
      return existingBookings.filter((b) => {
        if (b.tenantId !== filter.tenantId) return false;
        if (filter.clientId && b.clientId !== filter.clientId) return false;
        if (filter.staffId && b.staffId !== filter.staffId) return false;
        if (filter.status && b.status !== filter.status) return false;
        return true;
      });
    },
    findByDateRange: async (tenantId: string, start: Date, end: Date) => {
      return existingBookings.filter(
        (b) => b.tenantId === tenantId && b.startTime >= start && b.startTime <= end
      );
    },
    create: async (data: CreateBookingInput & { endTime: Date; price: Decimal }): Promise<Booking> => ({
      id: 'new-booking-id',
      tenantId: data.tenantId,
      clientId: data.clientId,
      staffId: data.staffId ?? null,
      serviceId: data.serviceId,
      startTime: data.startTime,
      endTime: data.endTime,
      status: 'pending',
      price: data.price,
      depositPaid: false,
      depositAmount: new Decimal(0),
      notes: data.notes ?? null,
      internalNotes: null,
      source: 'web',
      calendarEventId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    updateStatus: async (id: string, status: BookingStatus): Promise<Booking> => {
      const booking = existingBookings.find((b) => b.id === id);
      if (!booking) throw new Error('Booking not found');
      return { ...booking, status };
    },
    update: async (id: string, data: UpdateBookingInput): Promise<Booking> => {
      const booking = existingBookings.find((b) => b.id === id);
      if (!booking) throw new Error('Booking not found');
      return { ...booking, ...data };
    },
    delete: async () => {},
  });

  // Create mock PrismaClient with configurable tenant active state
  const createMockPrisma = (tenantActive: boolean, tenantId: string): PrismaClient => {
    return {
      tenant: {
        findUnique: async () => ({ isActive: tenantActive }),
      },
      service: {
        findUnique: async () => ({
          id: 'test-service-id',
          tenantId,
          isActive: true,
          durationMinutes: 60,
          price: new Decimal(100),
        }),
      },
      booking: {
        count: async () => 0, // No overlapping bookings
      },
    } as unknown as PrismaClient;
  };

  it('should reject booking creation when tenant is deactivated', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // serviceId
        fc.option(fc.uuid(), { nil: undefined }), // optional staffId
        fc.date({ min: new Date(), max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }), // startTime
        fc.option(fc.string({ maxLength: 500 }), { nil: undefined }), // optional notes
        async (tenantId, clientId, serviceId, staffId, startTime, notes) => {
          // Arrange: Tenant is deactivated
          const mockPrisma = createMockPrisma(false, tenantId);

          const bookingService = new BookingService({
            bookingRepo: createMockRepository([]),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw TenantInactiveError
          let threwError = false;
          let errorName = '';
          let errorCode = '';
          try {
            await bookingService.createBooking({
              tenantId,
              clientId,
              serviceId,
              staffId,
              startTime,
              notes,
            });
          } catch (error: any) {
            threwError = true;
            errorName = error.name;
            errorCode = error.code;
          }

          expect(threwError).toBe(true);
          expect(errorName).toBe('TenantInactiveError');
          expect(errorCode).toBe('TENANT_INACTIVE');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow booking creation when tenant is active', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // serviceId
        fc.option(fc.uuid(), { nil: undefined }), // optional staffId
        fc.date({ min: new Date(), max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }), // startTime
        async (tenantId, clientId, serviceId, staffId, startTime) => {
          // Arrange: Tenant is active
          const mockPrisma = createMockPrisma(true, tenantId);

          const bookingService = new BookingService({
            bookingRepo: createMockRepository([]),
            prisma: mockPrisma,
          });

          // Act: Create booking
          const result = await bookingService.createBooking({
            tenantId,
            clientId,
            serviceId,
            staffId,
            startTime,
          });

          // Assert: Should succeed
          expect(result).toBeDefined();
          expect(result.tenantId).toBe(tenantId);
          expect(result.clientId).toBe(clientId);
          expect(result.serviceId).toBe(serviceId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow querying existing bookings even when tenant is deactivated', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.array(fc.uuid(), { minLength: 1, maxLength: 10 }), // booking IDs
        fc.constantFrom<BookingStatus>('pending', 'confirmed', 'cancelled', 'completed', 'no_show'), // status
        async (tenantId, bookingIds, status) => {
          // Arrange: Create existing bookings for a deactivated tenant
          const existingBookings = bookingIds.map((id, index) =>
            createMockBooking({
              id,
              tenantId,
              status,
              startTime: new Date(Date.now() + index * 60 * 60 * 1000),
            })
          );

          // Tenant is deactivated
          const mockPrisma = createMockPrisma(false, tenantId);

          const bookingService = new BookingService({
            bookingRepo: createMockRepository(existingBookings),
            prisma: mockPrisma,
          });

          // Act: Query bookings (should work even with deactivated tenant)
          const result = await bookingService.getBookings({
            tenantId,
            status,
          });

          // Assert: Should return existing bookings
          expect(result).toBeDefined();
          expect(result.length).toBe(existingBookings.length);
          expect(result.every((b) => b.tenantId === tenantId)).toBe(true);
          expect(result.every((b) => b.status === status)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow retrieving individual bookings by ID even when tenant is deactivated', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // bookingId
        fc.uuid(), // clientId
        fc.uuid(), // serviceId
        fc.constantFrom<BookingStatus>('pending', 'confirmed', 'cancelled', 'completed', 'no_show'), // status
        async (tenantId, bookingId, clientId, serviceId, status) => {
          // Arrange: Create an existing booking for a deactivated tenant
          const existingBooking = createMockBooking({
            id: bookingId,
            tenantId,
            clientId,
            serviceId,
            status,
          });

          // Tenant is deactivated
          const mockPrisma = createMockPrisma(false, tenantId);

          const bookingService = new BookingService({
            bookingRepo: createMockRepository([existingBooking]),
            prisma: mockPrisma,
          });

          // Act: Get booking by ID (should work even with deactivated tenant)
          const result = await bookingService.getBookingById(bookingId, tenantId);

          // Assert: Should return the booking
          expect(result).toBeDefined();
          expect(result.id).toBe(bookingId);
          expect(result.tenantId).toBe(tenantId);
          expect(result.status).toBe(status);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject booking creation for deactivated tenant regardless of service validity', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // tenantId
        fc.uuid(), // clientId
        fc.uuid(), // serviceId
        fc.boolean(), // serviceActive (doesn't matter, tenant check comes first)
        fc.date({ min: new Date(), max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }), // startTime
        async (tenantId, clientId, serviceId, serviceActive, startTime) => {
          // Arrange: Tenant is deactivated, service state varies
          const mockPrisma = {
            tenant: {
              findUnique: async () => ({ isActive: false }), // Tenant deactivated
            },
            service: {
              findUnique: async () => ({
                id: serviceId,
                tenantId,
                isActive: serviceActive, // Service may be active or inactive
                durationMinutes: 60,
                price: new Decimal(100),
              }),
            },
            booking: {
              count: async () => 0,
            },
          } as unknown as PrismaClient;

          const bookingService = new BookingService({
            bookingRepo: createMockRepository([]),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw TenantInactiveError regardless of service state
          let threwError = false;
          let errorName = '';
          try {
            await bookingService.createBooking({
              tenantId,
              clientId,
              serviceId,
              startTime,
            });
          } catch (error: any) {
            threwError = true;
            errorName = error.name;
          }

          // Tenant check should happen before service validation
          expect(threwError).toBe(true);
          expect(errorName).toBe('TenantInactiveError');
        }
      ),
      { numRuns: 100 }
    );
  });
});
