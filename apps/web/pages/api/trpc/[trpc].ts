import type { NextApiRequest, NextApiResponse } from 'next';
import { createNextApiHandler } from '@trpc/server/adapters/next';
import { appRouter, createContext, resolveTenant } from '@avabooking/trpc/server';
import { prisma } from '@avabooking/db';
import { TRPCError } from '@trpc/server';

/**
 * tRPC API Handler
 * 
 * This handler processes all tRPC requests at /api/trpc/*
 * It uses the appRouter from @avabooking/trpc and creates
 * context for each request including user and tenant resolution.
 */
export default createNextApiHandler({
  router: appRouter,
  createContext: async ({ req }: { req: NextApiRequest; res: NextApiResponse }) => {
    // Extract tenant identifier from header or query
    const tenantIdentifier = 
      (req.headers['x-tenant-id'] as string) ||
      (req.query.tenant as string) ||
      null;

    let tenant = null;
    if (tenantIdentifier) {
      try {
        tenant = await resolveTenant(prisma, tenantIdentifier);
      } catch (error) {
        console.error('Error resolving tenant:', error);
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Tenant resolution failed. Please ensure a valid tenant identifier is provided.',
        });
      }
    }

    // TODO: Add user resolution from auth session
    const user = null;

    return createContext({
      prisma,
      user,
      tenant,
    });
  },
  onError: ({ path, error }) => {
    if (process.env.NODE_ENV === 'development') {
      console.error(
        `❌ tRPC failed on ${path ?? '<no-path>'}: ${error.message}`
      );
    } else {
      // Production-safe error logging
      console.error(
        JSON.stringify({
          level: 'error',
          message: `tRPC error on ${path ?? '<no-path>'}`,
          path: path,
          errorMessage: error.message,
          errorCode: error.code,
          stack: error.stack, // Include stack for debugging, but ensure sensitive data is not leaked
          // Add other relevant metadata, redacting sensitive details
          // For example: userId: req.session?.user?.id, tenantId: req.tenant?.id (if available)
        })
      );
    }
  },
});
