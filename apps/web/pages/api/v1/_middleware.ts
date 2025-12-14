/**
 * Shared middleware for REST API routes
 * 
 * Provides:
 * - Tenant resolution from subdomain or slug
 * - JWT authentication validation (Requirements 5.1, 5.2)
 * - Algorithm validation to prevent algorithm confusion attacks
 * - Error handling
 * 
 * Note: This file provides utilities for API routes. The actual JWT validation
 * logic is implemented in JwtValidator in the features package.
 * 
 * SECURITY NOTE: Algorithm validation prevents attacks where an attacker
 * substitutes algorithms (e.g., alg:none, RS256->HS256).
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Allowed JWT algorithms - explicitly whitelist to prevent algorithm confusion attacks
 */
const ALLOWED_ALGORITHMS = ['HS256'] as const;

/**
 * Minimum required length for JWT secret (256 bits = 32 bytes)
 * NIST recommends at least 256 bits for HMAC-SHA256
 */
const MIN_SECRET_LENGTH = 32;

/**
 * Expected JWT issuer - validates tokens were issued by this system
 */
const JWT_ISSUER = process.env.JWT_ISSUER ?? 'avabooking';

/**
 * Expected JWT audience - validates tokens are intended for this system
 */
const JWT_AUDIENCE = process.env.JWT_AUDIENCE ?? 'avabooking-api';

/**
 * Cached and validated JWT secret - validated once at startup
 */
let cachedJwtSecret: string | null = null;

/**
 * Validate and cache JWT secret at startup
 * Throws if secret is missing or too short
 */
function getValidatedSecret(): string {
  if (cachedJwtSecret !== null) {
    return cachedJwtSecret;
  }

  const secret = process.env.NEXTAUTH_SECRET ?? process.env.JWT_SECRET;
  
  if (!secret) {
    throw new Error('JWT secret is not configured. Set NEXTAUTH_SECRET or JWT_SECRET environment variable.');
  }
  
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT secret must be at least ${MIN_SECRET_LENGTH} characters for security.`);
  }

  cachedJwtSecret = secret;
  return secret;
}

// Validate secret at module load time (startup)
// This ensures misconfiguration is caught immediately, not on first request
try {
  getValidatedSecret();
} catch (error) {
  console.error('[JWT Middleware] Configuration error:', (error as Error).message);
  // Don't throw here to allow graceful degradation in development
  // The error will be thrown on first request attempt
}

/**
 * JWT header structure
 */
interface JwtHeader {
  alg: string;
  typ?: string;
}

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
  iss?: string;
  aud?: string | string[];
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
 * Decode JWT header
 * @param token - JWT token string
 * @returns Decoded header or null if invalid
 */
function decodeJwtHeader(token: string): JwtHeader | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    const headerJson = base64UrlDecode(parts[0]);
    return JSON.parse(headerJson) as JwtHeader;
  } catch {
    return null;
  }
}

/**
 * Validate JWT algorithm
 * Prevents algorithm confusion attacks (alg:none, RS256->HS256 substitution)
 * 
 * @param header - Decoded JWT header
 * @returns Validation result with error if invalid
 */
function validateJwtAlgorithm(header: JwtHeader | null): { valid: boolean; error?: string; errorCode?: string } {
  if (!header) {
    return { valid: false, error: 'Invalid token header', errorCode: 'INVALID_HEADER' };
  }

  const { alg } = header;

  // Reject missing algorithm
  if (!alg || typeof alg !== 'string') {
    return { valid: false, error: 'Token algorithm is missing', errorCode: 'MISSING_ALGORITHM' };
  }

  // Reject 'none' algorithm explicitly (critical security check)
  if (alg.toLowerCase() === 'none') {
    return { valid: false, error: 'Algorithm "none" is not allowed', errorCode: 'ALGORITHM_NONE_NOT_ALLOWED' };
  }

  // Reject algorithms not in whitelist
  if (!ALLOWED_ALGORITHMS.includes(alg as typeof ALLOWED_ALGORITHMS[number])) {
    return { 
      valid: false, 
      error: `Algorithm "${alg}" is not allowed`, 
      errorCode: 'ALGORITHM_NOT_ALLOWED' 
    };
  }

  return { valid: true };
}

/**
 * Validate JWT signature
 * Implements Requirement 5.1: JWT signature validation
 * Includes algorithm validation to prevent algorithm confusion attacks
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

  // Validate algorithm BEFORE checking signature (prevents algorithm confusion)
  const header = decodeJwtHeader(token);
  const algValidation = validateJwtAlgorithm(header);
  if (!algValidation.valid) {
    return false;
  }

  const [headerPart, payload, signature] = parts;
  const data = `${headerPart}.${payload}`;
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
 * Validate JWT issuer claim
 * Prevents token reuse from different systems
 * 
 * @param payload - Decoded JWT payload
 * @param expectedIssuer - Expected issuer value (defaults to JWT_ISSUER)
 * @returns Validation result with error if invalid
 */
export function validateJwtIssuer(
  payload: JwtPayload,
  expectedIssuer: string = JWT_ISSUER
): { valid: boolean; error?: string; errorCode?: string } {
  if (!payload.iss) {
    return { valid: false, error: 'Token issuer (iss) claim is missing', errorCode: 'MISSING_ISSUER' };
  }

  if (payload.iss !== expectedIssuer) {
    return { 
      valid: false, 
      error: 'Token issuer is not trusted', 
      errorCode: 'INVALID_ISSUER' 
    };
  }

  return { valid: true };
}

/**
 * Validate JWT audience claim
 * Prevents token reuse across different applications
 * 
 * @param payload - Decoded JWT payload
 * @param expectedAudience - Expected audience value (defaults to JWT_AUDIENCE)
 * @returns Validation result with error if invalid
 */
export function validateJwtAudience(
  payload: JwtPayload,
  expectedAudience: string = JWT_AUDIENCE
): { valid: boolean; error?: string; errorCode?: string } {
  if (!payload.aud) {
    return { valid: false, error: 'Token audience (aud) claim is missing', errorCode: 'MISSING_AUDIENCE' };
  }

  // Handle both string and array audience claims (per JWT spec)
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  
  if (!audiences.includes(expectedAudience)) {
    return { 
      valid: false, 
      error: 'Token is not intended for this audience', 
      errorCode: 'INVALID_AUDIENCE' 
    };
  }

  return { valid: true };
}

/**
 * Valid user roles
 */
const VALID_ROLES = ['admin', 'staff', 'client'] as const;

/**
 * Validate that a decoded object has the required JwtPayload structure
 * Prevents runtime errors from accessing non-existent properties
 */
function isValidJwtPayload(obj: unknown): obj is JwtPayload {
  if (typeof obj !== 'object' || obj === null) {
    return false;
  }

  const payload = obj as Record<string, unknown>;

  // Required fields with strict type checks
  if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
    return false;
  }
  if (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat)) {
    return false;
  }
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
    return false;
  }
  if (typeof payload.email !== 'string') {
    return false;
  }
  if (typeof payload.role !== 'string' || !VALID_ROLES.includes(payload.role as typeof VALID_ROLES[number])) {
    return false;
  }
  if (typeof payload.tenantId !== 'string' || payload.tenantId.length === 0) {
    return false;
  }
  if (typeof payload.tenantSlug !== 'string') {
    return false;
  }
  if (typeof payload.tenantName !== 'string') {
    return false;
  }

  // Optional fields - validate type if present
  if (payload.firstName !== null && payload.firstName !== undefined && typeof payload.firstName !== 'string') {
    return false;
  }
  if (payload.lastName !== null && payload.lastName !== undefined && typeof payload.lastName !== 'string') {
    return false;
  }
  if (payload.iss !== undefined && typeof payload.iss !== 'string') {
    return false;
  }
  if (payload.aud !== undefined && typeof payload.aud !== 'string' && !Array.isArray(payload.aud)) {
    return false;
  }

  return true;
}

/**
 * Decode JWT payload with runtime validation
 * Returns null if payload structure is invalid
 */
export function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }

    const payloadJson = base64UrlDecode(parts[1]);
    const decoded: unknown = JSON.parse(payloadJson);

    if (!isValidJwtPayload(decoded)) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}

/**
 * Extract and validate JWT from authorization header
 * Implements Requirements 5.1 (signature validation) and 5.2 (expiration validation)
 * Includes algorithm validation to prevent algorithm confusion attacks
 * Validates issuer and audience claims to prevent token reuse across systems
 * 
 * @param req - Next.js API request object
 * @param options - Optional validation options
 * @returns JWT validation result with payload if valid
 */
export function validateJwt(
  req: NextApiRequest,
  options?: { skipIssuerCheck?: boolean; skipAudienceCheck?: boolean }
): JwtValidationResult {
  const token = extractBearerToken(req);
  if (!token) {
    return {
      valid: false,
      error: 'Authorization header is required',
      errorCode: 'MISSING_AUTH_HEADER',
    };
  }

  // Use cached and validated secret (validated at startup)
  let secret: string;
  try {
    secret = getValidatedSecret();
  } catch {
    return {
      valid: false,
      error: 'JWT validation is not configured',
      errorCode: 'CONFIG_ERROR',
    };
  }

  // Validate algorithm first (prevents algorithm confusion attacks)
  const header = decodeJwtHeader(token);
  const algValidation = validateJwtAlgorithm(header);
  if (!algValidation.valid) {
    return {
      valid: false,
      error: algValidation.error ?? 'Invalid algorithm',
      errorCode: algValidation.errorCode ?? 'ALGORITHM_ERROR',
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

  // Validate issuer claim (prevents token reuse from different systems)
  if (!options?.skipIssuerCheck) {
    const issuerValidation = validateJwtIssuer(payload);
    if (!issuerValidation.valid) {
      return {
        valid: false,
        error: issuerValidation.error ?? 'Invalid issuer',
        errorCode: issuerValidation.errorCode ?? 'ISSUER_ERROR',
      };
    }
  }

  // Validate audience claim (prevents token reuse across applications)
  if (!options?.skipAudienceCheck) {
    const audienceValidation = validateJwtAudience(payload);
    if (!audienceValidation.valid) {
      return {
        valid: false,
        error: audienceValidation.error ?? 'Invalid audience',
        errorCode: audienceValidation.errorCode ?? 'AUDIENCE_ERROR',
      };
    }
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
  // Validate JWT once and extract payload
  const result = validateJwt(req);
  
  if (!result.valid || !result.payload) {
    res.status(401).json({
      error: {
        code: result.errorCode ?? 'UNAUTHORIZED',
        message: result.error ?? 'Unauthorized',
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
