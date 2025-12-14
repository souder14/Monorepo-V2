/**
 * JWT Validator Property-Based Tests
 *
 * Property-based tests for JWT validation functionality.
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  JwtValidator,
  findSensitiveFields,
  sanitizeSession,
  SENSITIVE_FIELDS,
} from '../JwtValidator';

// Test secret (must be at least 32 characters)
const TEST_SECRET = 'test-secret-key-that-is-at-least-32-chars-long';
const WRONG_SECRET = 'wrong-secret-key-that-is-at-least-32-chars-long';

/**
 * **Feature: authentication-system, Property 14a: JWT algorithm confusion prevention**
 * **Validates: Requirements 5.1**
 *
 * For any JWT with an unexpected algorithm (none, RS256, etc.), validation SHALL fail
 * to prevent algorithm confusion attacks.
 */
describe('JWT Algorithm Confusion Prevention Property', () => {
  const validator = new JwtValidator(TEST_SECRET);

  // Arbitrary for valid JWT payload data
  const jwtPayloadArb = fc.record({
    sub: fc.uuid(),
    email: fc.emailAddress(),
    firstName: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null }),
    lastName: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null }),
    role: fc.constantFrom('admin', 'staff', 'client') as fc.Arbitrary<'admin' | 'staff' | 'client'>,
    tenantId: fc.uuid(),
    tenantSlug: fc.string({ minLength: 3, maxLength: 30 }).filter(s => /^[a-z0-9-]+$/.test(s)),
    tenantName: fc.string({ minLength: 1, maxLength: 100 }),
  });

  // Helper to create a token with a specific algorithm in header
  function createTokenWithAlgorithm(payload: object, alg: string, includeSignature: boolean = true): string {
    const header = { alg, typ: 'JWT' };
    const headerEncoded = Buffer.from(JSON.stringify(header))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
    const payloadEncoded = Buffer.from(JSON.stringify(payload))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
    
    if (!includeSignature) {
      return `${headerEncoded}.${payloadEncoded}.`;
    }
    
    // Use a fake signature for non-HS256 algorithms
    return `${headerEncoded}.${payloadEncoded}.fakesignature`;
  }

  it('should reject tokens with alg:none (critical security check)', async () => {
    await fc.assert(
      fc.asyncProperty(jwtPayloadArb, async (payload) => {
        const fullPayload = {
          ...payload,
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 3600,
        };

        // Create token with alg:none
        const token = createTokenWithAlgorithm(fullPayload, 'none', false);
        const result = validator.validate(token);

        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('ALGORITHM_NONE_NOT_ALLOWED');
      }),
      { numRuns: 50 }
    );
  });

  it('should reject tokens with alg:None (case variation)', async () => {
    await fc.assert(
      fc.asyncProperty(jwtPayloadArb, async (payload) => {
        const fullPayload = {
          ...payload,
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 3600,
        };

        // Create token with alg:None (uppercase N)
        const token = createTokenWithAlgorithm(fullPayload, 'None', false);
        const result = validator.validate(token);

        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('ALGORITHM_NONE_NOT_ALLOWED');
      }),
      { numRuns: 50 }
    );
  });

  it('should reject tokens with RS256 algorithm (algorithm substitution attack)', async () => {
    await fc.assert(
      fc.asyncProperty(jwtPayloadArb, async (payload) => {
        const fullPayload = {
          ...payload,
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 3600,
        };

        // Create token with RS256 (asymmetric algorithm)
        const token = createTokenWithAlgorithm(fullPayload, 'RS256');
        const result = validator.validate(token);

        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('ALGORITHM_NOT_ALLOWED');
      }),
      { numRuns: 50 }
    );
  });

  it('should reject tokens with arbitrary algorithms', async () => {
    // Arbitrary for disallowed algorithms
    const disallowedAlgArb = fc.constantFrom(
      'RS256', 'RS384', 'RS512',
      'ES256', 'ES384', 'ES512',
      'PS256', 'PS384', 'PS512',
      'HS384', 'HS512',
      'none', 'None', 'NONE', 'nOnE'
    );

    await fc.assert(
      fc.asyncProperty(jwtPayloadArb, disallowedAlgArb, async (payload, alg) => {
        const fullPayload = {
          ...payload,
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 3600,
        };

        const token = createTokenWithAlgorithm(fullPayload, alg, alg.toLowerCase() !== 'none');
        const result = validator.validate(token);

        expect(result.valid).toBe(false);
        // Should be either ALGORITHM_NONE_NOT_ALLOWED or ALGORITHM_NOT_ALLOWED
        expect(['ALGORITHM_NONE_NOT_ALLOWED', 'ALGORITHM_NOT_ALLOWED']).toContain(result.errorCode);
      }),
      { numRuns: 100 }
    );
  });

  it('should accept tokens with HS256 algorithm (allowed)', async () => {
    await fc.assert(
      fc.asyncProperty(jwtPayloadArb, async (payload) => {
        // Create a valid token using the validator (uses HS256)
        const token = validator.createToken(payload, 3600);
        const result = validator.validate(token);

        expect(result.valid).toBe(true);
        expect(result.payload).toBeDefined();
      }),
      { numRuns: 50 }
    );
  });

  it('should reject tokens with missing algorithm', async () => {
    await fc.assert(
      fc.asyncProperty(jwtPayloadArb, async (payload) => {
        const fullPayload = {
          ...payload,
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 3600,
        };

        // Create token with no alg field
        const header = { typ: 'JWT' }; // Missing alg
        const headerEncoded = Buffer.from(JSON.stringify(header))
          .toString('base64')
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=/g, '');
        const payloadEncoded = Buffer.from(JSON.stringify(fullPayload))
          .toString('base64')
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=/g, '');
        
        const token = `${headerEncoded}.${payloadEncoded}.fakesignature`;
        const result = validator.validate(token);

        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('MISSING_ALGORITHM');
      }),
      { numRuns: 50 }
    );
  });
});

/**
 * **Feature: authentication-system, Property 14: JWT signature validation**
 * **Validates: Requirements 5.1**
 *
 * For any JWT with a modified payload or signature, validation SHALL fail
 * and the request SHALL be rejected.
 */
describe('JWT Signature Validation Property', () => {
  const validator = new JwtValidator(TEST_SECRET);
  const wrongValidator = new JwtValidator(WRONG_SECRET);

  // Arbitrary for valid JWT payload data
  const jwtPayloadArb = fc.record({
    sub: fc.uuid(),
    email: fc.emailAddress(),
    firstName: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null }),
    lastName: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null }),
    role: fc.constantFrom('admin', 'staff', 'client') as fc.Arbitrary<'admin' | 'staff' | 'client'>,
    tenantId: fc.uuid(),
    tenantSlug: fc.string({ minLength: 3, maxLength: 30 }).filter(s => /^[a-z0-9-]+$/.test(s)),
    tenantName: fc.string({ minLength: 1, maxLength: 100 }),
  });

  it('should validate tokens signed with the correct secret', async () => {
    await fc.assert(
      fc.asyncProperty(jwtPayloadArb, async (payload) => {
        // Create a valid token
        const token = validator.createToken(payload, 3600);

        // Validate with the same secret
        const result = validator.validate(token);

        // Should be valid
        expect(result.valid).toBe(true);
        expect(result.payload).toBeDefined();
        expect(result.payload?.sub).toBe(payload.sub);
        expect(result.payload?.email).toBe(payload.email);
      }),
      { numRuns: 100 }
    );
  });

  it('should reject tokens signed with a different secret', async () => {
    await fc.assert(
      fc.asyncProperty(jwtPayloadArb, async (payload) => {
        // Create a token with one secret
        const token = validator.createToken(payload, 3600);

        // Validate with a different secret
        const result = wrongValidator.validate(token);

        // Should be invalid due to signature mismatch
        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('INVALID_SIGNATURE');
      }),
      { numRuns: 100 }
    );
  });

  it('should reject tokens with modified payload', async () => {
    await fc.assert(
      fc.asyncProperty(
        jwtPayloadArb,
        fc.string({ minLength: 1, maxLength: 50 }),
        async (payload, modifiedEmail) => {
          // Skip if modified email happens to be the same
          fc.pre(modifiedEmail !== payload.email);

          // Create a valid token
          const token = validator.createToken(payload, 3600);

          // Tamper with the payload by modifying the middle part
          const parts = token.split('.');
          const decodedPayload = JSON.parse(
            Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString()
          );
          decodedPayload.email = modifiedEmail;

          // Re-encode the tampered payload
          const tamperedPayload = Buffer.from(JSON.stringify(decodedPayload))
            .toString('base64')
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=/g, '');

          const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`;

          // Validate the tampered token
          const result = validator.validate(tamperedToken);

          // Should be invalid due to signature mismatch
          expect(result.valid).toBe(false);
          expect(result.errorCode).toBe('INVALID_SIGNATURE');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject tokens with modified signature', async () => {
    await fc.assert(
      fc.asyncProperty(
        jwtPayloadArb,
        fc.string({ minLength: 10, maxLength: 50 }).filter(s => /^[a-zA-Z0-9_-]+$/.test(s)),
        async (payload, randomSignature) => {
          // Create a valid token
          const token = validator.createToken(payload, 3600);

          // Replace the signature with a random string
          const parts = token.split('.');
          const tamperedToken = `${parts[0]}.${parts[1]}.${randomSignature}`;

          // Validate the tampered token
          const result = validator.validate(tamperedToken);

          // Should be invalid due to signature mismatch
          expect(result.valid).toBe(false);
          expect(result.errorCode).toBe('INVALID_SIGNATURE');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject malformed tokens', async () => {
    // Arbitrary for malformed tokens (not 3 parts)
    const malformedTokenArb = fc.oneof(
      fc.string({ minLength: 1, maxLength: 100 }), // Random string
      fc.tuple(fc.string(), fc.string()).map(([a, b]) => `${a}.${b}`), // Only 2 parts
      fc.tuple(fc.string(), fc.string(), fc.string(), fc.string()).map(
        ([a, b, c, d]) => `${a}.${b}.${c}.${d}`
      ), // 4 parts
    );

    await fc.assert(
      fc.asyncProperty(malformedTokenArb, async (malformedToken) => {
        // Validate the malformed token
        const result = validator.validate(malformedToken);

        // Should be invalid
        expect(result.valid).toBe(false);
      }),
      { numRuns: 100 }
    );
  });
});

/**
 * **Feature: authentication-system, Property 15: JWT expiration validation**
 * **Validates: Requirements 5.2**
 *
 * For any JWT with an expiration time in the past, validation SHALL fail
 * and re-authentication SHALL be required.
 */
describe('JWT Expiration Validation Property', () => {
  const validator = new JwtValidator(TEST_SECRET);

  // Arbitrary for valid JWT payload data
  const jwtPayloadArb = fc.record({
    sub: fc.uuid(),
    email: fc.emailAddress(),
    firstName: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null }),
    lastName: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null }),
    role: fc.constantFrom('admin', 'staff', 'client') as fc.Arbitrary<'admin' | 'staff' | 'client'>,
    tenantId: fc.uuid(),
    tenantSlug: fc.string({ minLength: 3, maxLength: 30 }).filter(s => /^[a-z0-9-]+$/.test(s)),
    tenantName: fc.string({ minLength: 1, maxLength: 100 }),
  });

  it('should accept tokens that have not expired', async () => {
    await fc.assert(
      fc.asyncProperty(
        jwtPayloadArb,
        fc.integer({ min: 60, max: 86400 }), // 1 minute to 24 hours
        async (payload, expiresIn) => {
          // Create a token that expires in the future
          const token = validator.createToken(payload, expiresIn);

          // Validate immediately (should not be expired)
          const result = validator.validate(token);

          // Should be valid
          expect(result.valid).toBe(true);
          expect(result.payload).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject tokens that have expired', async () => {
    await fc.assert(
      fc.asyncProperty(
        jwtPayloadArb,
        fc.integer({ min: 1, max: 3600 }), // 1 second to 1 hour in the past
        async (payload, secondsInPast) => {
          // Create a token that expired in the past
          const token = validator.createToken(payload, -secondsInPast);

          // Validate (should be expired)
          const result = validator.validate(token);

          // Should be invalid due to expiration
          expect(result.valid).toBe(false);
          expect(result.errorCode).toBe('TOKEN_EXPIRED');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should correctly identify expiration at boundary', async () => {
    await fc.assert(
      fc.asyncProperty(jwtPayloadArb, async (payload) => {
        // Create a token that expires in 10 seconds
        const token = validator.createToken(payload, 10);

        // Get the current time
        const now = Math.floor(Date.now() / 1000);

        // Validate at current time (should be valid)
        const resultNow = validator.validate(token, now);
        expect(resultNow.valid).toBe(true);

        // Validate at expiration time + 1 second (should be expired)
        const resultExpired = validator.validate(token, now + 11);
        expect(resultExpired.valid).toBe(false);
        expect(resultExpired.errorCode).toBe('TOKEN_EXPIRED');
      }),
      { numRuns: 100 }
    );
  });

  it('should use isExpired method correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        jwtPayloadArb,
        fc.integer({ min: 60, max: 3600 }),
        async (payload, expiresIn) => {
          // Create a token
          const token = validator.createToken(payload, expiresIn);
          const now = Math.floor(Date.now() / 1000);

          // Check expiration at different times
          expect(validator.isExpired(token, now)).toBe(false);
          expect(validator.isExpired(token, now + expiresIn - 1)).toBe(false);
          expect(validator.isExpired(token, now + expiresIn + 1)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * **Feature: authentication-system, Property 22: Session excludes sensitive data**
 * **Validates: Requirements 8.5**
 *
 * For any serialized session object, the data SHALL NOT contain password hashes,
 * reset tokens, or other sensitive authentication data.
 */
describe('Session Excludes Sensitive Data Property', () => {
  // Arbitrary for session-like objects with potential sensitive fields
  const sessionWithSensitiveDataArb = fc.record({
    id: fc.uuid(),
    email: fc.emailAddress(),
    firstName: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null }),
    lastName: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null }),
    role: fc.constantFrom('admin', 'staff', 'client'),
    tenantId: fc.uuid(),
    // Sensitive fields that should be removed
    passwordHash: fc.option(fc.string({ minLength: 60, maxLength: 60 }), { nil: undefined }),
    password: fc.option(fc.string({ minLength: 8, maxLength: 50 }), { nil: undefined }),
    resetToken: fc.option(fc.string({ minLength: 32, maxLength: 64 }), { nil: undefined }),
    accessToken: fc.option(fc.string({ minLength: 20, maxLength: 100 }), { nil: undefined }),
    refreshToken: fc.option(fc.string({ minLength: 20, maxLength: 100 }), { nil: undefined }),
    secret: fc.option(fc.string({ minLength: 10, maxLength: 50 }), { nil: undefined }),
    apiKey: fc.option(fc.string({ minLength: 20, maxLength: 50 }), { nil: undefined }),
    privateKey: fc.option(fc.string({ minLength: 50, maxLength: 200 }), { nil: undefined }),
  });

  it('should detect sensitive fields in objects', async () => {
    await fc.assert(
      fc.asyncProperty(sessionWithSensitiveDataArb, async (session) => {
        const sensitiveFields = findSensitiveFields(session);

        // Check that all sensitive fields present in the session are detected
        for (const field of SENSITIVE_FIELDS) {
          const key = field as keyof typeof session;
          if (session[key] !== undefined && session[key] !== null) {
            expect(sensitiveFields.some(f => f.toLowerCase().includes(field.toLowerCase()))).toBe(true);
          }
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should remove all sensitive fields when sanitizing', async () => {
    await fc.assert(
      fc.asyncProperty(sessionWithSensitiveDataArb, async (session) => {
        const sanitized = sanitizeSession(session);

        // Check that no sensitive fields remain
        const remainingSensitiveFields = findSensitiveFields(sanitized);
        expect(remainingSensitiveFields).toHaveLength(0);

        // Verify non-sensitive fields are preserved
        expect(sanitized.id).toBe(session.id);
        expect(sanitized.email).toBe(session.email);
        expect(sanitized.firstName).toBe(session.firstName);
        expect(sanitized.lastName).toBe(session.lastName);
        expect(sanitized.role).toBe(session.role);
        expect(sanitized.tenantId).toBe(session.tenantId);
      }),
      { numRuns: 100 }
    );
  });

  it('should handle nested objects with sensitive fields', async () => {
    // Arbitrary for nested objects
    const nestedSessionArb = fc.record({
      user: fc.record({
        id: fc.uuid(),
        email: fc.emailAddress(),
        passwordHash: fc.option(fc.string({ minLength: 60, maxLength: 60 }), { nil: undefined }),
      }),
      auth: fc.record({
        accessToken: fc.option(fc.string({ minLength: 20, maxLength: 100 }), { nil: undefined }),
        refreshToken: fc.option(fc.string({ minLength: 20, maxLength: 100 }), { nil: undefined }),
      }),
      tenant: fc.record({
        id: fc.uuid(),
        name: fc.string({ minLength: 1, maxLength: 100 }),
        apiKey: fc.option(fc.string({ minLength: 20, maxLength: 50 }), { nil: undefined }),
      }),
    });

    await fc.assert(
      fc.asyncProperty(nestedSessionArb, async (session) => {
        // Find sensitive fields in nested structure
        const sensitiveFields = findSensitiveFields(session);

        // Should detect sensitive fields in nested objects
        if (session.user.passwordHash !== undefined) {
          expect(sensitiveFields).toContain('passwordHash');
        }
        if (session.auth.accessToken !== undefined) {
          expect(sensitiveFields).toContain('accessToken');
        }
        if (session.auth.refreshToken !== undefined) {
          expect(sensitiveFields).toContain('refreshToken');
        }
        if (session.tenant.apiKey !== undefined) {
          expect(sensitiveFields).toContain('apiKey');
        }

        // Sanitize and verify
        const sanitized = sanitizeSession(session);
        const remainingSensitiveFields = findSensitiveFields(sanitized);
        expect(remainingSensitiveFields).toHaveLength(0);

        // Non-sensitive fields should be preserved
        expect(sanitized.user.id).toBe(session.user.id);
        expect(sanitized.user.email).toBe(session.user.email);
        expect(sanitized.tenant.id).toBe(session.tenant.id);
        expect(sanitized.tenant.name).toBe(session.tenant.name);
      }),
      { numRuns: 100 }
    );
  });

  it('should not modify objects without sensitive fields', async () => {
    // Arbitrary for clean objects
    const cleanSessionArb = fc.record({
      id: fc.uuid(),
      email: fc.emailAddress(),
      firstName: fc.string({ minLength: 1, maxLength: 50 }),
      lastName: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom('admin', 'staff', 'client'),
      tenantId: fc.uuid(),
      tenantSlug: fc.string({ minLength: 3, maxLength: 30 }),
      tenantName: fc.string({ minLength: 1, maxLength: 100 }),
    });

    await fc.assert(
      fc.asyncProperty(cleanSessionArb, async (session) => {
        const sanitized = sanitizeSession(session);

        // All fields should be preserved
        expect(sanitized).toEqual(session);
      }),
      { numRuns: 100 }
    );
  });
});
