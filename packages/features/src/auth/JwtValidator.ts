/**
 * JWT Validation Utilities
 *
 * Provides JWT signature validation and expiration checking.
 * Implements Requirements 5.1 (signature validation) and 5.2 (expiration validation).
 * 
 * SECURITY NOTE: This implementation validates the algorithm header to prevent
 * algorithm confusion attacks (e.g., alg:none, RS256->HS256 substitution).
 * Consider migrating to the 'jose' library for production use.
 */

import { createHmac, timingSafeEqual } from 'crypto';
import { ErrorWithCode } from '../shared/errors';

/**
 * Allowed JWT algorithms - explicitly whitelist to prevent algorithm confusion attacks
 */
const ALLOWED_ALGORITHMS = ['HS256'] as const;
type AllowedAlgorithm = typeof ALLOWED_ALGORITHMS[number];

/**
 * JWT header structure
 */
interface JwtHeader {
  alg: string;
  typ?: string;
}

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
 * Includes algorithm validation to prevent algorithm confusion attacks.
 */
export class JwtValidator {
  private readonly allowedAlgorithms: readonly string[];

  constructor(
    private readonly secret: string,
    options?: { allowedAlgorithms?: readonly string[] }
  ) {
    if (!secret || secret.length < 32) {
      throw new JwtValidationError(
        'JWT secret must be at least 32 characters',
        'INVALID_SECRET',
        500
      );
    }
    this.allowedAlgorithms = options?.allowedAlgorithms ?? ALLOWED_ALGORITHMS;
  }

  /**
   * Decode and validate JWT header
   * @param token - JWT token string
   * @returns Decoded header
   * @throws JwtValidationError if header is invalid or algorithm not allowed
   */
  private decodeHeader(token: string): JwtHeader {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new JwtValidationError(
        'Invalid token format',
        'INVALID_FORMAT',
        401
      );
    }

    try {
      const headerJson = base64UrlDecode(parts[0]);
      const header = JSON.parse(headerJson) as JwtHeader;
      
      if (!header || typeof header !== 'object') {
        throw new JwtValidationError(
          'Invalid token header',
          'INVALID_HEADER',
          401
        );
      }

      return header;
    } catch (err) {
      if (err instanceof JwtValidationError) {
        throw err;
      }
      throw new JwtValidationError(
        'Failed to decode token header',
        'INVALID_HEADER',
        401
      );
    }
  }

  /**
   * Validate the algorithm in the JWT header
   * Prevents algorithm confusion attacks (alg:none, RS256->HS256 substitution)
   * 
   * @param header - Decoded JWT header
   * @throws JwtValidationError if algorithm is not allowed
   */
  private validateAlgorithm(header: JwtHeader): void {
    const { alg } = header;

    // Reject missing algorithm
    if (!alg || typeof alg !== 'string') {
      throw new JwtValidationError(
        'Token algorithm is missing',
        'MISSING_ALGORITHM',
        401
      );
    }

    // Reject 'none' algorithm explicitly (critical security check)
    if (alg.toLowerCase() === 'none') {
      throw new JwtValidationError(
        'Algorithm "none" is not allowed',
        'ALGORITHM_NONE_NOT_ALLOWED',
        401
      );
    }

    // Reject algorithms not in whitelist
    if (!this.allowedAlgorithms.includes(alg)) {
      throw new JwtValidationError(
        `Algorithm "${alg}" is not allowed. Allowed: ${this.allowedAlgorithms.join(', ')}`,
        'ALGORITHM_NOT_ALLOWED',
        401
      );
    }
  }

  /**
   * Validate JWT signature
   * @param token - JWT token string
   * @returns True if signature is valid
   * @throws JwtValidationError if token format is invalid or algorithm not allowed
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

    // Validate algorithm BEFORE checking signature (prevents algorithm confusion)
    const header = this.decodeHeader(token);
    this.validateAlgorithm(header);

    const [headerPart, payload, signature] = parts;
    const data = `${headerPart}.${payload}`;
    const expectedSignature = createSignature(data, this.secret);

    // Use timing-safe comparison to prevent timing attacks
    try {
      const sigBuffer = Buffer.from(signature, 'base64url');
      const expectedBuffer = Buffer.from(expectedSignature, 'base64url');
      
      // Normalize buffer lengths for timing-safe comparison
      let a = sigBuffer;
      let b = expectedBuffer;
      if (a.length !== b.length) {
        if (a.length > b.length) {
          b = Buffer.concat([b, Buffer.alloc(a.length - b.length).fill(0)]);
        } else {
          a = Buffer.concat([a, Buffer.alloc(b.length - a.length).fill(0)]);
        }
      }
      
      return timingSafeEqual(a, b);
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
 * @param visited - WeakMap to track visited objects and their sanitized versions
 * @returns Sanitized copy of the object
 */
export function sanitizeSession<T>(obj: T, visited: WeakMap<object, unknown> = new WeakMap()): T {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }

  // Check if we've already sanitized this object (handle circular references)
  if (visited.has(obj as object)) {
    return visited.get(obj as object) as T;
  }

  if (Array.isArray(obj)) {
    // Create sanitized array placeholder and cache it BEFORE recursion
    const sanitizedArray: unknown[] = [];
    visited.set(obj as object, sanitizedArray);

    // Recursively sanitize each element
    obj.forEach(item => {
      sanitizedArray.push(sanitizeSession(item, visited));
    });

    return sanitizedArray as unknown as T;
  }

  // Handle objects: Create sanitized object placeholder and cache it BEFORE recursion
  const result = {} as Record<string, unknown>;
  visited.set(obj as object, result);
  
  // Iterate over keys (using Object.entries handles own enumerable properties)
  for (const [key, value] of Object.entries(obj)) {
    // Remove sensitive fields
    if (SENSITIVE_FIELDS.some(field => 
      key.toLowerCase().includes(field.toLowerCase())
    )) {
      continue;
    }

    // Recursively sanitize nested objects or arrays
    result[key] = sanitizeSession(value, visited);
  }

  return result as T;
}

