/**
 * Booking types and interfaces
 * 
 * Defines the domain types for booking operations including
 * booking entities, status enums, and repository interfaces.
 */

import type { Decimal } from '@prisma/client/runtime/library';
import type { IEventEmitter } from '../shared/types';

/**
 * Booking status enum
 */
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show';

/**
 * Valid status transitions map
 * Defines which status transitions are allowed
 */
export const VALID_STATUS_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled', 'no_show'],
  cancelled: [],
  completed: [],
  no_show: [],
};

/**
 * Booking entity
 */
export interface Booking {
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
export interface CreateBookingInput {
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
export interface UpdateBookingInput {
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
export interface BookingFilter {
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
export interface IBookingRepository {
  findById(id: string): Promise<Booking | null>;
  findByTenant(tenantId: string): Promise<Booking[]>;
  findByFilter(filter: BookingFilter): Promise<Booking[]>;
  findByDateRange(tenantId: string, start: Date, end: Date): Promise<Booking[]>;
  create(data: CreateBookingInput & { endTime: Date; price: Decimal }): Promise<Booking>;
  updateStatus(id: string, status: BookingStatus): Promise<Booking>;
  update(id: string, data: UpdateBookingInput): Promise<Booking>;
  delete(id: string): Promise<void>;
}

/**
 * Booking service dependencies
 */
export interface IBookingService {
  createBooking(input: CreateBookingInput): Promise<Booking>;
  confirmBooking(bookingId: string): Promise<Booking>;
  cancelBooking(bookingId: string, reason?: string): Promise<Booking>;
  completeBooking(bookingId: string): Promise<Booking>;
  markNoShow(bookingId: string): Promise<Booking>;
  getBookings(filter: BookingFilter): Promise<Booking[]>;
  getBookingById(bookingId: string): Promise<Booking>;
}

/**
 * Booking service dependencies
 */
export interface BookingServiceDeps {
  bookingRepo: IBookingRepository;
  prisma: any; // PrismaClient type
  eventEmitter?: IEventEmitter;
}

/**
 * Booking event types
 */
export type BookingEventType = 
  | 'booking.created'
  | 'booking.confirmed'
  | 'booking.cancelled'
  | 'booking.completed'
  | 'booking.no_show';

/**
 * Booking event payload
 */
export interface BookingEvent {
  type: BookingEventType;
  bookingId: string;
  tenantId: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}
