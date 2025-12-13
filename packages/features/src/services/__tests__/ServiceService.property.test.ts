import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { ServiceService } from '../ServiceService';
import { ValidationError, ConflictError } from '../../shared/errors';
import type { IServiceRepository, Service, CreateServiceInput, UpdateServiceInput } from '../types';
import type { PrismaClient } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * **Feature: avabooking-architecture, Property 7: Service Required Field Validation**
 * **Validates: Requirements 3.2**
 *
 * For any service creation attempt missing name, duration, or price,
 * or with invalid values (negative duration, negative price),
 * the Service_Service SHALL reject the creation.
 */
describe('Service Required Field Validation Property', () => {
  // Factory to create a mock repository
  const createMockRepository = (): IServiceRepository => ({
    findById: async () => null,
    findByTenant: async () => [],
    findByCategory: async () => [],
    findActive: async () => [],
    create: async (data: CreateServiceInput): Promise<Service> => ({
      id: 'test-id',
      tenantId: data.tenantId,
      name: data.name,
      description: data.description ?? null,
      durationMinutes: data.durationMinutes,
      price: new Decimal(data.price),
      category: data.category ?? 'general',
      color: data.color ?? '#0ea5e9',
      isActive: true,
      requiresDeposit: data.requiresDeposit ?? false,
      depositAmount: new Decimal(data.depositAmount ?? 0),
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    update: async () => { throw new Error('Not implemented'); },
    delete: async () => { throw new Error('Not implemented'); },
  });

  // Mock PrismaClient (not used in validation tests)
  const mockPrisma = {} as PrismaClient;

  // Arbitrary for valid service input
  const validServiceInputArb = fc.record({
    tenantId: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
    durationMinutes: fc.integer({ min: 1, max: 480 }),
    price: fc.float({ min: 0, max: 10000, noNaN: true }),
    description: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
    category: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined }),
  });

  it('should accept valid service creation input', async () => {
    await fc.assert(
      fc.asyncProperty(validServiceInputArb, async (input) => {
        const serviceService = new ServiceService({
          serviceRepo: createMockRepository(),
          prisma: mockPrisma,
        });

        // Act: Create service with valid input
        const result = await serviceService.createService(input);

        // Assert: Should succeed and return service
        expect(result).toBeDefined();
        expect(result.name).toBe(input.name.trim());
        expect(result.durationMinutes).toBe(input.durationMinutes);
      }),
      { numRuns: 100 }
    );
  });

  it('should reject service creation with empty or whitespace-only name', async () => {
    // Arbitrary for whitespace-only strings
    const whitespaceNameArb = fc.stringOf(fc.constantFrom(' ', '\t', '\n', '\r'))
      .filter((s) => s.length === 0 || s.trim().length === 0);

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        whitespaceNameArb,
        fc.integer({ min: 1, max: 480 }),
        fc.float({ min: 0, max: 10000, noNaN: true }),
        async (tenantId, name, durationMinutes, price) => {
          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw ValidationError
          await expect(
            serviceService.createService({
              tenantId,
              name,
              durationMinutes,
              price,
            })
          ).rejects.toThrow(ValidationError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject service creation with zero or negative duration', async () => {
    // Arbitrary for invalid durations (zero or negative)
    const invalidDurationArb = fc.integer({ min: -1000, max: 0 });

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        invalidDurationArb,
        fc.float({ min: 0, max: 10000, noNaN: true }),
        async (tenantId, name, durationMinutes, price) => {
          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw ValidationError
          await expect(
            serviceService.createService({
              tenantId,
              name,
              durationMinutes,
              price,
            })
          ).rejects.toThrow(ValidationError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject service creation with negative price', async () => {
    // Arbitrary for negative prices (using Math.fround for 32-bit float compatibility)
    const negativePriceArb = fc.float({ min: Math.fround(-10000), max: Math.fround(-0.01), noNaN: true });

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.integer({ min: 1, max: 480 }),
        negativePriceArb,
        async (tenantId, name, durationMinutes, price) => {
          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw ValidationError
          await expect(
            serviceService.createService({
              tenantId,
              name,
              durationMinutes,
              price,
            })
          ).rejects.toThrow(ValidationError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject service creation with negative deposit amount', async () => {
    // Arbitrary for negative deposit amounts (using Math.fround for 32-bit float compatibility)
    const negativeDepositArb = fc.float({ min: Math.fround(-10000), max: Math.fround(-0.01), noNaN: true });

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.integer({ min: 1, max: 480 }),
        fc.float({ min: 0, max: 10000, noNaN: true }),
        negativeDepositArb,
        async (tenantId, name, durationMinutes, price, depositAmount) => {
          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Act & Assert: Should throw ValidationError
          await expect(
            serviceService.createService({
              tenantId,
              name,
              durationMinutes,
              price,
              depositAmount,
            })
          ).rejects.toThrow(ValidationError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow zero price (free services)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.integer({ min: 1, max: 480 }),
        async (tenantId, name, durationMinutes) => {
          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(),
            prisma: mockPrisma,
          });

          // Act: Create service with zero price
          const result = await serviceService.createService({
            tenantId,
            name,
            durationMinutes,
            price: 0,
          });

          // Assert: Should succeed
          expect(result).toBeDefined();
          expect(result.price.toNumber()).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: avabooking-architecture, Property 8: Service Deactivation with Future Bookings**
 * **Validates: Requirements 3.3**
 *
 * For any service deactivation attempt where the service has future confirmed bookings,
 * the Service_Service SHALL reject the deactivation.
 */
describe('Service Deactivation with Future Bookings Property', () => {
  // Helper to create a mock service
  const createMockService = (overrides: Partial<Service> = {}): Service => ({
    id: 'test-service-id',
    tenantId: 'test-tenant-id',
    name: 'Test Service',
    description: null,
    durationMinutes: 60,
    price: new Decimal(100),
    category: 'general',
    color: '#0ea5e9',
    isActive: true,
    requiresDeposit: false,
    depositAmount: new Decimal(0),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  // Factory to create a mock repository
  const createMockRepository = (service: Service | null): IServiceRepository => ({
    findById: async () => service,
    findByTenant: async () => service ? [service] : [],
    findByCategory: async () => service ? [service] : [],
    findActive: async () => service && service.isActive ? [service] : [],
    create: async (data: CreateServiceInput): Promise<Service> => ({
      id: 'new-id',
      tenantId: data.tenantId,
      name: data.name,
      description: data.description ?? null,
      durationMinutes: data.durationMinutes,
      price: new Decimal(data.price),
      category: data.category ?? 'general',
      color: data.color ?? '#0ea5e9',
      isActive: true,
      requiresDeposit: data.requiresDeposit ?? false,
      depositAmount: new Decimal(data.depositAmount ?? 0),
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    update: async (id: string, data: UpdateServiceInput): Promise<Service> => ({
      ...service!,
      ...data,
      price: data.price !== undefined ? new Decimal(data.price) : service!.price,
      depositAmount: data.depositAmount !== undefined ? new Decimal(data.depositAmount) : service!.depositAmount,
      isActive: data.isActive ?? service!.isActive,
      updatedAt: new Date(),
    }),
    delete: async () => {},
  });

  // Create mock PrismaClient with configurable booking count
  const createMockPrisma = (futureBookingCount: number): PrismaClient => ({
    booking: {
      count: async () => futureBookingCount,
    },
  } as unknown as PrismaClient);

  // Arbitrary for positive future booking counts
  const futureBookingCountArb = fc.integer({ min: 1, max: 100 });

  // Arbitrary for service IDs
  const serviceIdArb = fc.uuid();

  it('should reject deactivation when service has future confirmed bookings', async () => {
    await fc.assert(
      fc.asyncProperty(
        serviceIdArb,
        futureBookingCountArb,
        async (serviceId, futureBookingCount) => {
          // Arrange: Create an active service with future bookings
          const activeService = createMockService({
            id: serviceId,
            isActive: true,
          });

          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(activeService),
            prisma: createMockPrisma(futureBookingCount),
          });

          // Act & Assert: Attempting to deactivate should throw ConflictError
          await expect(
            serviceService.deactivateService(serviceId)
          ).rejects.toThrow(ConflictError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow deactivation when service has no future confirmed bookings', async () => {
    await fc.assert(
      fc.asyncProperty(serviceIdArb, async (serviceId) => {
        // Arrange: Create an active service with no future bookings
        const activeService = createMockService({
          id: serviceId,
          isActive: true,
        });

        const serviceService = new ServiceService({
          serviceRepo: createMockRepository(activeService),
          prisma: createMockPrisma(0), // No future bookings
        });

        // Act: Deactivate the service
        const result = await serviceService.deactivateService(serviceId);

        // Assert: Should succeed and return deactivated service
        expect(result).toBeDefined();
        expect(result.isActive).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it('should allow deactivation of already inactive service regardless of bookings', async () => {
    await fc.assert(
      fc.asyncProperty(
        serviceIdArb,
        futureBookingCountArb,
        async (serviceId, futureBookingCount) => {
          // Arrange: Create an already inactive service (even with future bookings)
          const inactiveService = createMockService({
            id: serviceId,
            isActive: false,
          });

          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(inactiveService),
            prisma: createMockPrisma(futureBookingCount),
          });

          // Act: Attempt to deactivate (should be a no-op since already inactive)
          const result = await serviceService.updateService(serviceId, { isActive: false });

          // Assert: Should succeed since service is already inactive
          expect(result).toBeDefined();
          expect(result.isActive).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow other updates when service has future bookings (only deactivation blocked)', async () => {
    await fc.assert(
      fc.asyncProperty(
        serviceIdArb,
        futureBookingCountArb,
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.integer({ min: 1, max: 480 }),
        async (serviceId, futureBookingCount, newName, newDuration) => {
          // Arrange: Create an active service with future bookings
          const activeService = createMockService({
            id: serviceId,
            isActive: true,
          });

          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(activeService),
            prisma: createMockPrisma(futureBookingCount),
          });

          // Act: Update non-isActive fields (should succeed)
          const result = await serviceService.updateService(serviceId, {
            name: newName,
            durationMinutes: newDuration,
          });

          // Assert: Should succeed
          expect(result).toBeDefined();
          expect(result.name).toBe(newName.trim());
          expect(result.durationMinutes).toBe(newDuration);
          expect(result.isActive).toBe(true); // Still active
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: avabooking-architecture, Property 9: Active Services Listing**
 * **Validates: Requirements 3.4**
 *
 * For any service listing query for booking purposes, the result SHALL contain
 * only active services and SHALL be sorted by category then name.
 */
describe('Active Services Listing Property', () => {
  // Helper to create a mock service with specific properties
  const createMockService = (overrides: Partial<Service>): Service => ({
    id: 'test-id',
    tenantId: 'test-tenant-id',
    name: 'Test Service',
    description: null,
    durationMinutes: 60,
    price: new Decimal(100),
    category: 'general',
    color: '#0ea5e9',
    isActive: true,
    requiresDeposit: false,
    depositAmount: new Decimal(0),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  // Arbitrary for generating a list of services with mixed active/inactive status
  const serviceArb = fc.record({
    id: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    category: fc.stringOf(fc.constantFrom('a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'), { minLength: 1, maxLength: 10 }),
    isActive: fc.boolean(),
  });

  const servicesListArb = fc.array(serviceArb, { minLength: 0, maxLength: 20 });

  // Factory to create a mock repository that returns filtered/sorted services
  const createMockRepository = (allServices: Service[]): IServiceRepository => ({
    findById: async (id: string) => allServices.find((s) => s.id === id) ?? null,
    findByTenant: async () => allServices,
    findByCategory: async (_tenantId: string, category: string) =>
      allServices.filter((s) => s.category === category),
    findActive: async () =>
      allServices
        .filter((s) => s.isActive)
        .sort((a, b) => {
          const categoryCompare = a.category.localeCompare(b.category);
          if (categoryCompare !== 0) return categoryCompare;
          return a.name.localeCompare(b.name);
        }),
    create: async () => { throw new Error('Not implemented'); },
    update: async () => { throw new Error('Not implemented'); },
    delete: async () => {},
  });

  // Mock PrismaClient (not used in listing tests)
  const mockPrisma = {} as PrismaClient;

  it('should return only active services', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        servicesListArb,
        async (tenantId, serviceInputs) => {
          // Arrange: Create services with mixed active/inactive status
          const allServices = serviceInputs.map((input) =>
            createMockService({
              id: input.id,
              tenantId,
              name: input.name,
              category: input.category,
              isActive: input.isActive,
            })
          );

          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(allServices),
            prisma: mockPrisma,
          });

          // Act: List active services
          const result = await serviceService.listActiveServices(tenantId);

          // Assert: All returned services must be active
          for (const service of result) {
            expect(service.isActive).toBe(true);
          }

          // Assert: Count of active services matches
          const expectedActiveCount = allServices.filter((s) => s.isActive).length;
          expect(result.length).toBe(expectedActiveCount);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return services sorted by category then name', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        servicesListArb,
        async (tenantId, serviceInputs) => {
          // Arrange: Create services (all active for this test)
          const allServices = serviceInputs.map((input) =>
            createMockService({
              id: input.id,
              tenantId,
              name: input.name,
              category: input.category,
              isActive: true, // All active to focus on sorting
            })
          );

          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(allServices),
            prisma: mockPrisma,
          });

          // Act: List active services
          const result = await serviceService.listActiveServices(tenantId);

          // Assert: Services are sorted by category then name
          for (let i = 1; i < result.length; i++) {
            const prev = result[i - 1];
            const curr = result[i];

            const categoryCompare = prev.category.localeCompare(curr.category);
            if (categoryCompare === 0) {
              // Same category: name should be in ascending order
              expect(prev.name.localeCompare(curr.name)).toBeLessThanOrEqual(0);
            } else {
              // Different category: category should be in ascending order
              expect(categoryCompare).toBeLessThan(0);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should exclude inactive services from listing', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        servicesListArb,
        async (tenantId, serviceInputs) => {
          // Arrange: Create services with mixed active/inactive status
          const allServices = serviceInputs.map((input) =>
            createMockService({
              id: input.id,
              tenantId,
              name: input.name,
              category: input.category,
              isActive: input.isActive,
            })
          );

          const inactiveServiceIds = new Set(
            allServices.filter((s) => !s.isActive).map((s) => s.id)
          );

          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(allServices),
            prisma: mockPrisma,
          });

          // Act: List active services
          const result = await serviceService.listActiveServices(tenantId);

          // Assert: No inactive service IDs should be in the result
          for (const service of result) {
            expect(inactiveServiceIds.has(service.id)).toBe(false);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return empty array when no active services exist', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.array(serviceArb, { minLength: 0, maxLength: 10 }),
        async (tenantId, serviceInputs) => {
          // Arrange: Create all services as inactive
          const allServices = serviceInputs.map((input) =>
            createMockService({
              id: input.id,
              tenantId,
              name: input.name,
              category: input.category,
              isActive: false, // All inactive
            })
          );

          const serviceService = new ServiceService({
            serviceRepo: createMockRepository(allServices),
            prisma: mockPrisma,
          });

          // Act: List active services
          const result = await serviceService.listActiveServices(tenantId);

          // Assert: Should return empty array
          expect(result).toEqual([]);
        }
      ),
      { numRuns: 100 }
    );
  });
});
