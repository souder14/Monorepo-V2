/**
 * tRPC Server Setup
 *
 * Defines the base tRPC router and procedure builders with
 * authentication and tenant context.
 */

import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import type { TRPCContext } from './context';

/**
 * Initialize tRPC with context and superjson transformer
 * for proper Date/BigInt serialization.
 */
const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        code: error.code,
      },
    };
  },
});

/**
 * Export reusable router and procedure helpers
 */
export const router = t.router;
export const middleware = t.middleware;
export const mergeRouters = t.mergeRouters;

/**
 * Public procedure - no authentication required
 */
export const publicProcedure = t.procedure;

/**
 * Middleware to enforce tenant context
 */
const enforceTenant = middleware(async ({ ctx, next }) => {
  if (!ctx.tenant) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Tenant context is required',
    });
  }

  return next({
    ctx: {
      ...ctx,
      tenant: ctx.tenant,
    },
  });
});

/**
 * Middleware to enforce authentication
 */
const enforceAuth = middleware(async ({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'Authentication required',
    });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

/**
 * Middleware to enforce both tenant context and authentication
 */
const enforceTenantAndAuth = middleware(async ({ ctx, next }) => {
  if (!ctx.tenant) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Tenant context is required',
    });
  }

  if (!ctx.user) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'Authentication required',
    });
  }

  return next({
    ctx: {
      ...ctx,
      tenant: ctx.tenant,
      user: ctx.user,
    },
  });
});

/**
 * Tenant procedure - requires tenant context
 */
export const tenantProcedure = t.procedure.use(enforceTenant);

/**
 * Protected procedure - requires authentication
 */
export const protectedProcedure = t.procedure.use(enforceAuth);

/**
 * Protected tenant procedure - requires both auth and tenant
 */
export const protectedTenantProcedure = t.procedure.use(enforceTenantAndAuth);
