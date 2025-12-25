/**
 * OnboardingService Retry State Recovery Property Tests
 *
 * Property-based tests for retry state recovery after errors.
 * **Feature: chat-onboarding, Property 23: Retry resumes from failed step**
 * **Validates: Requirements 7.5**
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import fc from 'fast-check';
import { OnboardingService } from '../OnboardingService';
import type {
  ILLMProvider,
  DaySchedule,
  ServiceItem,
  OnboardingServiceDeps,
  ParseResult,
} from '../OnboardingService';
import type { IOnboardingRepository, OnboardingStep, OnboardingSession } from '../types';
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
 * All possible onboarding steps
 */
const ONBOARDING_STEPS: OnboardingStep[] = [
  'WELCOME',
  'PHONE_VERIFICATION',
  'SCHEDULE_INPUT',
  'SCHEDULE_CONFIRM',
  'SERVICE_INPUT',
  'SERVICE_CONFIRM',
  'INTEGRATIONS',
  'DEPOSITS',
  'COMPLETE',
];

/**
 * Steps where parsing can fail (schedule and service input)
 */
const PARSING_STEPS: OnboardingStep[] = [
  'SCHEDULE_INPUT',
  'SERVICE_INPUT',
];

/**
 * Create a network-like error
 */
const createNetworkError = (message: string): Error => {
  const error = new Error(message);
  (error as any).code = 'ETIMEDOUT';
  return error;
};

/**
 * Create a mock LLM provider that can be configured to fail or succeed
 */
const createConfigurableLLMProvider = (
  shouldFail: boolean = false,
  errorMessage: string = 'Parse error'
): ILLMProvider => {
  if (shouldFail) {
    return {
      parseSchedule: vi.fn().mockRejectedValue(createNetworkError(errorMessage)),
      parseServices: vi.fn().mockRejectedValue(createNetworkError(errorMessage)),
    };
  }
  
  return {
    parseSchedule: vi.fn().mockResolvedValue([
      { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
    ] as DaySchedule[]),
    parseServices: vi.fn().mockResolvedValue([
      { name: 'Test Service', price: 50, durationMinutes: 60 },
    ] as ServiceItem[]),
  };
};

/**
 * Create a mock onboarding repository that tracks state
 */
const createMockOnboardingRepository = (): IOnboardingRepository => {
  let currentSession: OnboardingSession | null = null;
  
  return {
    saveSession: vi.fn().mockImplementation(async (data) => {
      currentSession = {
        id: 'session-1',
        tenantId: data.tenantId,
        currentStep: data.currentStep ?? 'WELCOME',
        messages: data.messages ?? [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      return currentSession;
    }),
    loadSession: vi.fn().mockImplementation(async () => currentSession),
    updateStep: vi.fn().mockImplementation(async (tenantId: string, step: OnboardingStep) => {
      if (currentSession) {
        currentSession = {
          ...currentSession,
          currentStep: step,
          updatedAt: new Date(),
        };
      } else {
        currentSession = {
          id: 'session-1',
          tenantId,
          currentStep: step,
          messages: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }
      return currentSession;
    }),
    updateMessages: vi.fn().mockImplementation(async (tenantId: string, messages) => {
      if (currentSession) {
        currentSession = {
          ...currentSession,
          messages,
          updatedAt: new Date(),
        };
      } else {
        currentSession = {
          id: 'session-1',
          tenantId,
          currentStep: 'WELCOME',
          messages,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }
      return currentSession;
    }),
    markComplete: vi.fn().mockImplementation(async (tenantId: string) => {
      currentSession = {
        id: 'session-1',
        tenantId,
        currentStep: 'COMPLETE',
        messages: currentSession?.messages ?? [],
        createdAt: currentSession?.createdAt ?? new Date(),
        updatedAt: new Date(),
      };
      return currentSession;
    }),
  };
};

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
    llmProvider: createConfigurableLLMProvider(),
    onboardingRepository: createMockOnboardingRepository(),
    tenantRepository: createMockTenantRepository(),
    serviceRepository: createMockServiceRepository(),
    staffRepository: createMockStaffRepository(),
    ...overrides,
  };
  return new OnboardingService(deps);
};

// ============================================
// Property 23: Retry Resumes from Failed Step
// ============================================

// Arbitrary for onboarding steps where failures can occur
const failableStepArb = fc.constantFrom(...PARSING_STEPS);

// Arbitrary for tenant IDs
const tenantIdArb = fc.uuid();

// Arbitrary for schedule input strings
const scheduleInputArb = fc.string({ minLength: 1, maxLength: 200 });

// Arbitrary for service input strings
const serviceInputArb = fc.string({ minLength: 1, maxLength: 200 });

/**
 * **Feature: chat-onboarding, Property 23: Retry resumes from failed step**
 * **Validates: Requirements 7.5**
 *
 * For any error retry action, the system must resume the onboarding flow from the
 * step that failed, preserving all previous state.
 */
describe('Retry State Recovery Property', () => {
  
  describe('Schedule Parsing Retry Recovery', () => {

    it('should preserve current step after schedule parsing failure', async () => {
      /**
       * Feature: chat-onboarding, Property 23: Retry resumes from failed step
       * When schedule parsing fails, the current step should remain SCHEDULE_INPUT
       * so that retry can resume from the same step.
       */
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          scheduleInputArb,
          async (tenantId, scheduleInput) => {
            // Arrange: Service with failing LLM provider
            const onboardingRepo = createMockOnboardingRepository();
            const llmProvider = createConfigurableLLMProvider(true, 'Network error');
            const service = createOnboardingService({ 
              llmProvider,
              onboardingRepository: onboardingRepo,
            });

            // Set initial state to SCHEDULE_INPUT
            await onboardingRepo.updateStep(tenantId, 'SCHEDULE_INPUT');
            const initialSession = await onboardingRepo.loadSession(tenantId);

            // Act: Parse schedule (will fail)
            const result = await service.parseSchedule(scheduleInput);

            // Assert: Parsing should fail
            expect(result.success).toBe(false);

            // Assert: Current step should still be SCHEDULE_INPUT (not advanced)
            const sessionAfterFailure = await onboardingRepo.loadSession(tenantId);
            expect(sessionAfterFailure?.currentStep).toBe('SCHEDULE_INPUT');
            expect(sessionAfterFailure?.currentStep).toBe(initialSession?.currentStep);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow retry from same step after schedule parsing failure', async () => {
      /**
       * Feature: chat-onboarding, Property 23: Retry resumes from failed step
       * After a schedule parsing failure, the user should be able to retry from
       * the same step with different input.
       */
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          scheduleInputArb,
          scheduleInputArb,
          async (tenantId, firstInput, secondInput) => {
            // Arrange: Service that fails first, succeeds second
            const onboardingRepo = createMockOnboardingRepository();
            let callCount = 0;
            const llmProvider: ILLMProvider = {
              parseSchedule: vi.fn().mockImplementation(async () => {
                callCount++;
                if (callCount === 1) {
                  throw createNetworkError('Network error');
                }
                return [
                  { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
                ] as DaySchedule[];
              }),
              parseServices: vi.fn().mockResolvedValue([]),
            };
            const service = createOnboardingService({ 
              llmProvider,
              onboardingRepository: onboardingRepo,
            });

            // Set initial state
            await onboardingRepo.updateStep(tenantId, 'SCHEDULE_INPUT');

            // Act: First attempt (fails)
            const firstResult = await service.parseSchedule(firstInput);
            const sessionAfterFirstAttempt = await onboardingRepo.loadSession(tenantId);

            // Act: Second attempt (succeeds) - retry from same step
            const secondResult = await service.parseSchedule(secondInput);

            // Assert: First attempt failed, second succeeded
            expect(firstResult.success).toBe(false);
            expect(secondResult.success).toBe(true);

            // Assert: Step remained SCHEDULE_INPUT throughout
            expect(sessionAfterFirstAttempt?.currentStep).toBe('SCHEDULE_INPUT');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Service Parsing Retry Recovery', () => {

    it('should preserve current step after service parsing failure', async () => {
      /**
       * Feature: chat-onboarding, Property 23: Retry resumes from failed step
       * When service parsing fails, the current step should remain SERVICE_INPUT
       * so that retry can resume from the same step.
       */
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          serviceInputArb,
          async (tenantId, serviceInput) => {
            // Arrange: Service with failing LLM provider
            const onboardingRepo = createMockOnboardingRepository();
            const llmProvider = createConfigurableLLMProvider(true, 'Network error');
            const service = createOnboardingService({ 
              llmProvider,
              onboardingRepository: onboardingRepo,
            });

            // Set initial state to SERVICE_INPUT
            await onboardingRepo.updateStep(tenantId, 'SERVICE_INPUT');
            const initialSession = await onboardingRepo.loadSession(tenantId);

            // Act: Parse services (will fail)
            const result = await service.parseServices(serviceInput);

            // Assert: Parsing should fail
            expect(result.success).toBe(false);

            // Assert: Current step should still be SERVICE_INPUT (not advanced)
            const sessionAfterFailure = await onboardingRepo.loadSession(tenantId);
            expect(sessionAfterFailure?.currentStep).toBe('SERVICE_INPUT');
            expect(sessionAfterFailure?.currentStep).toBe(initialSession?.currentStep);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow retry from same step after service parsing failure', async () => {
      /**
       * Feature: chat-onboarding, Property 23: Retry resumes from failed step
       * After a service parsing failure, the user should be able to retry from
       * the same step with different input.
       */
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          serviceInputArb,
          serviceInputArb,
          async (tenantId, firstInput, secondInput) => {
            // Arrange: Service that fails first, succeeds second
            const onboardingRepo = createMockOnboardingRepository();
            let callCount = 0;
            const llmProvider: ILLMProvider = {
              parseSchedule: vi.fn().mockResolvedValue([]),
              parseServices: vi.fn().mockImplementation(async () => {
                callCount++;
                if (callCount === 1) {
                  throw createNetworkError('Network error');
                }
                return [
                  { name: 'Test Service', price: 50, durationMinutes: 60 },
                ] as ServiceItem[];
              }),
            };
            const service = createOnboardingService({ 
              llmProvider,
              onboardingRepository: onboardingRepo,
            });

            // Set initial state
            await onboardingRepo.updateStep(tenantId, 'SERVICE_INPUT');

            // Act: First attempt (fails)
            const firstResult = await service.parseServices(firstInput);
            const sessionAfterFirstAttempt = await onboardingRepo.loadSession(tenantId);

            // Act: Second attempt (succeeds) - retry from same step
            const secondResult = await service.parseServices(secondInput);

            // Assert: First attempt failed, second succeeded
            expect(firstResult.success).toBe(false);
            expect(secondResult.success).toBe(true);

            // Assert: Step remained SERVICE_INPUT throughout
            expect(sessionAfterFirstAttempt?.currentStep).toBe('SERVICE_INPUT');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('State Preservation Across Retries', () => {

    it('should preserve tenant data across parsing retries', async () => {
      /**
       * Feature: chat-onboarding, Property 23: Retry resumes from failed step
       * Previous state (like phone number) should be preserved when retrying
       * a failed parsing operation.
       */
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          fc.string({ minLength: 10, maxLength: 15 }).map(s => `+1${s.replace(/\D/g, '').slice(0, 10)}`),
          scheduleInputArb,
          async (tenantId, phoneNumber, scheduleInput) => {
            // Arrange: Service with failing LLM provider
            const onboardingRepo = createMockOnboardingRepository();
            const tenantRepo = createMockTenantRepository();
            const llmProvider = createConfigurableLLMProvider(true, 'Network error');
            const service = createOnboardingService({ 
              llmProvider,
              onboardingRepository: onboardingRepo,
              tenantRepository: tenantRepo,
            });

            // Set up previous state: phone number verified
            await tenantRepo.updatePhoneNumber(tenantId, phoneNumber);
            await tenantRepo.markPhoneVerified(tenantId);
            await onboardingRepo.updateStep(tenantId, 'SCHEDULE_INPUT');

            // Get tenant state before parsing attempt
            const tenantBefore = await tenantRepo.findById(tenantId);

            // Act: Parse schedule (will fail)
            await service.parseSchedule(scheduleInput);

            // Assert: Tenant data should be preserved
            const tenantAfter = await tenantRepo.findById(tenantId);
            expect(tenantAfter?.phoneNumber).toBe(tenantBefore?.phoneNumber);
            expect(tenantAfter?.phoneVerified).toBe(tenantBefore?.phoneVerified);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should not advance step on parsing failure', async () => {
      /**
       * Feature: chat-onboarding, Property 23: Retry resumes from failed step
       * Failed parsing operations should not advance the onboarding step,
       * allowing the user to retry from the same point.
       */
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          fc.constantFrom('SCHEDULE_INPUT', 'SERVICE_INPUT'),
          fc.string({ minLength: 1, maxLength: 100 }),
          async (tenantId, step, input) => {
            // Arrange: Service with failing LLM provider
            const onboardingRepo = createMockOnboardingRepository();
            const llmProvider = createConfigurableLLMProvider(true, 'Network error');
            const service = createOnboardingService({ 
              llmProvider,
              onboardingRepository: onboardingRepo,
            });

            // Set initial state
            await onboardingRepo.updateStep(tenantId, step as OnboardingStep);
            const stepBefore = (await onboardingRepo.loadSession(tenantId))?.currentStep;

            // Act: Parse (will fail)
            if (step === 'SCHEDULE_INPUT') {
              await service.parseSchedule(input);
            } else {
              await service.parseServices(input);
            }

            // Assert: Step should not have advanced
            const stepAfter = (await onboardingRepo.loadSession(tenantId))?.currentStep;
            expect(stepAfter).toBe(stepBefore);
            expect(stepAfter).toBe(step);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow successful completion after multiple retries', async () => {
      /**
       * Feature: chat-onboarding, Property 23: Retry resumes from failed step
       * After multiple failures and retries, a successful parse should work
       * correctly and allow progression.
       */
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          fc.integer({ min: 1, max: 5 }),
          scheduleInputArb,
          async (tenantId, failureCount, finalInput) => {
            // Arrange: Service that fails N times then succeeds
            const onboardingRepo = createMockOnboardingRepository();
            let callCount = 0;
            const llmProvider: ILLMProvider = {
              parseSchedule: vi.fn().mockImplementation(async () => {
                callCount++;
                if (callCount <= failureCount) {
                  throw createNetworkError('Network error');
                }
                return [
                  { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
                ] as DaySchedule[];
              }),
              parseServices: vi.fn().mockResolvedValue([]),
            };
            const service = createOnboardingService({ 
              llmProvider,
              onboardingRepository: onboardingRepo,
            });

            // Set initial state
            await onboardingRepo.updateStep(tenantId, 'SCHEDULE_INPUT');

            // Act: Retry multiple times
            const results = [];
            for (let i = 0; i <= failureCount; i++) {
              results.push(await service.parseSchedule(finalInput));
            }

            // Assert: All but last should fail
            for (let i = 0; i < failureCount; i++) {
              expect(results[i].success).toBe(false);
            }

            // Assert: Last should succeed
            expect(results[failureCount].success).toBe(true);

            // Assert: Step should still be SCHEDULE_INPUT (parsing doesn't advance step)
            const finalSession = await onboardingRepo.loadSession(tenantId);
            expect(finalSession?.currentStep).toBe('SCHEDULE_INPUT');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Error Message Consistency Across Retries', () => {

    it('should provide consistent error messages across retries', async () => {
      /**
       * Feature: chat-onboarding, Property 23: Retry resumes from failed step
       * Error messages should be consistent across multiple retry attempts
       * for the same type of failure.
       */
      await fc.assert(
        fc.asyncProperty(
          tenantIdArb,
          fc.array(scheduleInputArb, { minLength: 2, maxLength: 5 }),
          async (tenantId, inputs) => {
            // Arrange: Service with consistently failing LLM provider
            const onboardingRepo = createMockOnboardingRepository();
            const llmProvider = createConfigurableLLMProvider(true, 'Network error');
            const service = createOnboardingService({ 
              llmProvider,
              onboardingRepository: onboardingRepo,
            });

            await onboardingRepo.updateStep(tenantId, 'SCHEDULE_INPUT');

            // Act: Try multiple times with different inputs
            const results = await Promise.all(
              inputs.map(input => service.parseSchedule(input))
            );

            // Assert: All should fail with similar error structure
            for (const result of results) {
              expect(result.success).toBe(false);
              if (isErrorResult(result)) {
                expect(result.error).toBeDefined();
                expect(typeof result.error).toBe('string');
                expect(result.error.length).toBeGreaterThan(0);
              }
            }

            // Assert: Error messages should contain guidance
            for (const result of results) {
              if (isErrorResult(result)) {
                expect(result.error).toMatch(/Try something like/i);
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
