/**
 * Services API Routes
 * 
 * POST /api/v1/services - Create a new service
 * GET /api/v1/services - List services with filters
 * 
 * Implements Requirements 7.2, 6.2: API authentication and tenant isolation
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@avabooking/db';
import { ServiceRepository } from '@avabooking/features/services/ServiceRepository';
import { ServiceService } from '@avabooking/features/services/ServiceService';
import type { CreateServiceInput } from '@avabooking/features/services/types';
import {
  handleAPIError,
  sendSuccess,
  validateRequired,
  requireAPIAuth,
  requireAPIAuthWithRole,
  verifyTenantIsolation,
} from '../_utils';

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
 * Requires admin or staff role (Requirement 7.2, 7.3)
 */
async function handleCreate(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  // Require authentication with staff role (Requirements 7.2, 7.3)
  const session = await requireAPIAuthWithRole(req, 'staff');

  const body = req.body as Record<string, unknown>;

  // Validate required fields
  validateRequired(body, ['tenantId', 'name', 'durationMinutes', 'price']);

  const requestedTenantId = body.tenantId as string;

  // Verify tenant isolation (Requirement 6.2)
  verifyTenantIsolation(session, requestedTenantId);

  // Parse input
  const input: CreateServiceInput = {
    tenantId: requestedTenantId,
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
 * Requires authentication (Requirement 7.2)
 */
async function handleList(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  // Require authentication (Requirement 7.2)
  const session = await requireAPIAuth(req);

  // Use authenticated user's tenant ID for isolation (Requirement 6.2)
  const tenantId = session.tenantId;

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
