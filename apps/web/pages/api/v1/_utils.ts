/**
 * Utility functions for REST API routes
 * 
 * Provides error handling and response formatting
 * Implements Requirements 7.2, 6.2 for API authentication and tenant isolation
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { createHmac, timingSafeEqual } from 'crypto';
import { getToken } from 'next-auth/jwt';
import { prisma } from '@avabooking/db';
import { ErrorWithCode } from '@avabooking/features/shared/errors';
import {
  requireAuth,
  requireAuthWithRole,
  type AuthenticatedContext,
} from '@avabooking/features/auth/RouteProtection';
import {
  verifyUserTenantAccess,
  type AuthUser,
} from '@avabooking/features/auth/TenantVerification';
import type { UserRole } from '@avabooking/features/users/types';

type SanitizedError = {
  name: string;
  message?: string;
  code?: string;
  statusCode?: number;
  field?: string;
  stack?: string;
};

function redactSensitiveText(value: string): string {
  let redacted = value;

  redacted = redacted.replace(/(bearer\s+)[a-z0-9._-]+/gi, '$1[REDACTED]');
  redacted = redacted.replace(/([?&](?:access_token|refresh_token|id_token|token)=)[^&\s]+/gi, '$1[REDACTED]');
  redacted = redacted.replace(/((?:access|refresh|id)_token=)[^&\s]+/gi, '$1[REDACTED]');

  return redacted;
}

/** Type guard for ErrorWithCode - checks for code and statusCode properties */
function isErrorWithCode(error: unknown): error is Error & { code: string; statusCode: number; field?: string } {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof (error as Record<string, unknown>).code === 'string' &&
    'statusCode' in error &&
    typeof (error as Record<string, unknown>).statusCode === 'number'
  );
}

function sanitizeError(error: unknown, options?: { includeStack?: boolean }): SanitizedError {
  const includeStack = options?.includeStack ?? false;

  if (isErrorWithCode(error)) {
    const sanitized: SanitizedError = {
      name: error.name || 'Error',
      message: redactSensitiveText(error.message ?? ''),
      code: error.code,
      statusCode: error.statusCode,
    };

    if (typeof error.field === 'string') {
      sanitized.field = error.field;
    }

    if (includeStack && typeof error.stack === 'string') {
      sanitized.stack = redactSensitiveText(error.stack);
    }

    return sanitized;
  }

  if (error instanceof Error) {
    const sanitized: SanitizedError = {
      name: error.name || 'Error',
      message: redactSensitiveText(error.message ?? ''),
    };

    if (includeStack && typeof error.stack === 'string') {
      sanitized.stack = redactSensitiveText(error.stack);
    }

    return sanitized;
  }

  if (typeof error === 'string') {
    return { name: 'Error', message: redactSensitiveText(error) };
  }

  if (error && typeof error === 'object') {
    const maybeError = error as Record<string, unknown>;
    const sanitized: SanitizedError = {
      name: typeof maybeError.name === 'string' && maybeError.name ? maybeError.name : 'Error',
    };

    if (typeof maybeError.message === 'string') {
      sanitized.message = redactSensitiveText(maybeError.message);
    }
    if (typeof maybeError.code === 'string') {
      sanitized.code = maybeError.code;
    }
    if (typeof maybeError.statusCode === 'number') {
      sanitized.statusCode = maybeError.statusCode;
    }
    if (typeof maybeError.field === 'string') {
      sanitized.field = maybeError.field;
    }
    if (includeStack && typeof maybeError.stack === 'string') {
      sanitized.stack = redactSensitiveText(maybeError.stack);
    }

    return sanitized;
  }

  return { name: 'UnknownError', message: 'Unknown error' };
}

export type AuthenticatedUser = {
  id: string;
  tenantId: string;
  role: 'admin' | 'staff' | 'client';
};

type JwtPayload = Record<string, unknown>;

type SessionClaims = {
  id: string;
  email: string;
  role: UserRole;
  tenantId: string;
  tenantSlug: string;
};

function readNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

const VALID_USER_ROLES: readonly UserRole[] = ['admin', 'staff', 'client'];

function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (VALID_USER_ROLES as readonly string[]).includes(value);
}

function validateSessionClaims(token: Record<string, unknown>): SessionClaims {
  const id = readNonEmptyString(token.id);
  const email = readNonEmptyString(token.email);
  const tenantId = readNonEmptyString(token.tenantId);
  const tenantSlug = readNonEmptyString(token.tenantSlug);
  const role = isUserRole(token.role) ? token.role : null;

  const invalidFields: string[] = [];
  if (!id) invalidFields.push('id');
  if (!email) invalidFields.push('email');
  if (!role) invalidFields.push('role');
  if (!tenantId) invalidFields.push('tenantId');
  if (!tenantSlug) invalidFields.push('tenantSlug');

  if (invalidFields.length > 0) {
    throw new ErrorWithCode(
      `Invalid authentication token: missing or invalid ${invalidFields.join(', ')}`,
      'UNAUTHORIZED',
      401
    );
  }

  // After validation, we know these are non-null strings
  return {
    id: id as string,
    email: email as string,
    role: role as UserRole,
    tenantId: tenantId as string,
    tenantSlug: tenantSlug as string,
  };
}

function base64UrlToBuffer(input: string): Buffer {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const paddingLength = (4 - (base64.length % 4)) % 4;
  return Buffer.from(base64 + '='.repeat(paddingLength), 'base64');
}

function parseJwtPayload(token: string, secret: string): JwtPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  if (!encodedHeader || !encodedPayload || !encodedSignature) {
    return null;
  }

  let header: Record<string, unknown>;
  try {
    header = JSON.parse(base64UrlToBuffer(encodedHeader).toString('utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }

  if (header.alg !== 'HS256') {
    return null;
  }

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const expectedSignature = createHmac('sha256', secret).update(signingInput).digest();
  const actualSignature = base64UrlToBuffer(encodedSignature);

  if (actualSignature.length !== expectedSignature.length) {
    return null;
  }
  if (!timingSafeEqual(actualSignature, expectedSignature)) {
    return null;
  }

  let payload: JwtPayload;
  try {
    payload = JSON.parse(base64UrlToBuffer(encodedPayload).toString('utf8')) as JwtPayload;
  } catch {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp === 'number' && now >= payload.exp) {
    return null;
  }
  if (typeof payload.nbf === 'number' && now < payload.nbf) {
    return null;
  }

  return payload;
}

function extractBearerToken(req: NextApiRequest): string | null {
  const authorization = req.headers.authorization;
  if (!authorization || typeof authorization !== 'string') {
    return null;
  }

  const [scheme, token] = authorization.trim().split(/\s+/);
  if (!scheme || !token) {
    return null;
  }

  if (scheme.toLowerCase() !== 'bearer') {
    return null;
  }

  return token;
}

/**
 * Get authenticated session from NextAuth JWT
 * Implements Requirement 7.2: API route authentication
 */
export async function getAuthenticatedSession(
  req: NextApiRequest
): Promise<AuthenticatedContext | null> {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });

  if (!token) {
    return null;
  }

  // Extract user data from JWT token (validate required fields at runtime)
  try {
    const claims = validateSessionClaims(token as unknown as Record<string, unknown>);
    return {
      userId: claims.id,
      email: claims.email,
      role: claims.role,
      tenantId: claims.tenantId,
      tenantSlug: claims.tenantSlug,
    };
  } catch (error) {
    // Handle expected validation failures (ErrorWithCode with UNAUTHORIZED/VALIDATION codes)
    // These are normal cases like malformed tokens or missing claims - return null to trigger 401
    // Note: High-volume validation failures should be rate-limited upstream (e.g., at API gateway)
    // to prevent log flooding from brute-force or misconfigured clients
    const isExpectedValidationError =
      error instanceof ErrorWithCode &&
      (error.code === 'UNAUTHORIZED' || error.code === 'VALIDATION_ERROR');

    const sanitized = sanitizeError(error);
    const context = {
      hasToken: !!token,
      tokenSub: typeof token.sub === 'string' ? '[present]' : '[missing]',
    };

    if (isExpectedValidationError) {
      // Expected validation failure - log at warn level for visibility in production
      // These indicate client issues (bad tokens, missing claims) not server errors
      console.warn('Session validation failed (expected):', {
        error: sanitized,
        context,
      });
      return null;
    }

    // Unexpected error - log and rethrow so it surfaces to monitoring/error tracking
    // This catches programming errors, database issues, or other unexpected failures
    console.error('Session validation failed (unexpected):', {
      error: sanitized,
      context,
      stack: error instanceof Error ? error.stack : undefined,
    });
    throw error;
  }
}

/**
 * Require authentication for an API route
 * Implements Requirement 7.2: Return 401 for unauthenticated requests
 */
export async function requireAPIAuth(
  req: NextApiRequest
): Promise<AuthenticatedContext> {
  const session = await getAuthenticatedSession(req);
  return requireAuth(session);
}

/**
 * Require authentication and specific role for an API route
 * Implements Requirements 7.2, 7.3: Return 401/403 for unauthorized requests
 */
export async function requireAPIAuthWithRole(
  req: NextApiRequest,
  role: UserRole
): Promise<AuthenticatedContext> {
  const session = await getAuthenticatedSession(req);
  return requireAuthWithRole(session, role);
}

/**
 * Verify tenant isolation for API requests
 * Implements Requirement 6.2: Ensure tenant isolation in API responses
 */
export function verifyTenantIsolation(
  session: AuthenticatedContext,
  requestedTenantId: string
): void {
  const authUser: AuthUser = {
    id: session.userId,
    email: session.email,
    firstName: null,
    lastName: null,
    role: session.role,
    tenantId: session.tenantId,
    tenantSlug: session.tenantSlug,
    tenantName: '',
  };

  verifyUserTenantAccess(authUser, requestedTenantId);
}

export async function authenticateRequest(req: NextApiRequest): Promise<AuthenticatedUser | null> {
  const token = extractBearerToken(req);
  if (!token) {
    return null;
  }

  const secret = process.env.JWT_SECRET ?? process.env.SUPABASE_JWT_SECRET;
  if (!secret) {
    return null;
  }

  const payload = parseJwtPayload(token, secret);
  if (!payload) {
    return null;
  }

  const authUserId =
    typeof payload.sub === 'string'
      ? payload.sub
      : typeof payload.authUserId === 'string'
        ? payload.authUserId
        : null;

  const userId =
    typeof payload.userId === 'string'
      ? payload.userId
      : typeof payload.id === 'string'
        ? payload.id
        : null;

  const user = authUserId
    ? await prisma.user.findUnique({
        where: { authUserId },
        select: { id: true, tenantId: true, role: true, isActive: true },
      })
    : userId
      ? await prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, tenantId: true, role: true, isActive: true },
        })
      : null;

  if (!user || !user.isActive) {
    return null;
  }

  return { id: user.id, tenantId: user.tenantId, role: user.role };
}

/**
 * API error response format
 */
export interface APIErrorResponse {
  error: {
    code: string;
    message: string;
    field?: string;
  };
}

/**
 * API success response format
 */
export interface APISuccessResponse<T = unknown> {
  data: T;
}

/**
 * Handle errors and send appropriate HTTP response
 */
export function handleAPIError(error: unknown, res: NextApiResponse): void {
  const includeStack = process.env.NODE_ENV !== 'production';
  console.error('API Error', sanitizeError(error, { includeStack }));

  if (isErrorWithCode(error)) {
    const errorResponse: APIErrorResponse = {
      error: {
        code: error.code,
        message: error.message,
      },
    };

    // Add field if it exists
    if (typeof error.field === 'string') {
      errorResponse.error.field = error.field;
    }

    res.status(error.statusCode).json(errorResponse);
    return;
  }

  // Unknown error
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  } as APIErrorResponse);
}

/**
 * Send success response
 */
export function sendSuccess<T>(res: NextApiResponse, data: T, statusCode: number = 200): void {
  res.status(statusCode).json({
    data,
  } as APISuccessResponse<T>);
}

/**
 * Validate required fields in request body
 */
export function validateRequired(
  body: Record<string, unknown>,
  fields: string[]
): void {
  for (const field of fields) {
    if (body[field] === undefined || body[field] === null) {
      throw new ErrorWithCode(`Missing required field: ${field}`, 'VALIDATION_ERROR', 400);
    }
  }
}

/**
 * Parse date from string or Date object
 */
export function parseDate(value: unknown): Date {
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === 'string') {
    const date = new Date(value);
    if (isNaN(date.getTime())) {
      throw new ErrorWithCode('Invalid date format', 'VALIDATION_ERROR', 400);
    }
    return date;
  }
  throw new ErrorWithCode('Invalid date format', 'VALIDATION_ERROR', 400);
}

/**
 * Extract tenant ID from request
 * Checks query parameter or subdomain
 */
export function extractTenantId(req: NextApiRequest): string | null {
  // Try query parameter
  const tenantIdParam = req.query.tenantId;
  if (typeof tenantIdParam === 'string' && tenantIdParam) {
    return tenantIdParam;
  }
  if (Array.isArray(tenantIdParam)) {
    const firstTenantId = tenantIdParam[0];
    if (typeof firstTenantId === 'string' && firstTenantId) {
      return firstTenantId;
    }
  }

  // Try subdomain from host header
  const host = req.headers['host'];
  if (host && typeof host === 'string') {
    // Remove port if present
    const hostname = host.split(':')[0];
    const subdomain = hostname.split('.')[0];
    if (subdomain && subdomain !== 'localhost' && subdomain !== 'www') {
      // In a real implementation, we'd resolve subdomain to tenant ID
      // For now, return the subdomain as a placeholder
      return subdomain;
    }
  }
  return null;
}
