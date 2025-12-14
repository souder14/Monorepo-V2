/**
 * Tenant Verification Property-Based Tests
 *
 * Property-based tests for multi-tenant access control functionality.
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  verifyUserTenantAccess,
  userBelongsToTenant,
  extractSubdomain,
  extractTenantFromRoute,
  resolveTenantContext,
  TenantAccessDeniedError,
  TenantContextError,
} from '../TenantVerification';
import type { AuthUser } from '../types';
import type { TenantLookupFn, TenantResolutionContext } from '../TenantVerification';

/**
 * Create a mock AuthUser for testing
 */
function createMockAuthUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 'user-id',
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    role: 'client',
    tenantId: 'tenant-id',
    tenantSlug: 'test-tenant',
    tenantName: 'Test Tenant',
    ...overrides,
  };
}

/**
 * **Feature: authentication-system, Property 17: Cross-tenant access denial**
 * **Validates: Requirements 6.2, 6.3**
 *
 * For any user attempting to access resources belonging to a different tenant,
 * the request SHALL be denied with a 403 status.
 */
describe('Cross-Tenant Access Denial Property', () => {
  // Arbitrary for tenant IDs (UUIDs)
  const tenantIdArb = fc.uuid();

  // Arbitrary for user roles
  const roleArb = fc.constantFrom('admin', 'staff', 'client') as fc.Arbitrary<'admin' | 'staff' | 'client'>;

  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for names
  const nameArb = fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null });

  // Arbitrary for tenant slugs
  const tenantSlugArb = fc.string({ minLength: 3, maxLength: 30 })
    .filter(s => /^[a-z0-9-]+$/.test(s));

  // Arbitrary for tenant names
  const tenantNameArb = fc.string({ minLength: 1, maxLength: 100 });

  it('should deny access when user tenant differs from requested tenant', async () => {
    await fc.assert(
      fc.asyncProperty(
        tenantIdArb,
        tenantIdArb,
        validEmailArb,
        roleArb,
        nameArb,
        nameArb,
        tenantSlugArb,
        tenantNameArb,
        async (userTenantId, requestedTenantId, email, role, firstName, lastName, tenantSlug, tenantName) => {
          // Skip if tenant IDs happen to be the same
          fc.pre(userTenantId !== requestedTenantId);

          // Arrange: Create user belonging to userTenantId
          const user = createMockAuthUser({
            tenantId: userTenantId,
            email,
            role,
            firstName,
            lastName,
            tenantSlug,
            tenantName,
          });

          // Act & Assert: Attempting to access requestedTenantId should throw
          expect(() => verifyUserTenantAccess(user, requestedTenantId))
            .toThrow(TenantAccessDeniedError);

          // Verify the error has correct status code (403)
          try {
            verifyUserTenantAccess(user, requestedTenantId);
          } catch (error) {
            expect(error).toBeInstanceOf(TenantAccessDeniedError);
            expect((error as TenantAccessDeniedError).statusCode).toBe(403);
            expect((error as TenantAccessDeniedError).userTenantId).toBe(userTenantId);
            expect((error as TenantAccessDeniedError).requestedTenantId).toBe(requestedTenantId);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow access when user tenant matches requested tenant', async () => {
    await fc.assert(
      fc.asyncProperty(
        tenantIdArb,
        validEmailArb,
        roleArb,
        nameArb,
        nameArb,
        tenantSlugArb,
        tenantNameArb,
        async (tenantId, email, role, firstName, lastName, tenantSlug, tenantName) => {
          // Arrange: Create user belonging to tenantId
          const user = createMockAuthUser({
            tenantId,
            email,
            role,
            firstName,
            lastName,
            tenantSlug,
            tenantName,
          });

          // Act: Verify access to same tenant
          const result = verifyUserTenantAccess(user, tenantId);

          // Assert: Should return true (access allowed)
          expect(result).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return false from userBelongsToTenant for cross-tenant access', async () => {
    await fc.assert(
      fc.asyncProperty(
        tenantIdArb,
        tenantIdArb,
        async (userTenantId, requestedTenantId) => {
          // Skip if tenant IDs happen to be the same
          fc.pre(userTenantId !== requestedTenantId);

          // Arrange: Create user belonging to userTenantId
          const user = createMockAuthUser({ tenantId: userTenantId });

          // Act: Check if user belongs to requestedTenantId
          const result = userBelongsToTenant(user, requestedTenantId);

          // Assert: Should return false
          expect(result).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return true from userBelongsToTenant for same tenant', async () => {
    await fc.assert(
      fc.asyncProperty(
        tenantIdArb,
        async (tenantId) => {
          // Arrange: Create user belonging to tenantId
          const user = createMockAuthUser({ tenantId });

          // Act: Check if user belongs to same tenant
          const result = userBelongsToTenant(user, tenantId);

          // Assert: Should return true
          expect(result).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should deny access regardless of user role', async () => {
    await fc.assert(
      fc.asyncProperty(
        tenantIdArb,
        tenantIdArb,
        roleArb,
        async (userTenantId, requestedTenantId, role) => {
          // Skip if tenant IDs happen to be the same
          fc.pre(userTenantId !== requestedTenantId);

          // Arrange: Create user with any role
          const user = createMockAuthUser({
            tenantId: userTenantId,
            role,
          });

          // Act & Assert: Even admin should be denied cross-tenant access
          expect(() => verifyUserTenantAccess(user, requestedTenantId))
            .toThrow(TenantAccessDeniedError);
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: authentication-system, Property 18: Multi-tenant context resolution**
 * **Validates: Requirements 6.5**
 *
 * For any user with access to multiple tenants, the session SHALL use the tenant
 * determined by the current subdomain or route context.
 */
describe('Multi-Tenant Context Resolution Property', () => {
  // Arbitrary for tenant IDs (UUIDs)
  const tenantIdArb = fc.uuid();

  // Arbitrary for tenant slugs (lowercase alphanumeric with hyphens)
  const tenantSlugArb = fc.string({ minLength: 3, maxLength: 30 })
    .filter(s => /^[a-z][a-z0-9-]*$/.test(s) && !s.endsWith('-'));

  // Arbitrary for subdomains (similar to slugs)
  const subdomainArb = fc.string({ minLength: 3, maxLength: 30 })
    .filter(s => /^[a-z][a-z0-9-]*$/.test(s) && !s.endsWith('-'));

  // Arbitrary for base domains
  const baseDomainArb = fc.constantFrom(
    'avabooking.com',
    'example.com',
    'app.io'
  );

  /**
   * Create a mock tenant lookup function
   */
  function createMockLookupFn(
    tenants: Array<{ id: string; slug: string; subdomain?: string }>
  ): TenantLookupFn {
    return async (identifier) => {
      if (identifier.id) {
        const tenant = tenants.find(t => t.id === identifier.id);
        return tenant ? { id: tenant.id, slug: tenant.slug } : null;
      }
      if (identifier.slug) {
        const tenant = tenants.find(t => t.slug === identifier.slug);
        return tenant ? { id: tenant.id, slug: tenant.slug } : null;
      }
      if (identifier.subdomain) {
        const tenant = tenants.find(t => t.subdomain === identifier.subdomain);
        return tenant ? { id: tenant.id, slug: tenant.slug } : null;
      }
      return null;
    };
  }

  describe('extractSubdomain', () => {
    it('should extract subdomain from hostname', async () => {
      await fc.assert(
        fc.asyncProperty(
          subdomainArb,
          baseDomainArb,
          async (subdomain, baseDomain) => {
            // Arrange: Create hostname with subdomain
            const hostname = `${subdomain}.${baseDomain}`;

            // Act: Extract subdomain
            const result = extractSubdomain(hostname, baseDomain);

            // Assert: Should return the subdomain
            expect(result).toBe(subdomain);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should return null for hostname without subdomain', async () => {
      await fc.assert(
        fc.asyncProperty(
          baseDomainArb,
          async (baseDomain) => {
            // Act: Extract subdomain from base domain only
            const result = extractSubdomain(baseDomain, baseDomain);

            // Assert: Should return null
            expect(result).toBeNull();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should return null for www subdomain', async () => {
      await fc.assert(
        fc.asyncProperty(
          baseDomainArb,
          async (baseDomain) => {
            // Arrange: Create hostname with www subdomain
            const hostname = `www.${baseDomain}`;

            // Act: Extract subdomain
            const result = extractSubdomain(hostname, baseDomain);

            // Assert: Should return null (www is not a tenant subdomain)
            expect(result).toBeNull();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should return null for localhost', async () => {
      await fc.assert(
        fc.asyncProperty(
          baseDomainArb,
          async (baseDomain) => {
            // Act: Extract subdomain from localhost
            const result = extractSubdomain('localhost', baseDomain);

            // Assert: Should return null
            expect(result).toBeNull();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle case-insensitive hostnames', async () => {
      await fc.assert(
        fc.asyncProperty(
          subdomainArb,
          baseDomainArb,
          async (subdomain, baseDomain) => {
            // Arrange: Create hostname with mixed case
            const hostname = `${subdomain.toUpperCase()}.${baseDomain.toUpperCase()}`;

            // Act: Extract subdomain
            const result = extractSubdomain(hostname, baseDomain);

            // Assert: Should return lowercase subdomain
            expect(result).toBe(subdomain.toLowerCase());
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('extractTenantFromRoute', () => {
    it('should extract tenant slug from route path', async () => {
      await fc.assert(
        fc.asyncProperty(
          tenantSlugArb,
          fc.constantFrom('dashboard', 'settings', 'bookings', 'calendar'),
          async (tenantSlug, page) => {
            // Arrange: Create route path with tenant slug
            const path = `/${tenantSlug}/${page}`;

            // Act: Extract tenant from route
            const result = extractTenantFromRoute(path);

            // Assert: Should return the tenant slug
            expect(result).toBe(tenantSlug);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should return null for non-tenant routes', async () => {
      const nonTenantRoutes = [
        '/api/v1/bookings',
        '/auth/login',
        '/login',
        '/signup',
        '/booking/abc123',
        '/_next/static/chunks/main.js',
        '/static/images/logo.png',
      ];

      for (const route of nonTenantRoutes) {
        const result = extractTenantFromRoute(route);
        expect(result).toBeNull();
      }
    });

    it('should handle paths without leading slash', async () => {
      await fc.assert(
        fc.asyncProperty(
          tenantSlugArb,
          async (tenantSlug) => {
            // Arrange: Create path without leading slash
            const path = `${tenantSlug}/dashboard`;

            // Act: Extract tenant from route
            const result = extractTenantFromRoute(path);

            // Assert: Should still return the tenant slug
            expect(result).toBe(tenantSlug);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('resolveTenantContext', () => {
    it('should prioritize subdomain over route slug', async () => {
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          tenantIdArb,
          tenantSlugArb,
          tenantSlugArb,
          subdomainArb,
          async (tenant1Id, tenant2Id, tenant1Slug, tenant2Slug, subdomain) => {
            // Skip if IDs or slugs are the same
            fc.pre(tenant1Id !== tenant2Id);
            fc.pre(tenant1Slug !== tenant2Slug);

            // Arrange: Create two tenants
            const tenants = [
              { id: tenant1Id, slug: tenant1Slug, subdomain },
              { id: tenant2Id, slug: tenant2Slug },
            ];
            const lookupFn = createMockLookupFn(tenants);

            // Context with both subdomain and route slug
            const context: TenantResolutionContext = {
              subdomain,
              routeSlug: tenant2Slug,
            };

            // Act: Resolve tenant context
            const result = await resolveTenantContext(context, lookupFn);

            // Assert: Should use subdomain (higher priority)
            expect(result.tenantId).toBe(tenant1Id);
            expect(result.source).toBe('subdomain');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should fall back to route slug when subdomain not found', async () => {
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          tenantSlugArb,
          subdomainArb,
          async (tenantId, tenantSlug, unknownSubdomain) => {
            // Arrange: Create tenant without subdomain
            const tenants = [{ id: tenantId, slug: tenantSlug }];
            const lookupFn = createMockLookupFn(tenants);

            // Context with unknown subdomain but valid route slug
            const context: TenantResolutionContext = {
              subdomain: unknownSubdomain,
              routeSlug: tenantSlug,
            };

            // Act: Resolve tenant context
            const result = await resolveTenantContext(context, lookupFn);

            // Assert: Should fall back to route slug
            expect(result.tenantId).toBe(tenantId);
            expect(result.source).toBe('route');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should fall back to explicit tenantId when subdomain and route not found', async () => {
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          tenantSlugArb,
          async (tenantId, tenantSlug) => {
            // Arrange: Create tenant
            const tenants = [{ id: tenantId, slug: tenantSlug }];
            const lookupFn = createMockLookupFn(tenants);

            // Context with only explicit tenantId
            const context: TenantResolutionContext = {
              tenantId,
            };

            // Act: Resolve tenant context
            const result = await resolveTenantContext(context, lookupFn);

            // Assert: Should use explicit tenantId
            expect(result.tenantId).toBe(tenantId);
            expect(result.source).toBe('explicit');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should throw TenantContextError when tenant cannot be resolved', async () => {
      await fc.assert(
        fc.asyncProperty(
          subdomainArb,
          tenantSlugArb,
          tenantIdArb,
          async (unknownSubdomain, unknownSlug, unknownId) => {
            // Arrange: Empty tenant list
            const lookupFn = createMockLookupFn([]);

            // Context with all unknown identifiers
            const context: TenantResolutionContext = {
              subdomain: unknownSubdomain,
              routeSlug: unknownSlug,
              tenantId: unknownId,
            };

            // Act & Assert: Should throw TenantContextError
            await expect(resolveTenantContext(context, lookupFn))
              .rejects.toThrow(TenantContextError);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should resolve correct tenant from subdomain', async () => {
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          tenantSlugArb,
          subdomainArb,
          async (tenantId, tenantSlug, subdomain) => {
            // Arrange: Create tenant with subdomain
            const tenants = [{ id: tenantId, slug: tenantSlug, subdomain }];
            const lookupFn = createMockLookupFn(tenants);

            // Context with subdomain only
            const context: TenantResolutionContext = {
              subdomain,
            };

            // Act: Resolve tenant context
            const result = await resolveTenantContext(context, lookupFn);

            // Assert: Should resolve to correct tenant
            expect(result.tenantId).toBe(tenantId);
            expect(result.tenantSlug).toBe(tenantSlug);
            expect(result.source).toBe('subdomain');
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
