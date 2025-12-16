import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { TenantService } from '../TenantService';
import type { ITenantRepository, Tenant } from '../types';

/**
 * **Feature: avabooking-architecture, Property 12: Tenant Resolution**
 * **Validates: Requirements 5.2**
 *
 * For any request with a subdomain or slug parameter, the Tenant_Service
 * SHALL resolve to the correct tenant or return null if not found.
 */
describe('Tenant Resolution Property', () => {
  // Factory to create a mock repository with a given tenant store
  const createMockRepository = (tenantStore: Map<string, Tenant>): ITenantRepository => ({
    findById: async (id: string) => tenantStore.get(id) ?? null,
    findBySlug: async (slug: string) => {
      for (const tenant of tenantStore.values()) {
        if (tenant.slug === slug) return tenant;
      }
      return null;
    },
    findBySubdomain: async (subdomain: string) => {
      for (const tenant of tenantStore.values()) {
        if (tenant.subdomain === subdomain) return tenant;
      }
      return null;
    },
    create: async () => { throw new Error('Not implemented'); },
    update: async () => { throw new Error('Not implemented'); },
    updatePhoneNumber: async () => { throw new Error('Not implemented'); },
    markPhoneVerified: async () => { throw new Error('Not implemented'); },
    updateDepositPreference: async () => { throw new Error('Not implemented'); },
    markOnboardingComplete: async () => { throw new Error('Not implemented'); },
  });

  // Arbitrary for generating valid tenant data
  const tenantArb = fc.record({
    id: fc.uuid(),
    slug: fc.string({ minLength: 3, maxLength: 50 })
      .filter((s) => /^[a-z0-9-]+$/.test(s)),
    businessName: fc.string({ minLength: 1, maxLength: 100 }),
    subdomain: fc.string({ minLength: 3, maxLength: 50 })
      .filter((s) => /^[a-z0-9-]+$/.test(s)),
    isActive: fc.boolean(),
    settings: fc.constant({}),
    aiConfig: fc.constant({}),
    aiCredits: fc.integer({ min: 0, max: 10000 }),
    // Onboarding fields
    onboardingCompleted: fc.boolean(),
    onboardingCompletedAt: fc.option(fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') }), { nil: null }),
    phoneNumber: fc.option(fc.string({ minLength: 10, maxLength: 15 }), { nil: null }),
    phoneVerified: fc.boolean(),
    depositEnabled: fc.boolean(),
    createdAt: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') }),
    updatedAt: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') }),
  });

  it('should resolve tenant by subdomain when subdomain exists', async () => {
    await fc.assert(
      fc.asyncProperty(tenantArb, async (tenant) => {
        // Setup: Create fresh store and service for each test
        const tenantStore = new Map<string, Tenant>();
        tenantStore.set(tenant.id, tenant);
        const tenantService = new TenantService({ tenantRepo: createMockRepository(tenantStore) });

        // Act: Resolve by subdomain
        const resolved = await tenantService.resolveTenant({
          subdomain: tenant.subdomain,
        });

        // Assert: Should return the correct tenant
        expect(resolved).not.toBeNull();
        expect(resolved?.id).toBe(tenant.id);
        expect(resolved?.subdomain).toBe(tenant.subdomain);
      }),
      { numRuns: 100 }
    );
  });

  it('should resolve tenant by slug when slug exists', async () => {
    await fc.assert(
      fc.asyncProperty(tenantArb, async (tenant) => {
        // Setup: Create fresh store and service for each test
        const tenantStore = new Map<string, Tenant>();
        tenantStore.set(tenant.id, tenant);
        const tenantService = new TenantService({ tenantRepo: createMockRepository(tenantStore) });

        // Act: Resolve by slug
        const resolved = await tenantService.resolveTenant({
          slug: tenant.slug,
        });

        // Assert: Should return the correct tenant
        expect(resolved).not.toBeNull();
        expect(resolved?.id).toBe(tenant.id);
        expect(resolved?.slug).toBe(tenant.slug);
      }),
      { numRuns: 100 }
    );
  });

  it('should return null when neither subdomain nor slug exists', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 3, maxLength: 50 }).filter((s) => /^[a-z0-9-]+$/.test(s)),
        fc.string({ minLength: 3, maxLength: 50 }).filter((s) => /^[a-z0-9-]+$/.test(s)),
        async (subdomain, slug) => {
          // Setup: Empty store (no tenants)
          const tenantStore = new Map<string, Tenant>();
          const tenantService = new TenantService({ tenantRepo: createMockRepository(tenantStore) });

          // Act: Try to resolve with non-existent identifiers
          const resolved = await tenantService.resolveTenant({ subdomain, slug });

          // Assert: Should return null
          expect(resolved).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should prioritize subdomain over slug when both are provided', async () => {
    await fc.assert(
      fc.asyncProperty(
        tenantArb,
        tenantArb,
        async (tenant1, tenant2) => {
          // Ensure tenants have different identifiers to make the test meaningful
          if (tenant1.id === tenant2.id || 
              tenant1.subdomain === tenant2.subdomain || 
              tenant1.slug === tenant2.slug) {
            return; // Skip this case - precondition not met
          }

          // Setup: Create fresh store with both tenants
          const tenantStore = new Map<string, Tenant>();
          tenantStore.set(tenant1.id, tenant1);
          tenantStore.set(tenant2.id, tenant2);
          const tenantService = new TenantService({ tenantRepo: createMockRepository(tenantStore) });

          // Act: Resolve with tenant1's subdomain and tenant2's slug
          const resolved = await tenantService.resolveTenant({
            subdomain: tenant1.subdomain,
            slug: tenant2.slug,
          });

          // Assert: Should return tenant1 (subdomain takes priority)
          expect(resolved).not.toBeNull();
          expect(resolved?.id).toBe(tenant1.id);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should fall back to slug when subdomain is not found', async () => {
    await fc.assert(
      fc.asyncProperty(
        tenantArb,
        fc.string({ minLength: 3, maxLength: 50 }).filter((s) => /^[a-z0-9-]+$/.test(s)),
        async (tenant, nonExistentSubdomain) => {
          // Ensure the non-existent subdomain is different from tenant's subdomain
          if (nonExistentSubdomain === tenant.subdomain) {
            return; // Skip this case - precondition not met
          }

          // Setup: Create fresh store with the tenant
          const tenantStore = new Map<string, Tenant>();
          tenantStore.set(tenant.id, tenant);
          const tenantService = new TenantService({ tenantRepo: createMockRepository(tenantStore) });

          // Act: Resolve with non-existent subdomain but valid slug
          const resolved = await tenantService.resolveTenant({
            subdomain: nonExistentSubdomain,
            slug: tenant.slug,
          });

          // Assert: Should fall back to slug and return the tenant
          expect(resolved).not.toBeNull();
          expect(resolved?.id).toBe(tenant.id);
          expect(resolved?.slug).toBe(tenant.slug);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return null when context is empty', async () => {
    const tenantStore = new Map<string, Tenant>();
    const tenantService = new TenantService({ tenantRepo: createMockRepository(tenantStore) });

    // Act: Resolve with empty context
    const resolved = await tenantService.resolveTenant({});

    // Assert: Should return null
    expect(resolved).toBeNull();
  });
});
