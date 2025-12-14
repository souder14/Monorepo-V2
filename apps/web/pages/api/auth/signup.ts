/**
 * Signup API Endpoint
 * 
 * Creates a new tenant and admin user account.
 * Requirements: 1.1, 1.5
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { AuthService } from '@avabooking/features/auth';
import { AuthRepository } from '@avabooking/features/auth';
import { TenantRepository } from '@avabooking/features/tenants';
import { prisma } from '@avabooking/db';

const authRepository = new AuthRepository(prisma);
const authService = new AuthService(authRepository);
const tenantRepository = new TenantRepository(prisma);

interface SignupRequest {
  businessName: string;
  slug: string;
  email: string;
  password: string;
}

interface SignupResponse {
  success: boolean;
  tenantId?: string;
  userId?: string;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<SignupResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { businessName, slug, email, password } = req.body as SignupRequest;

    // Validate input
    if (!businessName || !slug || !email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields',
      });
    }

    // Check if tenant slug already exists
    const existingTenant = await tenantRepository.findBySlug(slug);
    if (existingTenant) {
      return res.status(400).json({
        success: false,
        error: 'A business with this name already exists. Please choose a different name.',
      });
    }

    // Create tenant first
    const tenant = await tenantRepository.create({
      businessName,
      slug,
      subdomain: slug, // Use slug as subdomain for now
    });

    // Create admin user for the tenant (Requirement 1.1)
    const user = await authService.createUser({
      email,
      password,
      tenantId: tenant.id,
      role: 'admin', // First user is always admin
    });

    return res.status(201).json({
      success: true,
      tenantId: tenant.id,
      userId: user.id,
    });
  } catch (error: any) {
    console.error('Signup error:', error);

    // Handle specific auth errors
    if (error.code === 'AUTH_EMAIL_EXISTS') {
      return res.status(400).json({
        success: false,
        error: 'An account with this email already exists',
      });
    }

    if (error.code === 'AUTH_INVALID_PASSWORD') {
      return res.status(400).json({
        success: false,
        error: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      error: 'Failed to create account. Please try again.',
    });
  }
}
