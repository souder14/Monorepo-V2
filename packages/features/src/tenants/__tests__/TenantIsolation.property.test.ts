import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { TenantScopedRepository } from '../../shared/types';

/**
 * **Feature: avabooking-architecture, Property 13: Tenant Isolation**
 * **Validates: Requirements 5.3**
 *
 * For any data query through a repository, the results SHALL contain
 * only records belonging to the specified tenant_id.
 */

/**
 * Generic tenant-scoped entity for testing
 */
interface TenantScopedEntity {
  id: string;
  tenantId: string;
  name: string;
  createdAt: Date;
}

/**
 * Mock implementation of a tenant-scoped repository
 * This simulates how all tenant-scoped repositories should behave
 */
class MockTenantScopedRepository
  implements TenantScopedRepository<TenantScopedEntity, Omit<TenantScopedEntity, 'id' | 'createdAt'>, Partial<TenantScopedEntity>>
{
  private store: Map<string, TenantScopedEntity> = new Map();

  constructor(initialData: TenantScopedEntity[] = []) {
    for (const entity of initialData) {
      this.store.set(entity.id, entity);
    }
  }

  async findById(id: string): Promise<TenantScopedEntity | null> {
    return this.store.get(id) ?? null;
  }

  async findMany(filter: Record<string, unknown>): Promise<TenantScopedEntity[]> {
    const results: TenantScopedEntity[] = [];
    for (const entity of this.store.values()) {
      let matches = true;
      for (const [key, value] of Object.entries(filter)) {
        if ((entity as unknown as Record<string, unknown>)[key] !== value) {
          matches = false;
          break;
        }
      }
      if (matches) {
        results.push(entity);
      }
    }
    return results;
  }

  /**
   * Find all entities belonging to a specific tenant
   * This is the key method that enforces tenant isolation
   */
  async findByTenant(tenantId: string): Promise<TenantScopedEntity[]> {
    const results: TenantScopedEntity[] = [];
    for (const entity of this.store.values()) {
      if (entity.tenantId === tenantId) {
        results.push(entity);
      }
    }
    return results;
  }

  async create(data: Omit<TenantScopedEntity, 'id' | 'createdAt'>): Promise<TenantScopedEntity> {
    const entity: TenantScopedEntity = {
      id: crypto.randomUUID(),
      ...data,
      createdAt: new Date(),
    };
    this.store.set(entity.id, entity);
    return entity;
  }

  async update(id: string, data: Partial<TenantScopedEntity>): Promise<TenantScopedEntity> {
    const existing = this.store.get(id);
    if (!existing) {
      throw new Error(`Entity ${id} not found`);
    }
    const updated = { ...existing, ...data };
    this.store.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}

describe('Tenant Isolation Property', () => {
  // Arbitrary for generating tenant-scoped entities
  const tenantScopedEntityArb = fc.record({
    id: fc.uuid(),
    tenantId: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 100 }),
    createdAt: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') }),
  });

  // Arbitrary for generating a list of entities across multiple tenants
  const multiTenantDataArb = fc.array(tenantScopedEntityArb, { minLength: 1, maxLength: 50 });

  it('findByTenant should return only records belonging to the specified tenant', async () => {
    await fc.assert(
      fc.asyncProperty(
        multiTenantDataArb,
        fc.uuid(),
        async (entities, queryTenantId) => {
          // Setup: Create repository with multi-tenant data
          const repository = new MockTenantScopedRepository(entities);

          // Act: Query for a specific tenant
          const results = await repository.findByTenant(queryTenantId);

          // Assert: All returned records must belong to the queried tenant
          for (const result of results) {
            expect(result.tenantId).toBe(queryTenantId);
          }

          // Assert: Count should match expected count for this tenant
          const expectedCount = entities.filter((e) => e.tenantId === queryTenantId).length;
          expect(results.length).toBe(expectedCount);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('findByTenant should not return records from other tenants', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate entities for exactly 2 different tenants
        fc.tuple(fc.uuid(), fc.uuid()).filter(([a, b]) => a !== b),
        fc.array(fc.record({
          id: fc.uuid(),
          name: fc.string({ minLength: 1, maxLength: 100 }),
          createdAt: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') }),
        }), { minLength: 1, maxLength: 20 }),
        fc.array(fc.record({
          id: fc.uuid(),
          name: fc.string({ minLength: 1, maxLength: 100 }),
          createdAt: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-01-01') }),
        }), { minLength: 1, maxLength: 20 }),
        async ([tenant1Id, tenant2Id], tenant1Entities, tenant2Entities) => {
          // Setup: Create entities for both tenants
          const allEntities: TenantScopedEntity[] = [
            ...tenant1Entities.map((e) => ({ ...e, tenantId: tenant1Id })),
            ...tenant2Entities.map((e) => ({ ...e, tenantId: tenant2Id })),
          ];
          const repository = new MockTenantScopedRepository(allEntities);

          // Act: Query for tenant1
          const tenant1Results = await repository.findByTenant(tenant1Id);

          // Assert: No results should have tenant2's ID
          for (const result of tenant1Results) {
            expect(result.tenantId).not.toBe(tenant2Id);
          }

          // Assert: All results should have tenant1's ID
          for (const result of tenant1Results) {
            expect(result.tenantId).toBe(tenant1Id);
          }

          // Assert: Count matches tenant1's entities
          expect(tenant1Results.length).toBe(tenant1Entities.length);

          // Act: Query for tenant2
          const tenant2Results = await repository.findByTenant(tenant2Id);

          // Assert: No results should have tenant1's ID
          for (const result of tenant2Results) {
            expect(result.tenantId).not.toBe(tenant1Id);
          }

          // Assert: Count matches tenant2's entities
          expect(tenant2Results.length).toBe(tenant2Entities.length);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('findByTenant should return empty array for non-existent tenant', async () => {
    await fc.assert(
      fc.asyncProperty(
        multiTenantDataArb,
        fc.uuid(),
        async (entities, queryTenantId) => {
          // Filter out any entities that happen to match the query tenant
          const filteredEntities = entities.filter((e) => e.tenantId !== queryTenantId);
          
          // Setup: Create repository without any entities for queryTenantId
          const repository = new MockTenantScopedRepository(filteredEntities);

          // Act: Query for the non-existent tenant
          const results = await repository.findByTenant(queryTenantId);

          // Assert: Should return empty array
          expect(results).toEqual([]);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('findMany with tenantId filter should enforce isolation', async () => {
    await fc.assert(
      fc.asyncProperty(
        multiTenantDataArb,
        fc.uuid(),
        async (entities, queryTenantId) => {
          // Setup: Create repository with multi-tenant data
          const repository = new MockTenantScopedRepository(entities);

          // Act: Query using findMany with tenantId filter
          const results = await repository.findMany({ tenantId: queryTenantId });

          // Assert: All returned records must belong to the queried tenant
          for (const result of results) {
            expect(result.tenantId).toBe(queryTenantId);
          }

          // Assert: Results should match findByTenant
          const findByTenantResults = await repository.findByTenant(queryTenantId);
          expect(results.length).toBe(findByTenantResults.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});
