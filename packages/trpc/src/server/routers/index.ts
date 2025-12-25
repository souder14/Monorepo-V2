/**
 * Server Routers
 */

import { router } from '../trpc';
import { availabilityRouter } from './availabilityRouter';
import { bookingRouter } from './bookingRouter';
import { serviceRouter } from './serviceRouter';
import { onboardingRouter } from './onboardingRouter';

export { bookingRouter } from './bookingRouter';
export { serviceRouter } from './serviceRouter';
export { availabilityRouter } from './availabilityRouter';
export { onboardingRouter } from './onboardingRouter';

/**
 * Root app router
 */
export const appRouter = router({
  booking: bookingRouter,
  service: serviceRouter,
  availability: availabilityRouter,
  onboarding: onboardingRouter,
});

export type AppRouter = typeof appRouter;
