import type { NextApiRequest, NextApiResponse } from 'next';
import { createNextApiHandler } from '@trpc/server/adapters/next';
import { appRouter, createContext, resolveTenant } from '@avabooking/trpc/server';
import { prisma } from '@avabooking/db';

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
      tenant = await resolveTenant(prisma, tenantIdentifier);
    }

    // TODO: Add user resolution from auth session
    const user = null;

    return createContext({
      prisma,
      user,
      tenant,
    });
  },
  onError:
    process.env.NODE_ENV === 'development'
      ? ({ path, error }) => {
          console.error(
            `❌ tRPC failed on ${path ?? '<no-path>'}: ${error.message}`
          );
        }
      : undefined,
});
