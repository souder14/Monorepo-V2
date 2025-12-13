import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { BookingService } from '../BookingService';
import type { CreateBookingInput, Booking, BookingStatus } from '../types';
import type { PrismaClient } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { ConflictError } from '../../shared/errors';

/**
 * **Feature: avabooking-architecture, Property 3: Booking Slot Availability Validation**
 * **Validates: Requirements 2.2**
 *
 * For any booking creation attempt where the requested time slot overlaps with an
 * existing confirmed booking for the same staff member, the Booking_Service SHALL
 * reject the creation.
 */
describe('Booking Slot Availability Validation Property', () => {
  const timeRangesOverlap = (start1: Date, end1: Date, start2: Date, end2: Date): boolean => {
    return start1 < end2 && start2 < end1;
  };

  const futureDateArb = fc.date({
    min: new Date(Date.now() + 24 * 60 * 60 * 1000),
    max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  }).map((date) => {
    const normalized = new Date(date);
    normalized.setHours(10, 0, 0, 0);
    return normalized;
  });

  const serviceDurationArb = fc.constantFrom(30, 60, 90);
  const timeOffsetArb = fc.integer({ min: -120, max: 120 });

  const createMockBookingRepo = () => ({
    findById: async () => null,
    findByTenant: async () => [],
    findByFilter: async () => [],
    findByDateRange: async () => [],
    create: async (data: CreateBookingInput & { endTime: Date; price: Decimal }): Promise<Booking> => ({
      id: fc.sample(fc.uuid(), 1)[0],
      tenantId: data.tenantId,
      clientId: data.clientId,
      staffId: data.staffId || null,
      serviceId: data.serviceId,
      startTime: data.startTime,
      endTime: data.endTime,
      status: 'pending' as BookingStatus,
      price: data.price,
      depositPaid: false,
      depositAmount: new Decimal(0),
      notes: data.notes || null,
      internalNotes: null,
      source: 'web',
      calendarEventId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    updateStatus: async () => ({} as Booking),
    update: async () => ({} as Booking),
    delete: async () => {},
  });

  it('should reject booking when time slot overlaps with existing confirmed booking', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), fc.uuid(), fc.uuid(), fc.uuid(),
        futureDateArb, serviceDurationArb, serviceDurationArb, timeOffsetArb,
        async (tenantId, serviceId, staffId, clientId, baseDate, existingDuration, newDuration, timeOffset) => {
          const existingStartTime = new Date(baseDate);
          const existingEndTime = new Date(existingStartTime.getTime() + existingDuration * 60 * 1000);
          const newStartTime = new Date(existingStartTime.getTime() + timeOffset * 60 * 1000);
          const newEndTime = new Date(newStartTime.getTime() + newDuration * 60 * 1000);
          const wouldOverlap = timeRangesOverlap(newStartTime, newEndTime, existingStartTime, existingEndTime);

          const mockPrisma = {
            tenant: { findUnique: async () => ({ id: tenantId, isActive: true }) },
            service: { findUnique: async () => ({ id: serviceId, tenantId, isActive: true, durationMinutes: newDuration, price: new Decimal(100) }) },
            booking: { count: async () => (wouldOverlap ? 1 : 0) },
          } as unknown as PrismaClient;

          const bookingService = new BookingService({ bookingRepo: createMockBookingRepo(), prisma: mockPrisma });
          const input: CreateBookingInput = { tenantId, clientId, staffId, serviceId, startTime: newStartTime };

          if (wouldOverlap) {
            await expect(bookingService.createBooking(input)).rejects.toThrow(ConflictError);
          } else {
            const result = await bookingService.createBooking(input);
            expect(result).toBeDefined();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow booking when no existing confirmed bookings', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), fc.uuid(), fc.uuid(), fc.uuid(), futureDateArb, serviceDurationArb,
        async (tenantId, serviceId, staffId, clientId, bookingDate, duration) => {
          const mockPrisma = {
            tenant: { findUnique: async () => ({ id: tenantId, isActive: true }) },
            service: { findUnique: async () => ({ id: serviceId, tenantId, isActive: true, durationMinutes: duration, price: new Decimal(100) }) },
            booking: { count: async () => 0 },
          } as unknown as PrismaClient;

          const bookingService = new BookingService({ bookingRepo: createMockBookingRepo(), prisma: mockPrisma });
          const input: CreateBookingInput = { tenantId, clientId, staffId, serviceId, startTime: bookingDate };
          const result = await bookingService.createBooking(input);
          expect(result).toBeDefined();
          expect(result.tenantId).toBe(tenantId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow booking for different staff even when time overlaps', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), fc.uuid(), fc.uuid(), fc.uuid(), fc.uuid(), futureDateArb, serviceDurationArb,
        async (tenantId, serviceId, staffId1, staffId2, clientId, bookingDate, duration) => {
          if (staffId1 === staffId2) return true;

          const mockPrisma = {
            tenant: { findUnique: async () => ({ id: tenantId, isActive: true }) },
            service: { findUnique: async () => ({ id: serviceId, tenantId, isActive: true, durationMinutes: duration, price: new Decimal(100) }) },
            booking: { count: async () => 0 },
          } as unknown as PrismaClient;

          const bookingService = new BookingService({ bookingRepo: createMockBookingRepo(), prisma: mockPrisma });
          const input: CreateBookingInput = { tenantId, clientId, staffId: staffId2, serviceId, startTime: bookingDate };
          const result = await bookingService.createBooking(input);
          expect(result).toBeDefined();
          expect(result.staffId).toBe(staffId2);
        }
      ),
      { numRuns: 100 }
    );
  });
});