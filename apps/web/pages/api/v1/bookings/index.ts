/**
 * Bookings API Routes
 * 
 * POST /api/v1/bookings - Create a new booking
 * GET /api/v1/bookings - List bookings with filters
 * 
 * Implements Requirements 7.2, 6.2: API authentication and tenant isolation
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@avabooking/db';
import { BookingRepository } from '@avabooking/features/bookings/BookingRepository';
import { BookingService } from '@avabooking/features/bookings/BookingService';
import type { BookingFilter, BookingStatus } from '@avabooking/features/bookings/types';
import {
  handleAPIError,
  sendSuccess,
  validateRequired,
  parseDate,
  requireAPIAuth,
  verifyTenantIsolation,
} from '../_utils';

/**
 * Valid booking status values
 */
const VALID_BOOKING_STATUSES: readonly BookingStatus[] = [
  'pending',
  'confirmed', 
  'cancelled',
  'completed',
  'no_show'
] as const;

/**
 * Type guard to check if a string is a valid BookingStatus
 */
function isValidBookingStatus(status: string): status is BookingStatus {
  return VALID_BOOKING_STATUSES.includes(status as BookingStatus);
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<void> {
  try {
    if (req.method === 'POST') {
      await handleCreate(req, res);
    } else if (req.method === 'GET') {
      await handleList(req, res);
    } else {
      res.status(405).json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } });
    }
  } catch (error) {
    handleAPIError(error, res);
  }
}

/**
 * POST /api/v1/bookings
 * Create a new booking
 * Requires authentication (Requirement 7.2)
 */
async function handleCreate(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  // Require authentication (Requirement 7.2)
  const session = await requireAPIAuth(req);

  const body = req.body as Record<string, unknown>;

  // Validate required fields
  validateRequired(body, ['tenantId', 'clientId', 'serviceId', 'startTime']);

  const requestedTenantId = body.tenantId as string;

  // Verify tenant isolation (Requirement 6.2)
  verifyTenantIsolation(session, requestedTenantId);

  // Parse input
  const input = {
    tenantId: requestedTenantId,
    clientId: body.clientId as string,
    serviceId: body.serviceId as string,
    startTime: parseDate(body.startTime),
    staffId: body.staffId as string | undefined,
    notes: body.notes as string | undefined,
  };

  // Create service instances
  const bookingRepo = new BookingRepository(prisma);
  const bookingService = new BookingService({
    bookingRepo,
    prisma,
  });

  // Create booking
  const booking = await bookingService.createBooking(input);

  sendSuccess(res, booking, 201);
}

/**
 * GET /api/v1/bookings
 * List bookings with optional filters
 * Requires authentication (Requirement 7.2)
 */
async function handleList(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  // Require authentication (Requirement 7.2)
  const session = await requireAPIAuth(req);

  // Use authenticated user's tenant ID for isolation (Requirement 6.2)
  const tenantId = session.tenantId;

  // Build filter
  const filter: BookingFilter = {
    tenantId,
  };

  if (req.query.clientId && typeof req.query.clientId === 'string') {
    filter.clientId = req.query.clientId;
  }

  if (req.query.staffId && typeof req.query.staffId === 'string') {
    filter.staffId = req.query.staffId;
  }

  if (req.query.status && typeof req.query.status === 'string') {
    if (isValidBookingStatus(req.query.status)) {
      filter.status = req.query.status;
    } else {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: `Invalid status value. Must be one of: ${VALID_BOOKING_STATUSES.join(', ')}`,
        },
      });
      return;
    }
  }

  if (req.query.startDate && typeof req.query.startDate === 'string') {
    filter.startDate = parseDate(req.query.startDate);
  }

  if (req.query.endDate && typeof req.query.endDate === 'string') {
    filter.endDate = parseDate(req.query.endDate);
  }

  // Create service instances
  const bookingRepo = new BookingRepository(prisma);
  const bookingService = new BookingService({
    bookingRepo,
    prisma,
  });

  // Get bookings
  const bookings = await bookingService.getBookings(filter);

  sendSuccess(res, bookings);
}
