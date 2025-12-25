/**
 * OnboardingService Network Error Property Tests
 *
 * Property-based tests for network error handling and retry behavior.
 * **Feature: chat-onboarding, Property 22: Network error shows retry**
 * **Validates: Requirements 7.4**
 */

import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import { OnboardingService } from '../OnboardingService';
import type {
  ILLMProvider,
  OnboardingServiceDeps,
  ParseResult,
} from '../OnboardingService';
import type { IOnboardingRepository, OnboardingStep } from '../types';
import type { ITenantRepository, Tenant } from '../../tenants/types';
import type { IServiceRepository, Service, CreateServiceInput } from '../../services/types';
import type { IStaffRepository, Staff, CreateStaffInput, UpsertDefaultStaffInput, WorkingHours } from '../../staff/types';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * Type guard to check if a ParseResult is an error result
 */
function isErrorResult<T>(result: ParseResult<T>): result is { success: false; error: string } {
  return result.success === false;
}

/**
 * Network error types that can occur
 */
const NETWORK_ERROR_TYPES = [
  'ECONNREFUSED',
  'ETIMEDOUT',
  'ENOTFOUND',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
] as const;

/**
 * Create a network-like error
 */
const createNetworkError = (type: string, message: string): Error => {
  const error = new Error(message);
  (error as any).code = type;
  return error;
};

/**
 * Create a mock LLM provider that simulates network errors
 */
const createNetworkFailingLLMProvider = (errorType: string = 'ETIMEDOUT'): ILLMProvider => ({
  parseSchedule: vi.fn().mockRejectedValue(
    createNetworkError(errorType, `Network error: ${errorType}`)
  ),
  parseServices: vi.fn().mockRejectedValue(
    createNetworkError(errorType, `Network error: ${errorType}`)
  ),
});

/**
 * Create a mock onboarding repository for testing
 */
const createMockOnboardingRepository = (): IOnboardingRepository => ({
  saveSession: vi.fn().mockResolvedValue({
    id: 'session-1',
    tenantId: 'tenant-1',
    currentStep: 'WELCOME' as OnboardingStep,
    messages: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
  loadSession: vi.fn().mockResolvedValue(null),
  updateStep: vi.fn().mockImplementation(async (tenantId: string, step: OnboardingStep) => ({
    id: 'session-1',
    tenantId,
    currentStep: step,
    messages: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  })),
  updateMessages: vi.fn().mockResolvedValue({
    id: 'session-1',
    tenantId: 'tenant-1',
    currentStep: 'WELCOME' as OnboardingStep,
    messages: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
  markComplete: vi.fn().mockImplementation(async (tenantId: string) => ({
    id: 'session-1',
    tenantId,
    currentStep: 'COMPLETE' as OnboardingStep,
    messages: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  })),
});

/**
 * Create a mock tenant for testing
 */
const createMockTenant = (overrides: Partial<Tenant> = {}): Tenant => ({
  id: 'tenant-1',
  slug: 'test-tenant',
  businessName: 'Test Business',
  subdomain: 'test',
  isActive: true,
  settings: {},
  aiConfig: {},
  aiCredits: 0,
  onboardingCompleted: false,
  onboardingCompletedAt: null,
  phoneNumber: null,
  phoneVerified: false,
  depositEnabled: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

/**
 * Create a mock tenant repository for testing
 */
const createMockTenantRepository = (tenant: Tenant = createMockTenant()): ITenantRepository => ({
  findById: vi.fn().mockResolvedValue(tenant),
  findBySlug: vi.fn().mockResolvedValue(tenant),
  findBySubdomain: vi.fn().mockResolvedValue(tenant),
  create: vi.fn().mockResolvedValue(tenant),
  update: vi.fn().mockResolvedValue(tenant),
  updatePhoneNumber: vi.fn().mockImplementation(async (id: string, phoneNumber: string) => ({
    ...tenant,
    phoneNumber,
  })),
  markPhoneVerified: vi.fn().mockImplementation(async () => ({
    ...tenant,
    phoneVerified: true,
  })),
  updateDepositPreference: vi.fn().mockImplementation(async (id: string, enabled: boolean) => ({
    ...tenant,
    depositEnabled: enabled,
  })),
  markOnboardingComplete: vi.fn().mockImplementation(async () => ({
    ...tenant,
    onboardingCompleted: true,
    onboardingCompletedAt: new Date(),
  })),
  updateSettings: vi.fn().mockResolvedValue(tenant),
});

/**
 * Create a mock service repository for testing
 */
const createMockServiceRepository = (): IServiceRepository => {
  const services: Service[] = [];
  return {
    findById: vi.fn().mockResolvedValue(null),
    findByTenant: vi.fn().mockResolvedValue(services),
    findByCategory: vi.fn().mockResolvedValue([]),
    findActive: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockImplementation(async (data: CreateServiceInput): Promise<Service> => {
      const service: Service = {
        id: `service-${services.length + 1}`,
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
      };
      services.push(service);
      return service;
    }),
    update: vi.fn().mockResolvedValue(null),
    delete: vi.fn().mockResolvedValue(undefined),
  };
};

/**
 * Create a mock staff repository for testing
 */
const createMockStaffRepository = (): IStaffRepository => {
  const staffList: Staff[] = [];
  return {
    findById: vi.fn().mockResolvedValue(null),
    findByTenant: vi.fn().mockImplementation(async () => staffList),
    findByEmail: vi.fn().mockResolvedValue(null),
    findActive: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockImplementation(async (data: CreateStaffInput): Promise<Staff> => {
      const staff: Staff = {
        id: `staff-${staffList.length + 1}`,
        tenantId: data.tenantId,
        userId: data.userId ?? null,
        name: data.name,
        email: data.email,
        phone: data.phone ?? null,
        specialties: data.specialties ?? [],
        commissionRate: new Decimal(data.commissionRate ?? 0),
        workingHours: data.workingHours ?? {},
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      staffList.push(staff);
      return staff;
    }),
    upsertDefaultStaff: vi.fn().mockImplementation(async (data: UpsertDefaultStaffInput): Promise<Staff> => {
      const existing = staffList.find(s => s.tenantId === data.tenantId && s.email === data.email);
      if (existing) {
        existing.workingHours = (data.workingHours ?? {}) as WorkingHours;
        return existing;
      }
      const staff: Staff = {
        id: `staff-${staffList.length + 1}`,
        tenantId: data.tenantId,
        userId: data.userId ?? null,
        name: data.name,
        email: data.email,
        phone: data.phone ?? null,
        specialties: data.specialties ?? [],
        commissionRate: new Decimal(data.commissionRate ?? 0),
        workingHours: data.workingHours ?? {},
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      staffList.push(staff);
      return staff;
    }),
    update: vi.fn().mockImplementation(async (id: string, data: Partial<Staff>): Promise<Staff> => {
      const staff = staffList.find(s => s.id === id);
      if (!staff) throw new Error('Staff not found');
      Object.assign(staff, data);
      return staff;
    }),
    delete: vi.fn().mockResolvedValue(undefined),
  };
};

/**
 * Create OnboardingService with mock dependencies
 */
const createOnboardingService = (
  overrides: Partial<OnboardingServiceDeps> = {}
): OnboardingService => {
  const deps: OnboardingServiceDeps = {
    llmProvider: createNetworkFailingLLMProvider(),
    onboardingRepository: createMockOnboardingRepository(),
    tenantRepository: createMockTenantRepository(),
    serviceRepository: createMockServiceRepository(),
    staffRepository: createMockStaffRepository(),
    ...overrides,
  };
  return new OnboardingService(deps);
};

// ============================================
// Property 22: Network Error Shows Retry
// ============================================

// Arbitrary for various network error types (shared across all tests)
const networkErrorTypeArb = fc.constantFrom(...NETWORK_ERROR_TYPES);

// Arbitrary for schedule input strings
const scheduleInputArb = fc.string({ minLength: 1, maxLength: 200 });

// Arbitrary for service input strings
const serviceInputArb = fc.string({ minLength: 1, maxLength: 200 });

/**
 * **Feature: chat-onboarding, Property 22: Network error shows retry**
 * **Validates: Requirements 7.4**
 *
 * For any network error, the chat interface must display a retry option to the user.
 * At the service layer, this means network errors should be caught and returned in a
 * structured format that allows the UI to determine if retry is appropriate.
 */
describe('Network Error Retry Property', () => {
  
  describe('Schedule Parsing Network Errors', () => {

    it('should return error response for any network error during schedule parsing', async () => {
      /**
       * Feature: chat-onboarding, Property 22: Network error shows retry
       * For any network error type and any schedule input, the service should return
       * an error response (not throw) that can be used to display retry options.
       */
      await fc.assert(
        fc.asyncProperty(
          networkErrorTypeArb,
          scheduleInputArb,
          async (errorType, scheduleInput) => {
            // Arrange: LLM provider that fails with network error
            const llmProvider = createNetworkFailingLLMProvider(errorType);
            const service = createOnboardingService({ llmProvider });

            // Act: Parse schedule should not throw
            const result = await service.parseSchedule(scheduleInput);

            // Assert: Should return structured error response
            expect(result.success).toBe(false);
            if (isErrorResult(result)) {
              expect(result.error).toBeDefined();
              expect(typeof result.error).toBe('string');
              expect(result.error.length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should include error context in schedule parsing network errors', async () => {
      /**
       * Feature: chat-onboarding, Property 22: Network error shows retry
       * Network error responses should include context about what failed.
       */
      await fc.assert(
        fc.asyncProperty(
          networkErrorTypeArb,
          scheduleInputArb,
          async (errorType, scheduleInput) => {
            // Arrange
            const llmProvider = createNetworkFailingLLMProvider(errorType);
            const service = createOnboardingService({ llmProvider });

            // Act
            const result = await service.parseSchedule(scheduleInput);

            // Assert: Error should mention it's a schedule parsing issue
            expect(result.success).toBe(false);
            if (isErrorResult(result)) {
              expect(result.error).toBeDefined();
              // Error message should indicate what operation failed
              expect(result.error.toLowerCase()).toMatch(/schedule|couldn't understand/);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should provide consistent error structure across different network error types', async () => {
      /**
       * Feature: chat-onboarding, Property 22: Network error shows retry
       * All network errors should return the same structured response format.
       */
      await fc.assert(
        fc.asyncProperty(
          fc.array(networkErrorTypeArb, { minLength: 2, maxLength: 5 }),
          scheduleInputArb,
          async (errorTypes, scheduleInput) => {
            // Act: Get error responses for different network error types
            const results = await Promise.all(
              errorTypes.map(async (errorType) => {
                const llmProvider = createNetworkFailingLLMProvider(errorType);
                const service = createOnboardingService({ llmProvider });
                return service.parseSchedule(scheduleInput);
              })
            );

            // Assert: All should have the same structure
            for (const result of results) {
              expect(result.success).toBe(false);
              expect(result).toHaveProperty('error');
              if (isErrorResult(result)) {
                expect(typeof result.error).toBe('string');
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Service Parsing Network Errors', () => {

    it('should return error response for any network error during service parsing', async () => {
      /**
       * Feature: chat-onboarding, Property 22: Network error shows retry
       * For any network error type and any service input, the service should return
       * an error response (not throw) that can be used to display retry options.
       */
      await fc.assert(
        fc.asyncProperty(
          networkErrorTypeArb,
          serviceInputArb,
          async (errorType, serviceInput) => {
            // Arrange: LLM provider that fails with network error
            const llmProvider = createNetworkFailingLLMProvider(errorType);
            const service = createOnboardingService({ llmProvider });

            // Act: Parse services should not throw
            const result = await service.parseServices(serviceInput);

            // Assert: Should return structured error response
            expect(result.success).toBe(false);
            if (isErrorResult(result)) {
              expect(result.error).toBeDefined();
              expect(typeof result.error).toBe('string');
              expect(result.error.length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should include error context in service parsing network errors', async () => {
      /**
       * Feature: chat-onboarding, Property 22: Network error shows retry
       * Network error responses should include context about what failed.
       */
      await fc.assert(
        fc.asyncProperty(
          networkErrorTypeArb,
          serviceInputArb,
          async (errorType, serviceInput) => {
            // Arrange
            const llmProvider = createNetworkFailingLLMProvider(errorType);
            const service = createOnboardingService({ llmProvider });

            // Act
            const result = await service.parseServices(serviceInput);

            // Assert: Error should mention it's a service parsing issue
            expect(result.success).toBe(false);
            if (isErrorResult(result)) {
              expect(result.error).toBeDefined();
              // Error message should indicate what operation failed
              expect(result.error.toLowerCase()).toMatch(/service|couldn't understand/);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should provide consistent error structure across different network error types', async () => {
      /**
       * Feature: chat-onboarding, Property 22: Network error shows retry
       * All network errors should return the same structured response format.
       */
      await fc.assert(
        fc.asyncProperty(
          fc.array(networkErrorTypeArb, { minLength: 2, maxLength: 5 }),
          serviceInputArb,
          async (errorTypes, serviceInput) => {
            // Act: Get error responses for different network error types
            const results = await Promise.all(
              errorTypes.map(async (errorType) => {
                const llmProvider = createNetworkFailingLLMProvider(errorType);
                const service = createOnboardingService({ llmProvider });
                return service.parseServices(serviceInput);
              })
            );

            // Assert: All should have the same structure
            for (const result of results) {
              expect(result.success).toBe(false);
              expect(result).toHaveProperty('error');
              if (isErrorResult(result)) {
                expect(typeof result.error).toBe('string');
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Network Error Response Quality', () => {
    it('should never throw unhandled errors for network failures', async () => {
      /**
       * Feature: chat-onboarding, Property 22: Network error shows retry
       * Network errors should always be caught and returned as structured responses,
       * never thrown to crash the application.
       */
      await fc.assert(
        fc.asyncProperty(
          networkErrorTypeArb,
          fc.string({ minLength: 1, maxLength: 100 }),
          async (errorType, input) => {
            // Arrange
            const llmProvider = createNetworkFailingLLMProvider(errorType);
            const service = createOnboardingService({ llmProvider });

            // Act & Assert: Should not throw
            await expect(service.parseSchedule(input)).resolves.toBeDefined();
            await expect(service.parseServices(input)).resolves.toBeDefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should provide non-empty error messages for all network failures', async () => {
      /**
       * Feature: chat-onboarding, Property 22: Network error shows retry
       * All network error responses must include meaningful error messages.
       */
      await fc.assert(
        fc.asyncProperty(
          networkErrorTypeArb,
          fc.string({ minLength: 1, maxLength: 100 }),
          async (errorType, input) => {
            // Arrange
            const llmProvider = createNetworkFailingLLMProvider(errorType);
            const service = createOnboardingService({ llmProvider });

            // Act
            const scheduleResult = await service.parseSchedule(input);
            const serviceResult = await service.parseServices(input);

            // Assert: Both should have non-empty error messages
            if (isErrorResult(scheduleResult)) {
              expect(scheduleResult.error.trim().length).toBeGreaterThan(0);
            }
            if (isErrorResult(serviceResult)) {
              expect(serviceResult.error.trim().length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain error response structure regardless of input', async () => {
      /**
       * Feature: chat-onboarding, Property 22: Network error shows retry
       * Error response structure should be consistent regardless of input content.
       */
      await fc.assert(
        fc.asyncProperty(
          networkErrorTypeArb,
          fc.array(fc.string({ minLength: 1, maxLength: 100 }), { minLength: 2, maxLength: 5 }),
          async (errorType, inputs) => {
            // Arrange
            const llmProvider = createNetworkFailingLLMProvider(errorType);
            const service = createOnboardingService({ llmProvider });

            // Act: Parse multiple different inputs
            const results = await Promise.all(
              inputs.map(input => service.parseSchedule(input))
            );

            // Assert: All should have consistent structure
            for (const result of results) {
              expect(result).toHaveProperty('success');
              expect(result.success).toBe(false);
              expect(result).toHaveProperty('error');
              if (isErrorResult(result)) {
                expect(typeof result.error).toBe('string');
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Error Recovery Information', () => {
    it('should provide actionable error messages that enable retry', async () => {
      /**
       * Feature: chat-onboarding, Property 22: Network error shows retry
       * Error messages should be actionable and not just technical error codes.
       */
      await fc.assert(
        fc.asyncProperty(
          networkErrorTypeArb,
          fc.string({ minLength: 1, maxLength: 100 }),
          async (errorType, input) => {
            // Arrange
            const llmProvider = createNetworkFailingLLMProvider(errorType);
            const service = createOnboardingService({ llmProvider });

            // Act
            const scheduleResult = await service.parseSchedule(input);
            const serviceResult = await service.parseServices(input);

            // Assert: Error messages should be user-friendly, not just error codes
            // They should not just be the raw error code like "ETIMEDOUT"
            expect(scheduleResult.success).toBe(false);
            expect(serviceResult.success).toBe(false);
            
            // Messages should be longer than just an error code
            if (isErrorResult(scheduleResult)) {
              expect(scheduleResult.error).toBeDefined();
              expect(scheduleResult.error.length).toBeGreaterThan(10);
            }
            if (isErrorResult(serviceResult)) {
              expect(serviceResult.error).toBeDefined();
              expect(serviceResult.error.length).toBeGreaterThan(10);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
