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
import { enforceForgotPasswordRateLimit } from '@/lib/rate-limits/forgot-password';
import crypto from 'crypto';

const authRepository = new AuthRepository(prisma);
const authService = new AuthService(authRepository);

const GENERIC_SUCCESS_MESSAGE =
  'If an account exists with this email, you will receive a password reset link.';

function isValidEmailFormat(email: string): boolean {
  if (email.length > 254) return false;
  if (email.includes('..')) return false;

  // Pragmatic, widely used email format check (not full RFC validation).
  // Rejects obvious malformed inputs without leaking existence via responses.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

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

    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!normalizedEmail || !isValidEmailFormat(normalizedEmail)) {
      console.info('auth.forgot_password.invalid_input');
      return res.status(200).json({
        success: true,
        message: GENERIC_SUCCESS_MESSAGE,
      });
    }

    const rateLimit = await enforceForgotPasswordRateLimit(req, normalizedEmail);
    if (!rateLimit.allowed) {
      return res.status(200).json({
        success: true,
        message: GENERIC_SUCCESS_MESSAGE,
      });
    }

    // Generate reset token (Requirement 4.1)
    // This always returns success to prevent enumeration (Requirement 4.2)
    const token = await authService.generateResetToken(normalizedEmail);

    // TODO: Send email with reset link
    // For now, just emit a non-PII audit log (in production, this would send an email)
    console.info('auth.forgot_password.requested');

    // Dev-only traceability: never log raw tokens (or emails) in production
    if (process.env.NODE_ENV !== 'production') {
      const emailHash = crypto.createHash('sha256').update(normalizedEmail).digest('hex');
      const tokenHash = token ? crypto.createHash('sha256').update(token).digest('hex') : null;
      console.debug('auth.forgot_password.debug', { emailHash, tokenHash });
    }

    // Always return the same response regardless of whether email exists (Requirement 4.2)
    return res.status(200).json({
      success: true,
      message: GENERIC_SUCCESS_MESSAGE,
    });
  } catch (error: unknown) {
    // Log error without PII - only include error type and safe message
    console.error('Forgot password error:', {
      errorType: error instanceof Error ? error.constructor.name : typeof error,
      message: error instanceof Error ? error.message.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]') : 'Unknown error',
    });

    // Return generic error to prevent enumeration
    return res.status(200).json({
      success: true,
      message: GENERIC_SUCCESS_MESSAGE,
    });
  }
}
