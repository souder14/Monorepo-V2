/**
 * Availability feature types
 * 
 * Types and interfaces for availability calculation functionality.
 */

/**
 * Time slot representing an available booking window
 */
export interface TimeSlot {
  start: Date;
  end: Date;
  staffId?: string;
}

/**
 * Query parameters for availability calculation
 */
export interface AvailabilityQuery {
  tenantId: string;
  serviceId: string;
  date: Date;
  staffId?: string;
}

/**
 * Availability service interface
 */
export interface IAvailabilityService {
  /**
   * Get all available time slots for a service on a given date
   * @param query - Availability query parameters
   * @returns Array of available time slots
   */
  getAvailableSlots(query: AvailabilityQuery): Promise<TimeSlot[]>;

  /**
   * Check if a specific time slot is available
   * @param tenantId - Tenant UUID
   * @param staffId - Staff UUID (null for any staff)
   * @param start - Slot start time
   * @param end - Slot end time
   * @returns True if slot is available
   */
  isSlotAvailable(
    tenantId: string,
    staffId: string | null,
    start: Date,
    end: Date
  ): Promise<boolean>;
}
