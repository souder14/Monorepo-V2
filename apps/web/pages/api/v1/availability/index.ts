/**
 * Availability API Route
 * 
 * GET /api/v1/availability - Get available time slots
 * 
 * Implements Requirements 7.2, 6.2: API authentication and tenant isolation
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@avabooking/db';
import { AvailabilityService } from '@avabooking/features/availability/AvailabilityService';
import type { AvailabilityQuery } from '@avabooking/features/availability/types';
import { handleAPIError, sendSuccess, parseDate, requireAPIAuth } from '../_utils';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<void> {
  try {
    if (req.method !== 'GET') {
      res.status(405).json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } });
      return;
    }

    await handleGetAvailability(req, res);
  } catch (error) {
    handleAPIError(error, res);
  }
}

/**
 * GET /api/v1/availability
 * Get available time slots for a service on a specific date
 * Requires authentication (Requirement 7.2)
 * 
 * Query parameters:
 * - serviceId: Service UUID (required)
 * - date: Date string (required)
 * - staffId: Staff UUID (optional)
 */
async function handleGetAvailability(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  // Require authentication (Requirement 7.2)
  const session = await requireAPIAuth(req);

  // Use authenticated user's tenant ID for isolation (Requirement 6.2)
  const tenantId = session.tenantId;

  // Validate required parameters
  if (!req.query.serviceId || typeof req.query.serviceId !== 'string') {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Service ID is required',
      },
    });
    return;
  }

  if (!req.query.date || typeof req.query.date !== 'string') {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Date is required',
      },
    });
    return;
  }

  // Build query
  const query: AvailabilityQuery = {
    tenantId,
    serviceId: req.query.serviceId,
    date: parseDate(req.query.date),
  };

  if (req.query.staffId && typeof req.query.staffId === 'string') {
    query.staffId = req.query.staffId;
  }

  // Create service instance
  const availabilityService = new AvailabilityService({ prisma });

  // Get available slots
  const slots = await availabilityService.getAvailableSlots(query);

  sendSuccess(res, slots);
}
