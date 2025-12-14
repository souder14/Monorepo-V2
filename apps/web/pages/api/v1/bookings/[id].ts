/**
 * Booking by ID API Route
 * 
 * GET /api/v1/bookings/[id] - Get booking by ID
 * 
 * Implements Requirements 7.2, 6.2: API authentication and tenant isolation
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@avabooking/db';
import { BookingRepository } from '@avabooking/features/bookings/BookingRepository';
import { BookingService } from '@avabooking/features/bookings/BookingService';
import { handleAPIError, sendSuccess, requireAPIAuth, verifyTenantIsolation } from '../_utils';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<void> {
  try {
    if (req.method === 'GET') {
      await handleGet(req, res);
    } else {
      res.status(405).json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } });
    }
  } catch (error) {
    handleAPIError(error, res);
  }
}

/**
 * GET /api/v1/bookings/[id]
 * Get a booking by ID
 * Requires authentication (Requirement 7.2)
 */
async function handleGet(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  // Require authentication (Requirement 7.2)
  const session = await requireAPIAuth(req);

  const { id } = req.query;

  if (!id || typeof id !== 'string') {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Booking ID is required',
      },
    });
    return;
  }

  // Create service instances
  const bookingRepo = new BookingRepository(prisma);
  const bookingService = new BookingService({
    bookingRepo,
    prisma,
  });

  // Get booking
  const booking = await bookingService.getBookingById(id);

  // Verify tenant isolation (Requirement 6.2)
  verifyTenantIsolation(session, booking.tenantId);

  sendSuccess(res, booking);
}
