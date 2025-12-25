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
    updateSettings: async () => { throw new Error('Not implemented'); },
  });

  // Arbitrary for generating valid tenant data with logical consistency constraints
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
    // Onboarding fields with logical consistency
    onboardingCompleted: fc.boolean(),
    phoneNumber: fc.option(fc.string({ minLength: 10, maxLength: 15 }), { nil: null }),
    depositEnabled: fc.boolean(),
    createdAt: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') }),
    updatedAt: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') }),
  }).chain((base) => {
    // Constraint: onboardingCompletedAt must be non-null IFF onboardingCompleted is true
    const onboardingCompletedAt = base.onboardingCompleted
      ? fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') })
      : fc.constant(null);
    
    // Constraint: phoneVerified must be false if phoneNumber is null
    const phoneVerified = base.phoneNumber === null
      ? fc.constant(false)
      : fc.boolean();
    
    return fc.tuple(onboardingCompletedAt, phoneVerified).map(([completedAt, verified]) => ({
      ...base,
      onboardingCompletedAt: completedAt,
      phoneVerified: verified,
    }));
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

/**
 * **Feature: Test Data Consistency**
 * **Validates: Logical consistency between related fields in test data**
 *
 * Ensures that the test data generator produces logically consistent values
 * for related fields to prevent invalid test scenarios.
 */
describe('Tenant Test Data Consistency Property', () => {
  // Use the same tenantArb from above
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
    // Onboarding fields with logical consistency
    onboardingCompleted: fc.boolean(),
    phoneNumber: fc.option(fc.string({ minLength: 10, maxLength: 15 }), { nil: null }),
    depositEnabled: fc.boolean(),
    createdAt: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') }),
    updatedAt: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') }),
  }).chain((base) => {
    // Constraint: onboardingCompletedAt must be non-null IFF onboardingCompleted is true
    const onboardingCompletedAt = base.onboardingCompleted
      ? fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') })
      : fc.constant(null);
    
    // Constraint: phoneVerified must be false if phoneNumber is null
    const phoneVerified = base.phoneNumber === null
      ? fc.constant(false)
      : fc.boolean();
    
    return fc.tuple(onboardingCompletedAt, phoneVerified).map(([completedAt, verified]) => ({
      ...base,
      onboardingCompletedAt: completedAt,
      phoneVerified: verified,
    }));
  });

  it('should ensure onboardingCompletedAt is non-null when onboardingCompleted is true', () => {
    fc.assert(
      fc.property(tenantArb, (tenant) => {
        if (tenant.onboardingCompleted) {
          // When onboarding is completed, the timestamp must be set
          expect(tenant.onboardingCompletedAt).not.toBeNull();
        }
      }),
      { numRuns: 1000 }
    );
  });

  it('should ensure onboardingCompletedAt is null when onboardingCompleted is false', () => {
    fc.assert(
      fc.property(tenantArb, (tenant) => {
        if (!tenant.onboardingCompleted) {
          // When onboarding is not completed, the timestamp must be null
          expect(tenant.onboardingCompletedAt).toBeNull();
        }
      }),
      { numRuns: 1000 }
    );
  });

  it('should ensure phoneVerified is false when phoneNumber is null', () => {
    fc.assert(
      fc.property(tenantArb, (tenant) => {
        if (tenant.phoneNumber === null) {
          // Cannot verify a phone number that doesn't exist
          expect(tenant.phoneVerified).toBe(false);
        }
      }),
      { numRuns: 1000 }
    );
  });

  it('should allow phoneVerified to be either true or false when phoneNumber exists', () => {
    const tenantsWithPhone: Tenant[] = [];
    
    fc.assert(
      fc.property(tenantArb, (tenant) => {
        if (tenant.phoneNumber !== null) {
          tenantsWithPhone.push(tenant);
        }
        return true;
      }),
      { numRuns: 1000 }
    );

    // Verify we generated tenants with phones
    expect(tenantsWithPhone.length).toBeGreaterThan(0);
    
    // Verify we have both verified and unverified phones
    const hasVerified = tenantsWithPhone.some(t => t.phoneVerified === true);
    const hasUnverified = tenantsWithPhone.some(t => t.phoneVerified === false);
    
    expect(hasVerified).toBe(true);
    expect(hasUnverified).toBe(true);
  });
});
