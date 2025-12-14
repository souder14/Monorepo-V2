/**
 * Booking Status Update API Route
 * 
 * PATCH /api/v1/bookings/[id]/status - Update booking status
 * 
 * Implements Requirements 7.2, 6.2: API authentication and tenant isolation
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@avabooking/db';
import { BookingRepository } from '@avabooking/features/bookings/BookingRepository';
import { BookingService } from '@avabooking/features/bookings/BookingService';
import {
  handleAPIError,
  sendSuccess,
  validateRequired,
  requireAPIAuth,
  verifyTenantIsolation,
  type AuthenticatedContext,
} from '../../_utils';

function canUpdateBookingStatus(
  user: AuthenticatedContext,
  booking: { tenantId: string; clientId: string }
): boolean {
  if (user.tenantId !== booking.tenantId) {
    return false;
  }

  if (user.role === 'admin' || user.role === 'staff') {
    return true;
  }

  return booking.clientId === user.userId;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<void> {
  try {
    if (req.method !== 'PATCH') {
      res.status(405).json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } });
      return;
    }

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

    const bookingRepo = new BookingRepository(prisma);
    const booking = await bookingRepo.findById(id);
    if (!booking) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Booking not found',
        },
      });
      return;
    }

    // Verify tenant isolation (Requirement 6.2)
    verifyTenantIsolation(session, booking.tenantId);

    if (!canUpdateBookingStatus(session, booking)) {
      res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to update this booking',
        },
      });
      return;
    }

    await handleUpdateStatus(req, res, id);
  } catch (error) {
    handleAPIError(error, res);
  }
}

/**
 * PATCH /api/v1/bookings/[id]/status
 * Update booking status
 */
async function handleUpdateStatus(req: NextApiRequest, res: NextApiResponse, bookingId: string): Promise<void> {
  const body = req.body as Record<string, unknown>;
  validateRequired(body, ['status']);

  const rawStatus = body.status;
  if (typeof rawStatus !== 'string') {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Status must be a string',
      },
    });
    return;
  }

  const rawReason = body.reason;
  if (rawReason !== undefined && typeof rawReason !== 'string') {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Reason must be a string',
      },
    });
    return;
  }

  const allowedStatuses = ['confirmed', 'cancelled', 'completed', 'no_show'] as const;
  type AllowedBookingStatus = (typeof allowedStatuses)[number];
  const isAllowedBookingStatus = (value: string): value is AllowedBookingStatus =>
    (allowedStatuses as readonly string[]).includes(value);

  if (!isAllowedBookingStatus(rawStatus)) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: `Invalid status. Must be one of: ${allowedStatuses.join(', ')}`,
      },
    });
    return;
  }

  const status = rawStatus;
  const reason = typeof rawReason === 'string' ? rawReason : undefined;

  // Create service instances
  const bookingRepo = new BookingRepository(prisma);
  const bookingService = new BookingService({
    bookingRepo,
    prisma,
  });

  // Update status using appropriate service method
  switch (status) {
    case 'confirmed':
      sendSuccess(res, await bookingService.confirmBooking(bookingId));
      return;
    case 'cancelled':
      sendSuccess(res, await bookingService.cancelBooking(bookingId, reason));
      return;
    case 'completed':
      sendSuccess(res, await bookingService.completeBooking(bookingId));
      return;
    case 'no_show':
      sendSuccess(res, await bookingService.markNoShow(bookingId));
      return;
  }

  res.status(400).json({
    error: {
      code: 'VALIDATION_ERROR',
      message: `Invalid status. Must be one of: ${allowedStatuses.join(', ')}`,
    },
  });
}
