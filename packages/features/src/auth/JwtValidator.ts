/**
 * JWT Validation Utilities
 *
 * Provides JWT signature validation and expiration checking.
 * Implements Requirements 5.1 (signature validation) and 5.2 (expiration validation).
 */

import { createHmac, timingSafeEqual } from 'crypto';
import { ErrorWithCode } from '../shared/errors';

/**
 * JWT validation error class
 */
export class JwtValidationError extends ErrorWithCode {
  constructor(message: string, code: string, statusCode: number = 401) {
    super(message, `JWT_${code}`, statusCode);
    this.name = 'JwtValidationError';
  }
}

/**
 * Decoded JWT payload structure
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
 * JWT validation result
 */
export interface JwtValidationResult {
  valid: boolean;
  payload?: JwtPayload;
  error?: string;
  errorCode?: string;
}

/**
 * Base64URL encode a string
 */
function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/**
 * Base64URL decode a string
 */
function base64UrlDecode(str: string): string {
  // Add padding if needed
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
 * JWT Validator class
 * 
 * Validates JWT tokens for signature integrity and expiration.
 */
export class JwtValidator {
  constructor(private readonly secret: string) {
    if (!secret || secret.length < 32) {
      throw new JwtValidationError(
        'JWT secret must be at least 32 characters',
        'INVALID_SECRET',
        500
      );
    }
  }

  /**
   * Validate JWT signature
   * @param token - JWT token string
   * @returns True if signature is valid
   * @throws JwtValidationError if token format is invalid
   */
  validateSignature(token: string): boolean {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new JwtValidationError(
        'Invalid token format',
        'INVALID_FORMAT',
        401
      );
    }

    const [header, payload, signature] = parts;
    const data = `${header}.${payload}`;
    const expectedSignature = createSignature(data, this.secret);

    // Use timing-safe comparison to prevent timing attacks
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
   * @param token - JWT token string
   * @param currentTime - Optional current time for testing (defaults to Date.now())
   * @returns True if token is expired
   */
  isExpired(token: string, currentTime?: number): boolean {
    const payload = this.decodePayload(token);
    if (!payload || typeof payload.exp !== 'number') {
      return true;
    }

    const now = currentTime ?? Math.floor(Date.now() / 1000);
    return payload.exp < now;
  }

  /**
   * Decode JWT payload without validation
   * @param token - JWT token string
   * @returns Decoded payload or null if invalid
   */
  decodePayload(token: string): JwtPayload | null {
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
   * Fully validate a JWT token (signature + expiration)
   * @param token - JWT token string
   * @param currentTime - Optional current time for testing
   * @returns Validation result with payload if valid
   */
  validate(token: string, currentTime?: number): JwtValidationResult {
    // Check token format
    if (!token || typeof token !== 'string') {
      return {
        valid: false,
        error: 'Token is required',
        errorCode: 'MISSING_TOKEN',
      };
    }

    // Validate signature (Requirement 5.1)
    try {
      if (!this.validateSignature(token)) {
        return {
          valid: false,
          error: 'Invalid token signature',
          errorCode: 'INVALID_SIGNATURE',
        };
      }
    } catch (err) {
      if (err instanceof JwtValidationError) {
        return {
          valid: false,
          error: err.message,
          errorCode: err.code.replace('JWT_', ''),
        };
      }
      return {
        valid: false,
        error: 'Token validation failed',
        errorCode: 'VALIDATION_ERROR',
      };
    }

    // Check expiration (Requirement 5.2)
    if (this.isExpired(token, currentTime)) {
      return {
        valid: false,
        error: 'Token has expired',
        errorCode: 'TOKEN_EXPIRED',
      };
    }

    // Decode and return payload
    const payload = this.decodePayload(token);
    if (!payload) {
      return {
        valid: false,
        error: 'Failed to decode token payload',
        errorCode: 'DECODE_ERROR',
      };
    }

    return {
      valid: true,
      payload,
    };
  }

  /**
   * Create a JWT token (for testing purposes)
   * @param payload - Token payload
   * @param expiresIn - Expiration time in seconds from now
   * @returns JWT token string
   */
  createToken(payload: Partial<JwtPayload>, expiresIn: number = 3600): string {
    const now = Math.floor(Date.now() / 1000);
    const fullPayload: JwtPayload = {
      sub: payload.sub ?? '',
      iat: now,
      exp: now + expiresIn,
      email: payload.email ?? '',
      firstName: payload.firstName ?? null,
      lastName: payload.lastName ?? null,
      role: payload.role ?? 'client',
      tenantId: payload.tenantId ?? '',
      tenantSlug: payload.tenantSlug ?? '',
      tenantName: payload.tenantName ?? '',
      ...payload,
    };

    const header = { alg: 'HS256', typ: 'JWT' };
    const headerEncoded = base64UrlEncode(JSON.stringify(header));
    const payloadEncoded = base64UrlEncode(JSON.stringify(fullPayload));
    const data = `${headerEncoded}.${payloadEncoded}`;
    const signature = createSignature(data, this.secret);

    return `${data}.${signature}`;
  }
}

/**
 * Sensitive fields that should never appear in serialized sessions
 */
export const SENSITIVE_FIELDS = [
  'passwordHash',
  'password',
  'resetToken',
  'accessToken',
  'refreshToken',
  'secret',
  'apiKey',
  'privateKey',
] as const;

/**
 * Check if an object contains any sensitive fields
 * @param obj - Object to check
 * @returns Array of sensitive field names found
 */
export function findSensitiveFields(obj: unknown): string[] {
  if (!obj || typeof obj !== 'object') {
    return [];
  }

  const found: string[] = [];
  const stack: unknown[] = [obj];
  const visited = new WeakSet<object>();

  while (stack.length > 0) {
    const current = stack.pop();
    
    if (!current || typeof current !== 'object') {
      continue;
    }

    // Avoid circular references
    if (visited.has(current as object)) {
      continue;
    }
    visited.add(current as object);

    for (const [key, value] of Object.entries(current)) {
      // Check if key is a sensitive field
      if (SENSITIVE_FIELDS.some(field => 
        key.toLowerCase().includes(field.toLowerCase())
      )) {
        found.push(key);
      }

      // Recursively check nested objects
      if (value && typeof value === 'object') {
        stack.push(value);
      }
    }
  }

  return found;
}

/**
 * Sanitize an object by removing sensitive fields
 * @param obj - Object to sanitize
 * @returns Sanitized copy of the object
 */
export function sanitizeSession<T extends object>(obj: T): T {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }

  const result = { ...obj } as Record<string, unknown>;
  
  for (const key of Object.keys(result)) {
    // Remove sensitive fields
    if (SENSITIVE_FIELDS.some(field => 
      key.toLowerCase().includes(field.toLowerCase())
    )) {
      delete result[key];
      continue;
    }

    // Recursively sanitize nested objects
    const value = result[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      result[key] = sanitizeSession(value as object);
    }
  }

  return result as T;
}
