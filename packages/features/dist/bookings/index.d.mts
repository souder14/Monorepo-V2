import { Decimal } from '@prisma/client/runtime/library';
import { IEventEmitter } from '../shared/types.mjs';
import { PrismaClient } from '@prisma/client';

/**
 * Booking types and interfaces
 *
 * Defines the domain types for booking operations including
 * booking entities, status enums, and repository interfaces.
 */

/**
 * Booking status enum
 */
type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show';
/**
 * Valid status transitions map
 * Defines which status transitions are allowed
 */
declare const VALID_STATUS_TRANSITIONS: Record<BookingStatus, BookingStatus[]>;
/**
 * Booking entity
 */
interface Booking {
    id: string;
    tenantId: string;
    clientId: string;
    staffId: string | null;
    serviceId: string;
    startTime: Date;
    endTime: Date;
    status: BookingStatus;
    price: Decimal;
    depositPaid: boolean;
    depositAmount: Decimal;
    notes: string | null;
    internalNotes: string | null;
    source: string;
    calendarEventId: string | null;
    createdAt: Date;
    updatedAt: Date;
}
/**
 * Input for creating a booking
 */
interface CreateBookingInput {
    tenantId: string;
    clientId: string;
    staffId?: string;
    serviceId: string;
    startTime: Date;
    notes?: string;
}
/**
 * Input for updating a booking
 */
interface UpdateBookingInput {
    staffId?: string | null;
    startTime?: Date;
    endTime?: Date;
    notes?: string | null;
    internalNotes?: string | null;
    depositPaid?: boolean;
}
/**
 * Filter for querying bookings
 */
interface BookingFilter {
    tenantId: string;
    clientId?: string;
    staffId?: string;
    status?: BookingStatus;
    startDate?: Date;
    endDate?: Date;
}
/**
 * Booking repository interface
 */
interface IBookingRepository {
    findById(id: string, tenantId: string): Promise<Booking | null>;
    findByTenant(tenantId: string): Promise<Booking[]>;
    findByFilter(filter: BookingFilter): Promise<Booking[]>;
    findByDateRange(tenantId: string, start: Date, end: Date): Promise<Booking[]>;
    create(data: CreateBookingInput & {
        endTime: Date;
        price: Decimal;
    }): Promise<Booking>;
    updateStatus(id: string, status: BookingStatus, tenantId: string): Promise<Booking>;
    update(id: string, data: UpdateBookingInput, tenantId: string): Promise<Booking>;
    delete(id: string, tenantId: string): Promise<void>;
}
/**
 * Booking service dependencies
 */
interface IBookingService {
    createBooking(input: CreateBookingInput): Promise<Booking>;
    confirmBooking(bookingId: string, tenantId: string): Promise<Booking>;
    cancelBooking(bookingId: string, tenantId: string, reason?: string): Promise<Booking>;
    completeBooking(bookingId: string, tenantId: string): Promise<Booking>;
    markNoShow(bookingId: string, tenantId: string): Promise<Booking>;
    getBookings(filter: BookingFilter): Promise<Booking[]>;
    getBookingById(bookingId: string, tenantId: string): Promise<Booking>;
}
/**
 * Booking service dependencies
 */
interface BookingServiceDeps {
    bookingRepo: IBookingRepository;
    prisma: any;
    eventEmitter?: IEventEmitter;
}
/**
 * Booking event types
 */
type BookingEventType = 'booking.created' | 'booking.confirmed' | 'booking.cancelled' | 'booking.completed' | 'booking.no_show';
/**
 * Booking event payload
 */
interface BookingEvent {
    type: BookingEventType;
    bookingId: string;
    tenantId: string;
    timestamp: Date;
    metadata?: Record<string, unknown>;
}

/**
 * Booking Repository
 *
 * Data access layer for booking operations.
 * Uses select instead of include for performance and security.
 */

declare class BookingRepository implements IBookingRepository {
    private readonly prisma;
    constructor(prisma: PrismaClient);
    /**
     * Find a booking by ID with tenant isolation
     * Uses findUnique with composite key for optimal performance
     * @param id - Booking UUID
     * @param tenantId - Tenant UUID for tenant isolation
     * @returns Booking or null if not found
     */
    findById(id: string, tenantId: string): Promise<Booking | null>;
    /**
     * Verify booking exists and belongs to tenant
     * Uses findUnique with composite key for optimal performance
     * @param id - Booking UUID
     * @param tenantId - Tenant UUID
     * @throws Error if booking not found or doesn't belong to tenant
     */
    private verifyBookingAccess;
    /**
     * Find all bookings for a tenant
     * @param tenantId - Tenant UUID
     * @returns Array of bookings
     */
    findByTenant(tenantId: string): Promise<Booking[]>;
    /**
     * Find bookings by filter criteria
     * @param filter - Filter criteria
     * @returns Array of bookings matching the filter
     */
    findByFilter(filter: BookingFilter): Promise<Booking[]>;
    /**
     * Find bookings within a date range for a tenant
     * @param tenantId - Tenant UUID
     * @param start - Start date
     * @param end - End date
     * @returns Array of bookings in the date range
     */
    findByDateRange(tenantId: string, start: Date, end: Date): Promise<Booking[]>;
    /**
     * Create a new booking
     * @param data - Booking creation input with calculated endTime and price
     * @returns Created booking
     */
    create(data: CreateBookingInput & {
        endTime: Date;
        price: Decimal;
    }): Promise<Booking>;
    /**
     * Update booking status with tenant isolation
     * @param id - Booking UUID
     * @param status - New status
     * @param tenantId - Tenant UUID for tenant isolation
     * @returns Updated booking
     * @throws Error if booking not found or doesn't belong to tenant
     */
    updateStatus(id: string, status: BookingStatus, tenantId: string): Promise<Booking>;
    /**
     * Update a booking with tenant isolation
     * @param id - Booking UUID
     * @param data - Fields to update
     * @param tenantId - Tenant UUID for tenant isolation
     * @returns Updated booking
     * @throws Error if booking not found or doesn't belong to tenant
     */
    update(id: string, data: UpdateBookingInput, tenantId: string): Promise<Booking>;
    /**
     * Delete a booking with tenant isolation
     * @param id - Booking UUID
     * @param tenantId - Tenant UUID for tenant isolation
     * @throws Error if booking not found or doesn't belong to tenant
     */
    delete(id: string, tenantId: string): Promise<void>;
}

/**
 * Booking Service
 *
 * Business logic for booking operations including validation,
 * creation, status transitions, and event emission.
 */

declare class BookingService {
    private readonly bookingRepo;
    private readonly prisma;
    private readonly eventEmitter;
    constructor(deps: BookingServiceDeps);
    /**
     * Emit a booking event
     */
    private emitEvent;
    /**
     * Validate that a status transition is allowed
     */
    private validateStatusTransition;
    /**
     * Check if a tenant is active
     */
    private validateTenantActive;
    /**
     * Validate that a service exists and is active
     */
    private validateService;
    /**
     * Validate that a time slot is available
     */
    private validateSlotAvailability;
    /**
     * Create a new booking with validation
     *
     * Validates:
     * - Tenant is active
     * - Service exists and is active
     * - Time slot is available
     *
     * @param input - Booking creation input
     * @returns Created booking
     * @throws TenantInactiveError if tenant is deactivated
     * @throws NotFoundError if service doesn't exist
     * @throws ValidationError if service doesn't belong to tenant
     * @throws BookingError if service is inactive
     * @throws ConflictError if time slot is not available
     */
    createBooking(input: CreateBookingInput): Promise<Booking>;
    /**
     * Confirm a booking
     *
     * Transitions booking from pending to confirmed.
     *
     * @param bookingId - Booking UUID
     * @param tenantId - Tenant UUID for tenant isolation
     * @returns Updated booking
     * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
     * @throws BookingError if status transition is invalid
     */
    confirmBooking(bookingId: string, tenantId: string): Promise<Booking>;
    /**
     * Cancel a booking
     *
     * Transitions booking to cancelled status.
     *
     * @param bookingId - Booking UUID
     * @param tenantId - Tenant UUID for tenant isolation
     * @param reason - Optional cancellation reason
     * @returns Updated booking
     * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
     * @throws BookingError if status transition is invalid
     */
    cancelBooking(bookingId: string, tenantId: string, reason?: string): Promise<Booking>;
    /**
     * Complete a booking
     *
     * Transitions booking to completed status.
     *
     * @param bookingId - Booking UUID
     * @param tenantId - Tenant UUID for tenant isolation
     * @returns Updated booking
     * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
     * @throws BookingError if status transition is invalid
     */
    completeBooking(bookingId: string, tenantId: string): Promise<Booking>;
    /**
     * Mark a booking as no-show
     *
     * Transitions booking to no_show status.
     *
     * @param bookingId - Booking UUID
     * @param tenantId - Tenant UUID for tenant isolation
     * @returns Updated booking
     * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
     * @throws BookingError if status transition is invalid
     */
    markNoShow(bookingId: string, tenantId: string): Promise<Booking>;
    /**
     * Get bookings by filter
     *
     * @param filter - Filter criteria
     * @returns Array of bookings matching the filter
     */
    getBookings(filter: BookingFilter): Promise<Booking[]>;
    /**
     * Get a booking by ID
     *
     * @param bookingId - Booking UUID
     * @param tenantId - Tenant UUID for tenant isolation
     * @returns Booking
     * @throws NotFoundError if booking doesn't exist
     */
    getBookingById(bookingId: string, tenantId: string): Promise<Booking>;
    /**
     * Check if a status transition is valid (utility method for testing)
     *
     * @param currentStatus - Current booking status
     * @param newStatus - Desired new status
     * @returns True if transition is valid
     */
    canTransition(currentStatus: BookingStatus, newStatus: BookingStatus): boolean;
}

export { type Booking, type BookingEvent, type BookingEventType, type BookingFilter, BookingRepository, BookingService, type BookingServiceDeps, type BookingStatus, type CreateBookingInput, type IBookingRepository, type IBookingService, type UpdateBookingInput, VALID_STATUS_TRANSITIONS };
