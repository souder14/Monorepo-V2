/**
 * Server Routers
 */

import { router } from '../trpc';
import { availabilityRouter } from './availabilityRouter';
import { bookingRouter } from './bookingRouter';
import { serviceRouter } from './serviceRouter';

export { bookingRouter } from './bookingRouter';
export { serviceRouter } from './serviceRouter';
export { availabilityRouter } from './availabilityRouter';

/**
 * Root app router
 */
export const appRouter = router({
  booking: bookingRouter,
  service: serviceRouter,
  availability: availabilityRouter,
});

export type AppRouter = typeof appRouter;
