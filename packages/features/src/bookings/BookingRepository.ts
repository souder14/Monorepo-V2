/**
 * Booking Repository
 * 
 * Data access layer for booking operations.
 * Uses select instead of include for performance and security.
 */

import type { PrismaClient } from '@prisma/client';
import type { Decimal } from '@prisma/client/runtime/library';
import type {
  Booking,
  BookingStatus,
  CreateBookingInput,
  UpdateBookingInput,
  BookingFilter,
  IBookingRepository,
} from './types';

/**
 * Select fields for booking queries - ensures consistent field selection
 * and prevents accidental exposure of sensitive data
 */
const bookingSelect = {
  id: true,
  tenantId: true,
  clientId: true,
  staffId: true,
  serviceId: true,
  startTime: true,
  endTime: true,
  status: true,
  price: true,
  depositPaid: true,
  depositAmount: true,
  notes: true,
  internalNotes: true,
  source: true,
  calendarEventId: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Transform raw Prisma result to Booking type
 */
function transformBooking(raw: {
  id: string;
  tenantId: string;
  clientId: string;
  staffId: string | null;
  serviceId: string;
  startTime: Date;
  endTime: Date;
  status: string;
  price: unknown;
  depositPaid: boolean;
  depositAmount: unknown;
  notes: string | null;
  internalNotes: string | null;
  source: string;
  calendarEventId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): Booking {
  return {
    ...raw,
    status: raw.status as BookingStatus,
    price: raw.price as Decimal,
    depositAmount: raw.depositAmount as Decimal,
  };
}

export class BookingRepository implements IBookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Find a booking by ID
   * @param id - Booking UUID
   * @returns Booking or null if not found
   */
  async findById(id: string): Promise<Booking | null> {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      select: bookingSelect,
    });

    if (!booking) return null;
    return transformBooking(booking);
  }

  /**
   * Find all bookings for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of bookings
   */
  async findByTenant(tenantId: string): Promise<Booking[]> {
    const bookings = await this.prisma.booking.findMany({
      where: { tenantId },
      select: bookingSelect,
      orderBy: { startTime: 'desc' },
    });

    return bookings.map(transformBooking);
  }

  /**
   * Find bookings by filter criteria
   * @param filter - Filter criteria
   * @returns Array of bookings matching the filter
   */
  async findByFilter(filter: BookingFilter): Promise<Booking[]> {
    const where: Record<string, unknown> = {
      tenantId: filter.tenantId,
    };

    if (filter.clientId) {
      where.clientId = filter.clientId;
    }

    if (filter.staffId) {
      where.staffId = filter.staffId;
    }

    if (filter.status) {
      where.status = filter.status;
    }

    if (filter.startDate || filter.endDate) {
      where.startTime = {};
      if (filter.startDate) {
        (where.startTime as Record<string, unknown>).gte = filter.startDate;
      }
      if (filter.endDate) {
        (where.startTime as Record<string, unknown>).lte = filter.endDate;
      }
    }

    const bookings = await this.prisma.booking.findMany({
      where,
      select: bookingSelect,
      orderBy: { startTime: 'desc' },
    });

    return bookings.map(transformBooking);
  }

  /**
   * Find bookings within a date range for a tenant
   * @param tenantId - Tenant UUID
   * @param start - Start date
   * @param end - End date
   * @returns Array of bookings in the date range
   */
  async findByDateRange(tenantId: string, start: Date, end: Date): Promise<Booking[]> {
    const bookings = await this.prisma.booking.findMany({
      where: {
        tenantId,
        startTime: {
          gte: start,
          lte: end,
        },
      },
      select: bookingSelect,
      orderBy: { startTime: 'asc' },
    });

    return bookings.map(transformBooking);
  }

  /**
   * Create a new booking
   * @param data - Booking creation input with calculated endTime and price
   * @returns Created booking
   */
  async create(data: CreateBookingInput & { endTime: Date; price: Decimal }): Promise<Booking> {
    const booking = await this.prisma.booking.create({
      data: {
        tenantId: data.tenantId,
        clientId: data.clientId,
        staffId: data.staffId,
        serviceId: data.serviceId,
        startTime: data.startTime,
        endTime: data.endTime,
        price: data.price,
        notes: data.notes,
        status: 'pending',
        depositPaid: false,
        depositAmount: 0,
        source: 'web',
      },
      select: bookingSelect,
    });

    return transformBooking(booking);
  }

  /**
   * Update booking status
   * @param id - Booking UUID
   * @param status - New status
   * @returns Updated booking
   */
  async updateStatus(id: string, status: BookingStatus): Promise<Booking> {
    const booking = await this.prisma.booking.update({
      where: { id },
      data: { status },
      select: bookingSelect,
    });

    return transformBooking(booking);
  }

  /**
   * Update a booking
   * @param id - Booking UUID
   * @param data - Fields to update
   * @returns Updated booking
   */
  async update(id: string, data: UpdateBookingInput): Promise<Booking> {
    const booking = await this.prisma.booking.update({
      where: { id },
      data,
      select: bookingSelect,
    });

    return transformBooking(booking);
  }

  /**
   * Delete a booking
   * @param id - Booking UUID
   */
  async delete(id: string): Promise<void> {
    await this.prisma.booking.delete({
      where: { id },
    });
  }
}
