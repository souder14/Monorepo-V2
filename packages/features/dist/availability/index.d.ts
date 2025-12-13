import { PrismaClient } from '@prisma/client';

/**
 * Availability feature types
 *
 * Types and interfaces for availability calculation functionality.
 */
/**
 * Time slot representing an available booking window
 */
interface TimeSlot {
    start: Date;
    end: Date;
    staffId?: string;
}
/**
 * Query parameters for availability calculation
 */
interface AvailabilityQuery {
    tenantId: string;
    serviceId: string;
    date: Date;
    staffId?: string;
}
/**
 * Availability service interface
 */
interface IAvailabilityService {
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
    isSlotAvailable(tenantId: string, staffId: string | null, start: Date, end: Date): Promise<boolean>;
}

/**
 * Availability Service
 *
 * Business logic for calculating available time slots based on:
 * - Staff working hours
 * - Existing bookings
 * - Service duration
 * - Buffer times (if configured)
 */

/**
 * Dependencies for AvailabilityService
 */
interface AvailabilityServiceDeps {
    prisma: PrismaClient;
}
declare class AvailabilityService implements IAvailabilityService {
    private readonly deps;
    constructor(deps: AvailabilityServiceDeps);
    /**
     * Get available time slots for a service on a given date
     */
    getAvailableSlots(query: AvailabilityQuery): Promise<TimeSlot[]>;
    /**
     * Check if a specific time slot is available
     */
    isSlotAvailable(tenantId: string, staffId: string | null, start: Date, end: Date): Promise<boolean>;
}

export { type AvailabilityQuery, AvailabilityService, type IAvailabilityService, type TimeSlot };
