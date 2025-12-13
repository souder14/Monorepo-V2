/**
 * Availability Router
 *
 * tRPC procedures for availability calculations. Business logic is delegated
 * to the AvailabilityService in @avabooking/features.
 */

import { z } from 'zod';
import type { PrismaClient } from '@prisma/client';
import { AvailabilityService } from '@avabooking/features/availability';
import { mapToTRPCError } from '../errorMapper';
import { router, tenantProcedure } from '../trpc';

const getAvailableSlotsSchema = z.object({
  serviceId: z.string().uuid(),
  date: z.coerce.date(),
  staffId: z.string().uuid().optional(),
});

function createAvailabilityService(prisma: PrismaClient) {
  return new AvailabilityService({ prisma });
}

export const availabilityRouter = router({
  /**
   * Get available time slots for a service on a given date
   * Requires tenant context
   */
  getSlots: tenantProcedure.input(getAvailableSlotsSchema).query(async ({ ctx, input }) => {
    try {
      const service = createAvailabilityService(ctx.prisma);
      return await service.getAvailableSlots({
        tenantId: ctx.tenant.id,
        serviceId: input.serviceId,
        date: input.date,
        staffId: input.staffId,
      });
    } catch (error) {
      throw mapToTRPCError(error);
    }
  }),
});

