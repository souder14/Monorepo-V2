/**
 * Services API Routes
 * 
 * POST /api/v1/services - Create a new service
 * GET /api/v1/services - List services with filters
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@avabooking/db';
import { ServiceRepository } from '@avabooking/features/services/ServiceRepository';
import { ServiceService } from '@avabooking/features/services/ServiceService';
import type { CreateServiceInput } from '@avabooking/features/services/types';
import { handleAPIError, sendSuccess, validateRequired, extractTenantId } from '../_utils';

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
 * POST /api/v1/services
 * Create a new service
 */
async function handleCreate(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  const body = req.body as Record<string, unknown>;

  // Validate required fields
  validateRequired(body, ['tenantId', 'name', 'durationMinutes', 'price']);

  // Parse input
  const input: CreateServiceInput = {
    tenantId: body.tenantId as string,
    name: body.name as string,
    durationMinutes: Number(body.durationMinutes),
    price: Number(body.price),
    description: body.description as string | undefined,
    category: body.category as string | undefined,
    color: body.color as string | undefined,
    requiresDeposit: body.requiresDeposit as boolean | undefined,
    depositAmount: body.depositAmount ? Number(body.depositAmount) : undefined,
  };

  // Create service instances
  const serviceRepo = new ServiceRepository(prisma);
  const serviceService = new ServiceService({
    serviceRepo,
    prisma,
  });

  // Create service
  const service = await serviceService.createService(input);

  sendSuccess(res, service, 201);
}

/**
 * GET /api/v1/services
 * List services with optional filters
 */
async function handleList(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  // Extract tenant ID
  const tenantId = extractTenantId(req);
  if (!tenantId) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Tenant ID is required',
      },
    });
    return;
  }

  // Create service instances
  const serviceRepo = new ServiceRepository(prisma);
  const serviceService = new ServiceService({
    serviceRepo,
    prisma,
  });

  // Check for filters
  const category = req.query.category as string | undefined;
  const activeOnly = req.query.active === 'true';

  let services;
  if (activeOnly) {
    services = await serviceService.listActiveServices(tenantId);
  } else if (category) {
    services = await serviceService.listServicesByCategory(tenantId, category);
  } else {
    services = await serviceService.listServices(tenantId);
  }

  sendSuccess(res, services);
}
