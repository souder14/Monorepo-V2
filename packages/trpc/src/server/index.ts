/**
 * tRPC Server Exports
 *
 * Main entry point for server-side tRPC functionality.
 */

// Router and procedure exports
export {
  router,
  middleware,
  mergeRouters,
  publicProcedure,
  tenantProcedure,
  protectedProcedure,
  protectedTenantProcedure,
} from './trpc';

// Context exports
export { createContext, resolveTenant, resolveUser } from './context';
export type {
  TRPCContext,
  CreateContextOptions,
  ContextUser,
  ContextTenant,
} from './context';

// Error mapper exports
export {
  mapToTRPCError,
  withErrorMapping,
  isErrorWithCode,
  isValidationError,
  isNotFoundError,
  isConflictError,
  isBookingError,
  isTenantInactiveError,
} from './errorMapper';

// Router exports
export { appRouter } from './routers';
export type { AppRouter } from './routers';
export { bookingRouter } from './routers/bookingRouter';
export { serviceRouter } from './routers/serviceRouter';
export { availabilityRouter } from './routers/availabilityRouter';

