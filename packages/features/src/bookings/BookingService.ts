/**
 * Booking Service
 * 
 * Business logic for booking operations including validation,
 * creation, status transitions, and event emission.
 */

import type { PrismaClient } from '@prisma/client';
import { NotFoundError, ValidationError, ConflictError, BookingError, TenantInactiveError, ForbiddenError } from '../shared/errors';
import type { IEventEmitter } from '../shared/types';
import type { IAvailabilityService } from '../availability/types';
import type {
  IBookingRepository,
  Booking,
  CreateBookingInput,
  BookingFilter,
  BookingServiceDeps,
  BookingStatus,
  BookingEventType,
  BookingEvent,
  VALID_STATUS_TRANSITIONS,
} from './types';
import { VALID_STATUS_TRANSITIONS as STATUS_TRANSITIONS } from './types';

/**
 * Simple event emitter implementation if none provided
 */
class SimpleEventEmitter implements IEventEmitter {
  private handlers: Map<string, Array<(payload: unknown) => void>> = new Map();

  emit(event: string, payload: unknown): void {
    const eventHandlers = this.handlers.get(event);
    if (eventHandlers) {
      eventHandlers.forEach(handler => handler(payload));
    }
  }

  on(event: string, handler: (payload: unknown) => void): void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event)!.push(handler);
  }

  off(event: string, handler: (payload: unknown) => void): void {
    const eventHandlers = this.handlers.get(event);
    if (eventHandlers) {
      const index = eventHandlers.indexOf(handler);
      if (index > -1) {
        eventHandlers.splice(index, 1);
      }
    }
  }
}

export class BookingService {
  private readonly bookingRepo: IBookingRepository;
  private readonly prisma: PrismaClient;
  private readonly eventEmitter: IEventEmitter;

  constructor(deps: BookingServiceDeps) {
    this.bookingRepo = deps.bookingRepo;
    this.prisma = deps.prisma;
    this.eventEmitter = deps.eventEmitter ?? new SimpleEventEmitter();
  }

  /**
   * Emit a booking event
   */
  private emitEvent(type: BookingEventType, bookingId: string, tenantId: string, metadata?: Record<string, unknown>): void {
    const event: BookingEvent = {
      type,
      bookingId,
      tenantId,
      timestamp: new Date(),
      metadata,
    };
    this.eventEmitter.emit(type, event);
  }

  /**
   * Validate that a status transition is allowed
   */
  private validateStatusTransition(currentStatus: BookingStatus, newStatus: BookingStatus): void {
    const validTransitions = STATUS_TRANSITIONS[currentStatus];
    if (!validTransitions.includes(newStatus)) {
      throw new BookingError(
        `Invalid status transition from ${currentStatus} to ${newStatus}`,
        'INVALID_STATUS_TRANSITION'
      );
    }
  }

  /**
   * Check if a tenant is active
   */
  private async validateTenantActive(tenantId: string): Promise<void> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { isActive: true },
    });

    if (!tenant) {
      throw new NotFoundError('Tenant', tenantId);
    }

    if (!tenant.isActive) {
      throw new TenantInactiveError(tenantId);
    }
  }

  /**
   * Validate that a service exists and is active
   */
  private async validateService(serviceId: string, tenantId: string): Promise<{ durationMinutes: number; price: any }> {
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
      select: {
        id: true,
        tenantId: true,
        isActive: true,
        durationMinutes: true,
        price: true,
      },
    });

    if (!service) {
      throw new NotFoundError('Service', serviceId);
    }

    if (service.tenantId !== tenantId) {
      throw new ValidationError('Service does not belong to the specified tenant', 'serviceId');
    }

    if (!service.isActive) {
      throw new BookingError('Cannot book an inactive service', 'SERVICE_INACTIVE');
    }

    return {
      durationMinutes: service.durationMinutes,
      price: service.price,
    };
  }

  /**
   * Validate that a time slot is available
   */
  private async validateSlotAvailability(
    tenantId: string,
    staffId: string | undefined,
    startTime: Date,
    endTime: Date
  ): Promise<void> {
    // Check for overlapping bookings
    const overlappingBookings = await this.prisma.booking.count({
      where: {
        tenantId,
        staffId: staffId ?? null,
        status: 'confirmed',
        OR: [
          // New booking starts during existing booking
          {
            AND: [
              { startTime: { lte: startTime } },
              { endTime: { gt: startTime } },
            ],
          },
          // New booking ends during existing booking
          {
            AND: [
              { startTime: { lt: endTime } },
              { endTime: { gte: endTime } },
            ],
          },
          // New booking completely contains existing booking
          {
            AND: [
              { startTime: { gte: startTime } },
              { endTime: { lte: endTime } },
            ],
          },
        ],
      },
    });

    if (overlappingBookings > 0) {
      throw new ConflictError('The requested time slot is not available');
    }
  }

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
  async createBooking(input: CreateBookingInput): Promise<Booking> {
    // Validate tenant is active
    await this.validateTenantActive(input.tenantId);

    // Validate service exists and is active
    const service = await this.validateService(input.serviceId, input.tenantId);

    // Calculate end time based on service duration
    const endTime = new Date(input.startTime.getTime() + service.durationMinutes * 60 * 1000);

    // Validate slot availability
    await this.validateSlotAvailability(input.tenantId, input.staffId, input.startTime, endTime);

    // Create the booking
    const booking = await this.bookingRepo.create({
      ...input,
      endTime,
      price: service.price,
    });

    // Emit booking created event
    this.emitEvent('booking.created', booking.id, booking.tenantId, {
      serviceId: booking.serviceId,
      startTime: booking.startTime,
    });

    return booking;
  }

  /**
   * Confirm a booking
   * 
   * Transitions booking from pending to confirmed.
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist
   * @throws ForbiddenError if booking doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async confirmBooking(bookingId: string, tenantId: string): Promise<Booking> {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError('Booking', bookingId);
    }

    this.validateStatusTransition(booking.status, 'confirmed');

    const updated = await this.bookingRepo.updateStatus(bookingId, 'confirmed', tenantId);

    // Emit booking confirmed event
    this.emitEvent('booking.confirmed', updated.id, updated.tenantId);

    return updated;
  }

  /**
   * Cancel a booking
   * 
   * Transitions booking to cancelled status.
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @param reason - Optional cancellation reason
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist
   * @throws ForbiddenError if booking doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async cancelBooking(bookingId: string, tenantId: string, reason?: string): Promise<Booking> {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError('Booking', bookingId);
    }

    this.validateStatusTransition(booking.status, 'cancelled');

    const updated = await this.bookingRepo.updateStatus(bookingId, 'cancelled', tenantId);

    // Emit booking cancelled event
    this.emitEvent('booking.cancelled', updated.id, updated.tenantId, {
      reason,
      cancelledAt: new Date(),
    });

    return updated;
  }

  /**
   * Complete a booking
   * 
   * Transitions booking to completed status.
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist
   * @throws ForbiddenError if booking doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async completeBooking(bookingId: string, tenantId: string): Promise<Booking> {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError('Booking', bookingId);
    }

    this.validateStatusTransition(booking.status, 'completed');

    const updated = await this.bookingRepo.updateStatus(bookingId, 'completed', tenantId);

    // Emit booking completed event
    this.emitEvent('booking.completed', updated.id, updated.tenantId);

    return updated;
  }

  /**
   * Mark a booking as no-show
   * 
   * Transitions booking to no_show status.
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist
   * @throws ForbiddenError if booking doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async markNoShow(bookingId: string, tenantId: string): Promise<Booking> {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError('Booking', bookingId);
    }

    this.validateStatusTransition(booking.status, 'no_show');

    const updated = await this.bookingRepo.updateStatus(bookingId, 'no_show', tenantId);

    // Emit booking no-show event
    this.emitEvent('booking.no_show', updated.id, updated.tenantId);

    return updated;
  }

  /**
   * Get bookings by filter
   * 
   * @param filter - Filter criteria
   * @returns Array of bookings matching the filter
   */
  async getBookings(filter: BookingFilter): Promise<Booking[]> {
    return this.bookingRepo.findByFilter(filter);
  }

  /**
   * Get a booking by ID
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Booking
   * @throws NotFoundError if booking doesn't exist
   */
  async getBookingById(bookingId: string, tenantId: string): Promise<Booking> {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError('Booking', bookingId);
    }
    return booking;
  }

  /**
   * Check if a status transition is valid (utility method for testing)
   * 
   * @param currentStatus - Current booking status
   * @param newStatus - Desired new status
   * @returns True if transition is valid
   */
  canTransition(currentStatus: BookingStatus, newStatus: BookingStatus): boolean {
    const validTransitions = STATUS_TRANSITIONS[currentStatus];
    return validTransitions.includes(newStatus);
  }
}
