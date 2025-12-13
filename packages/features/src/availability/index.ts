/**
 * Availability feature package
 * 
 * Exports availability service and types for calculating available booking slots.
 */

export { AvailabilityService } from './AvailabilityService';
export type {
  IAvailabilityService,
  AvailabilityQuery,
  TimeSlot,
} from './types';
