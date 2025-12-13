/**
 * Service by ID API Routes
 * 
 * GET /api/v1/services/[id] - Get service by ID
 * PATCH /api/v1/services/[id] - Update service
 * DELETE /api/v1/services/[id] - Delete service
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@avabooking/db';
import { ServiceRepository } from '@avabooking/features/services/ServiceRepository';
import { ServiceService } from '@avabooking/features/services/ServiceService';
import type { Service } from '@avabooking/features/services/types';
import type { UpdateServiceInput } from '@avabooking/features/services/types';
import { authenticateRequest, handleAPIError, sendSuccess } from '../_utils';
import type { AuthenticatedUser } from '../_utils';

function canReadService(user: AuthenticatedUser, service: Service): boolean {
  return user.tenantId === service.tenantId;
}

function canManageService(user: AuthenticatedUser, service: Service): boolean {
  if (user.tenantId !== service.tenantId) {
    return false;
  }

  return user.role === 'admin' || user.role === 'staff';
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<void> {
  try {
    if (req.method !== 'GET' && req.method !== 'PATCH' && req.method !== 'DELETE') {
      res.status(405).json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } });
      return;
    }

    const user = await authenticateRequest(req);
    if (!user) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      });
      return;
    }

    const { id } = req.query;
    if (!id || typeof id !== 'string') {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Service ID is required',
        },
      });
      return;
    }

    const serviceRepo = new ServiceRepository(prisma);
    const service = await serviceRepo.findById(id);

    if (!service) {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Service not found',
        },
      });
      return;
    }

    if (req.method === 'GET') {
      if (!canReadService(user, service)) {
        res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have permission to access this service',
          },
        });
        return;
      }

      await handleGet(req, res, user, service);
      return;
    }

    if (!canManageService(user, service)) {
      res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to modify this service',
        },
      });
      return;
    }

    if (req.method === 'PATCH') {
      await handleUpdate(req, res, user, id);
      return;
    }

    await handleDelete(req, res, user, id);
  } catch (error) {
    handleAPIError(error, res);
  }
}

/**
 * GET /api/v1/services/[id]
 * Get a service by ID
 */
async function handleGet(
  _req: NextApiRequest,
  res: NextApiResponse,
  _user: AuthenticatedUser,
  service: Service
): Promise<void> {
  sendSuccess(res, service);
}

/**
 * PATCH /api/v1/services/[id]
 * Update a service
 */
async function handleUpdate(
  req: NextApiRequest,
  res: NextApiResponse,
  _user: AuthenticatedUser,
  serviceId: string
): Promise<void> {
  const body = req.body as Record<string, unknown>;

  // Parse update input
  const input: UpdateServiceInput = {};

  if (body.name !== undefined) {
    input.name = body.name as string;
  }
  if (body.description !== undefined) {
    input.description = body.description as string | null;
  }
  if (body.durationMinutes !== undefined) {
    input.durationMinutes = Number(body.durationMinutes);
  }
  if (body.price !== undefined) {
    input.price = Number(body.price);
  }
  if (body.category !== undefined) {
    input.category = body.category as string;
  }
  if (body.color !== undefined) {
    input.color = body.color as string;
  }
  if (body.isActive !== undefined) {
    input.isActive = body.isActive as boolean;
  }
  if (body.requiresDeposit !== undefined) {
    input.requiresDeposit = body.requiresDeposit as boolean;
  }
  if (body.depositAmount !== undefined) {
    input.depositAmount = Number(body.depositAmount);
  }

  // Create service instances
  const serviceRepo = new ServiceRepository(prisma);
  const serviceService = new ServiceService({
    serviceRepo,
    prisma,
  });

  // Update service
  const service = await serviceService.updateService(serviceId, input);

  sendSuccess(res, service);
}

/**
 * DELETE /api/v1/services/[id]
 * Delete a service
 */
async function handleDelete(
  _req: NextApiRequest,
  res: NextApiResponse,
  _user: AuthenticatedUser,
  serviceId: string
): Promise<void> {
  // Create service instances
  const serviceRepo = new ServiceRepository(prisma);
  const serviceService = new ServiceService({
    serviceRepo,
    prisma,
  });

  // Delete service
  await serviceService.deleteService(serviceId);

  sendSuccess(res, { success: true });
}
