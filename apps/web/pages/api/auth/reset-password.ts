/**
 * Reset Password API Endpoint
 * 
 * Verifies reset token and updates user password.
 * Requirements: 4.4, 4.5
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { AuthService } from '@avabooking/features/auth';
import { AuthRepository } from '@avabooking/features/auth';
import { prisma } from '@avabooking/db';

const authRepository = new AuthRepository(prisma);
const authService = new AuthService(authRepository);

interface ResetPasswordRequest {
  token: string;
  password: string;
}

interface ResetPasswordResponse {
  success: boolean;
  message?: string;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ResetPasswordResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed',
    });
  }

  try {
    const { token, password } = req.body as ResetPasswordRequest;

    if (!token || !password) {
      return res.status(400).json({
        success: false,
        error: 'Token and password are required',
      });
    }

    // Reset password (Requirements 4.4, 4.5)
    const success = await authService.resetPassword(token, password);

    if (!success) {
      return res.status(400).json({
        success: false,
        error: 'This link has expired or is invalid. Please request a new one.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Password has been reset successfully',
    });
  } catch (error: any) {
    console.error('Reset password error:', error);

    // Handle specific auth errors
    if (error.code === 'AUTH_INVALID_PASSWORD') {
      return res.status(400).json({
        success: false,
        error: error.message,
      });
    }

    return res.status(400).json({
      success: false,
      error: 'Failed to reset password. Please try again.',
    });
  }
}
