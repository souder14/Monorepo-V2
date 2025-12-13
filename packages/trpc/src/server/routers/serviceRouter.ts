/**
 * Service Router
 *
 * tRPC procedures for service management. Business logic is delegated
 * to the ServiceService in @avabooking/features.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import type { PrismaClient } from '@prisma/client';
import { ServiceRepository, ServiceService } from '@avabooking/features/services';
import { mapToTRPCError } from '../errorMapper';
import { protectedTenantProcedure, router, tenantProcedure } from '../trpc';

const createServiceSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  durationMinutes: z.number().int().positive(),
  price: z.number().nonnegative(),
  category: z.string().max(50).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  requiresDeposit: z.boolean().optional(),
  depositAmount: z.number().nonnegative().optional(),
});

const updateServiceSchema = z.object({
  serviceId: z.string().uuid(),
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
  durationMinutes: z.number().int().positive().optional(),
  price: z.number().nonnegative().optional(),
  category: z.string().max(50).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  isActive: z.boolean().optional(),
  requiresDeposit: z.boolean().optional(),
  depositAmount: z.number().nonnegative().optional(),
});

const serviceFilterSchema = z.object({
  category: z.string().optional(),
  isActive: z.boolean().optional(),
});

function createServiceService(prisma: PrismaClient) {
  const serviceRepo = new ServiceRepository(prisma);
  return new ServiceService({ serviceRepo, prisma });
}

export const serviceRouter = router({
  /**
   * Create a new service
   * Requires tenant context and authentication
   */
  create: protectedTenantProcedure.input(createServiceSchema).mutation(async ({ ctx, input }) => {
    try {
      const service = createServiceService(ctx.prisma);
      return await service.createService({
        tenantId: ctx.tenant.id,
        name: input.name,
        description: input.description,
        durationMinutes: input.durationMinutes,
        price: input.price,
        category: input.category,
        color: input.color,
        requiresDeposit: input.requiresDeposit,
        depositAmount: input.depositAmount,
      });
    } catch (error) {
      throw mapToTRPCError(error);
    }
  }),

  /**
   * List all services for the tenant
   * Requires tenant context
   */
  list: tenantProcedure.input(serviceFilterSchema.optional()).query(async ({ ctx, input }) => {
    try {
      const service = createServiceService(ctx.prisma);

      if (input?.category) {
        return await service.listServicesByCategory(ctx.tenant.id, input.category);
      }

      if (input?.isActive === true) {
        return await service.listActiveServices(ctx.tenant.id);
      }

      return await service.listServices(ctx.tenant.id);
    } catch (error) {
      throw mapToTRPCError(error);
    }
  }),

  /**
   * Get a service by ID
   * Requires tenant context
   */
  getById: tenantProcedure
    .input(z.object({ serviceId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      try {
        const service = createServiceService(ctx.prisma);
        const found = await service.getServiceById(input.serviceId);

        if (found.tenantId !== ctx.tenant.id) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Service not found' });
        }

        return found;
      } catch (error) {
        throw mapToTRPCError(error);
      }
    }),

  /**
   * Update a service
   * Requires tenant context and authentication
   */
  update: protectedTenantProcedure.input(updateServiceSchema).mutation(async ({ ctx, input }) => {
    try {
      const service = createServiceService(ctx.prisma);
      const existing = await service.getServiceById(input.serviceId);

      if (existing.tenantId !== ctx.tenant.id) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Service not found' });
      }

      const { serviceId, ...updateData } = input;
      return await service.updateService(serviceId, updateData);
    } catch (error) {
      throw mapToTRPCError(error);
    }
  }),
});

