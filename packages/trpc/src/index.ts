/**
 * @avabooking/trpc
 *
 * Type-safe tRPC package for AVABooking application.
 *
 * Server-side usage:
 * ```ts
 * import { appRouter, createContext } from '@avabooking/trpc/server';
 * ```
 *
 * Client-side usage:
 * ```ts
 * import { trpc, createTRPCClient } from '@avabooking/trpc/react';
 * ```
 */

// Re-export server types for convenience
export type { AppRouter } from './server/routers';
export type { TRPCContext, ContextUser, ContextTenant } from './server/context';

