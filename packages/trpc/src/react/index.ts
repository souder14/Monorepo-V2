/**
 * tRPC React Hooks
 *
 * React Query hooks for type-safe API calls from the frontend.
 */

import { httpBatchLink } from '@trpc/client';
import { createTRPCReact } from '@trpc/react-query';
import superjson from 'superjson';
import type { AppRouter } from '../server/routers';

/**
 * Create tRPC React hooks with type inference from AppRouter
 * 
 * Note: We let TypeScript infer the type from createTRPCReact rather than
 * explicitly typing it to avoid type collisions with built-in methods.
 */
export const trpc = createTRPCReact<AppRouter>();

/**
 * Create tRPC client configuration
 *
 * @param url - API endpoint URL (e.g., '/api/trpc')
 * @param headers - Optional headers function for auth tokens
 * @returns tRPC client configuration
 */
export function createTRPCClient(
  url: string,
  headers?: () => Record<string, string> | Promise<Record<string, string>>
) {
  return trpc.createClient({
    transformer: superjson,
    links: [
      httpBatchLink({
        url,
        headers: headers ?? (() => ({})),
      }),
    ],
  });
}

/**
 * Re-export types for convenience
 */
export type { AppRouter } from '../server/routers';
