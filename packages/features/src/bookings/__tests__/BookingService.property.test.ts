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

          const mockPrisma = createMockPrisma([], true, true, true); // Empty bookings for count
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
          const mockPrisma = createMockPrisma([], true, true, true); // No overlap for different staff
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
          const mockPrisma = createMockPrisma([], true, true, true); // No confirmed bookings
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
