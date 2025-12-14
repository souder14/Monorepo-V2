/**
 * Shared middleware for REST API routes
 * 
 * Provides:
 * - Tenant resolution from subdomain or slug
 * - JWT authentication validation (Requirements 5.1, 5.2)
 * - Error handling
 * 
 * Note: This file provides utilities for API routes. The actual JWT validation
 * logic is implemented in JwtValidator in the features package.
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { createHmac, timingSafeEqual } from 'crypto';

export interface APIContext {
  tenantId: string | null;
  userId: string | null;
  userRole: 'admin' | 'staff' | 'client' | null;
  userTenantId: string | null;
}

/**
 * JWT payload structure
 */
export interface JwtPayload {
  sub: string;
  iat: number;
  exp: number;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: 'admin' | 'staff' | 'client';
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  [key: string]: unknown;
}

/**
 * JWT validation result for API routes
 */
export interface JwtValidationResult {
  valid: boolean;
  payload?: JwtPayload;
  error?: string;
  errorCode?: string;
}

/**
 * Base64URL decode a string
 */
function base64UrlDecode(str: string): string {
  let padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padding = padded.length % 4;
  if (padding) {
    padded += '='.repeat(4 - padding);
  }
  return Buffer.from(padded, 'base64').toString('utf8');
}

/**
 * Create HMAC-SHA256 signature for JWT
 */
function createSignature(data: string, secret: string): string {
  const hmac = createHmac('sha256', secret);
  hmac.update(data);
  return hmac.digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/**
 * Extract tenant from request
 * Checks subdomain first, then slug parameter
 */
export function extractTenant(req: NextApiRequest): string | null {
  // Try query parameter
  const tenantParam = req.query.tenant;
  if (typeof tenantParam === 'string' && tenantParam) {
    return tenantParam;
  }

  // Try subdomain from host header
  const host = req.headers.host;
  if (host && typeof host === 'string') {
    const hostname = host.split(':')[0];
    const subdomain = hostname.split('.')[0];
    if (subdomain && subdomain !== 'localhost' && subdomain !== 'www') {
      return subdomain;
    }
  }

  return null;
}

/**
 * Extract Bearer token from authorization header
 */
function extractBearerToken(req: NextApiRequest): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') {
    return null;
  }

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
    return null;
  }

  return parts[1];
}

/**
 * Validate JWT signature
 * Implements Requirement 5.1: JWT signature validation
 * 
 * @param token - JWT token string
 * @param secret - Secret key for signature verification
 * @returns True if signature is valid
 */
export function validateJwtSignature(token: string, secret: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return false;
  }

  const [header, payload, signature] = parts;
  const data = `${header}.${payload}`;
  const expectedSignature = createSignature(data, secret);

  try {
    const sigBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);
    
    if (sigBuffer.length !== expectedBuffer.length) {
      return false;
    }
    
    return timingSafeEqual(sigBuffer, expectedBuffer);
  } catch {
    return false;
  }
}

/**
 * Check if JWT is expired
 * Implements Requirement 5.2: JWT expiration validation
 * 
 * @param payload - Decoded JWT payload
 * @param currentTime - Optional current time for testing (defaults to now)
 * @returns True if token is expired
 */
export function isJwtExpired(payload: JwtPayload, currentTime?: number): boolean {
  if (typeof payload.exp !== 'number') {
    return true;
  }

  const now = currentTime ?? Math.floor(Date.now() / 1000);
  return payload.exp < now;
}

/**
 * Decode JWT payload without validation
 */
export function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }

    const payloadJson = base64UrlDecode(parts[1]);
    return JSON.parse(payloadJson) as JwtPayload;
  } catch {
    return null;
  }
}

/**
 * Extract and validate JWT from authorization header
 * Implements Requirements 5.1 (signature validation) and 5.2 (expiration validation)
 * 
 * @param req - Next.js API request object
 * @returns JWT validation result with payload if valid
 */
export function validateJwt(req: NextApiRequest): JwtValidationResult {
  const token = extractBearerToken(req);
  if (!token) {
    return {
      valid: false,
      error: 'Authorization header is required',
      errorCode: 'MISSING_AUTH_HEADER',
    };
  }

  const secret = process.env.NEXTAUTH_SECRET ?? process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    return {
      valid: false,
      error: 'JWT validation is not configured',
      errorCode: 'CONFIG_ERROR',
    };
  }

  // Validate signature (Requirement 5.1)
  if (!validateJwtSignature(token, secret)) {
    return {
      valid: false,
      error: 'Invalid token signature',
      errorCode: 'INVALID_SIGNATURE',
    };
  }

  // Decode payload
  const payload = decodeJwtPayload(token);
  if (!payload) {
    return {
      valid: false,
      error: 'Failed to decode token payload',
      errorCode: 'DECODE_ERROR',
    };
  }

  // Check expiration (Requirement 5.2)
  if (isJwtExpired(payload)) {
    return {
      valid: false,
      error: 'Token has expired',
      errorCode: 'TOKEN_EXPIRED',
    };
  }

  return {
    valid: true,
    payload,
  };
}

/**
 * Extract user ID from authorization header
 * Validates JWT signature (Requirement 5.1) and expiration (Requirement 5.2)
 * 
 * @param req - Next.js API request object
 * @returns User ID if token is valid, null otherwise
 */
export function extractUserId(req: NextApiRequest): string | null {
  const result = validateJwt(req);
  if (!result.valid || !result.payload) {
    return null;
  }
  return result.payload.sub;
}

/**
 * Extract full user context from JWT
 * 
 * @param req - Next.js API request object
 * @returns User context including role and tenant
 */
export function extractUserContext(req: NextApiRequest): {
  userId: string | null;
  role: 'admin' | 'staff' | 'client' | null;
  tenantId: string | null;
} {
  const result = validateJwt(req);
  if (!result.valid || !result.payload) {
    return { userId: null, role: null, tenantId: null };
  }
  
  return {
    userId: result.payload.sub,
    role: result.payload.role,
    tenantId: result.payload.tenantId,
  };
}

/**
 * Create API context from request
 * Includes JWT validation for authenticated requests
 */
export function createAPIContext(req: NextApiRequest): APIContext {
  const userContext = extractUserContext(req);
  
  return {
    tenantId: extractTenant(req),
    userId: userContext.userId,
    userRole: userContext.role,
    userTenantId: userContext.tenantId,
  };
}

/**
 * Middleware to require authentication
 * Returns 401 if not authenticated (Requirement 7.2)
 * 
 * @param req - Next.js API request object
 * @param res - Next.js API response object
 * @returns True if authenticated, false if response was sent
 */
export function requireAuth(req: NextApiRequest, res: NextApiResponse): boolean {
  const result = validateJwt(req);
  
  if (!result.valid) {
    res.status(401).json({
      error: {
        code: result.errorCode ?? 'UNAUTHORIZED',
        message: result.error ?? 'Unauthorized',
      },
    });
    return false;
  }
  
  return true;
}

/**
 * Middleware to require specific role
 * Returns 403 if role is insufficient (Requirement 7.3)
 * 
 * @param req - Next.js API request object
 * @param res - Next.js API response object
 * @param requiredRole - Minimum required role
 * @returns True if authorized, false if response was sent
 */
export function requireRole(
  req: NextApiRequest,
  res: NextApiResponse,
  requiredRole: 'admin' | 'staff' | 'client'
): boolean {
  // First check authentication
  if (!requireAuth(req, res)) {
    return false;
  }

  const result = validateJwt(req);
  if (!result.valid || !result.payload) {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Unauthorized',
      },
    });
    return false;
  }

  const roleHierarchy: Record<string, number> = {
    admin: 3,
    staff: 2,
    client: 1,
  };

  const userRoleLevel = roleHierarchy[result.payload.role] ?? 0;
  const requiredRoleLevel = roleHierarchy[requiredRole] ?? 0;

  if (userRoleLevel < requiredRoleLevel) {
    res.status(403).json({
      error: {
        code: 'FORBIDDEN',
        message: 'Insufficient permissions',
      },
    });
    return false;
  }

  return true;
}
