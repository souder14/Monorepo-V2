/**
 * Forgot Password API Endpoint
 * 
 * Generates a password reset token and sends reset email.
 * Requirements: 4.1, 4.2
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { AuthService } from '@avabooking/features/auth';
import { AuthRepository } from '@avabooking/features/auth';
import { prisma } from '@avabooking/db';

const authRepository = new AuthRepository(prisma);
const authService = new AuthService(authRepository);

interface ForgotPasswordRequest {
  email: string;
}

interface ForgotPasswordResponse {
  success: boolean;
  message: string;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ForgotPasswordResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      message: '',
      error: 'Method not allowed',
    });
  }

  try {
    const { email } = req.body as ForgotPasswordRequest;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: '',
        error: 'Email is required',
      });
    }

    // Generate reset token (Requirement 4.1)
    // This always returns success to prevent enumeration (Requirement 4.2)
    const token = await authService.generateResetToken(email);

    // TODO: Send email with reset link
    // For now, we'll log the token (in production, this would send an email)
    console.log(`Password reset token for ${email}: ${token}`);
    console.log(`Reset link: ${process.env.NEXTAUTH_URL}/auth/reset-password?token=${token}`);

    // Always return the same response regardless of whether email exists (Requirement 4.2)
    return res.status(200).json({
      success: true,
      message: 'If an account exists with this email, you will receive a password reset link.',
    });
  } catch (error: any) {
    console.error('Forgot password error:', error);

    // Return generic error to prevent enumeration
    return res.status(200).json({
      success: true,
      message: 'If an account exists with this email, you will receive a password reset link.',
    });
  }
}
