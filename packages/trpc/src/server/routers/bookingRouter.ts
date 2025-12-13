/**
 * Booking Router
 *
 * tRPC procedures for booking operations. Business logic is delegated
 * to the BookingService in @avabooking/features.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { BookingRepository, BookingService } from '@avabooking/features/bookings';
import type { PrismaClient } from '@prisma/client';
import { mapToTRPCError } from '../errorMapper';
import { protectedTenantProcedure, router, tenantProcedure } from '../trpc';

const bookingStatusSchema = z.enum([
  'pending',
  'confirmed',
  'cancelled',
  'completed',
  'no_show',
]);

const updateableBookingStatusSchema = z.enum([
  'confirmed',
  'cancelled',
  'completed',
  'no_show',
]);

const createBookingSchema = z.object({
  serviceId: z.string().uuid(),
  clientId: z.string().uuid(),
  startTime: z.coerce.date(),
  staffId: z.string().uuid().optional(),
  notes: z.string().max(500).optional(),
});

const bookingFilterSchema = z.object({
  status: bookingStatusSchema.optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  staffId: z.string().uuid().optional(),
  clientId: z.string().uuid().optional(),
});

const updateStatusSchema = z.object({
  bookingId: z.string().uuid(),
  status: updateableBookingStatusSchema,
  reason: z.string().max(500).optional(),
});

function createBookingService(prisma: PrismaClient) {
  const bookingRepo = new BookingRepository(prisma);
  return new BookingService({ bookingRepo, prisma });
}

export const bookingRouter = router({
  /**
   * Create a new booking
   * Requires tenant context
   */
  create: tenantProcedure.input(createBookingSchema).mutation(async ({ ctx, input }) => {
    try {
      const service = createBookingService(ctx.prisma);
      return await service.createBooking({
        tenantId: ctx.tenant.id,
        clientId: input.clientId,
        serviceId: input.serviceId,
        startTime: input.startTime,
        staffId: input.staffId,
        notes: input.notes,
      });
    } catch (error) {
      throw mapToTRPCError(error);
    }
  }),

  /**
   * List bookings with optional filters
   * Requires tenant context
   */
  list: tenantProcedure.input(bookingFilterSchema.optional()).query(async ({ ctx, input }) => {
    try {
      const service = createBookingService(ctx.prisma);
      return await service.getBookings({
        tenantId: ctx.tenant.id,
        status: input?.status,
        startDate: input?.startDate,
        endDate: input?.endDate,
        staffId: input?.staffId,
        clientId: input?.clientId,
      });
    } catch (error) {
      throw mapToTRPCError(error);
    }
  }),

  /**
   * Get a booking by ID
   * Requires tenant context
   */
  getById: tenantProcedure
    .input(z.object({ bookingId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      try {
        const service = createBookingService(ctx.prisma);
        const booking = await service.getBookingById(input.bookingId);

        if (booking.tenantId !== ctx.tenant.id) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Booking not found' });
        }

        return booking;
      } catch (error) {
        throw mapToTRPCError(error);
      }
    }),

  /**
   * Update booking status
   * Requires tenant context and authentication
   */
  updateStatus: protectedTenantProcedure.input(updateStatusSchema).mutation(async ({ ctx, input }) => {
    try {
      const service = createBookingService(ctx.prisma);
      const existing = await service.getBookingById(input.bookingId);

      if (existing.tenantId !== ctx.tenant.id) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Booking not found' });
      }

      switch (input.status) {
        case 'confirmed':
          return await service.confirmBooking(input.bookingId);
        case 'cancelled':
          return await service.cancelBooking(input.bookingId, input.reason);
        case 'completed':
          return await service.completeBooking(input.bookingId);
        case 'no_show':
          return await service.markNoShow(input.bookingId);
        default: {
          const exhaustiveCheck: never = input.status;
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: `Invalid status transition to ${exhaustiveCheck}`,
          });
        }
      }
    } catch (error) {
      throw mapToTRPCError(error);
    }
  }),
});
