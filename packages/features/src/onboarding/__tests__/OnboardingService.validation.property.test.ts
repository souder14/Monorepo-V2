/**
 * OnboardingService Validation Guidance Property Tests
 *
 * Property-based tests for validation error messages providing specific guidance.
 * **Feature: chat-onboarding, Property 21: Validation failure provides guidance**
 * **Validates: Requirements 7.3**
 */

import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import {
  OnboardingService,
  normalizePhoneNumber,
  isValidPhoneNumber,
} from '../OnboardingService';
import type {
  ILLMProvider,
  DaySchedule,
  ServiceItem,
  OnboardingServiceDeps,
} from '../OnboardingService';
import type { IOnboardingRepository, OnboardingStep } from '../types';
import type { ITenantRepository, Tenant } from '../../tenants/types';
import type { IServiceRepository, Service, CreateServiceInput } from '../../services/types';
import type { IStaffRepository, Staff, CreateStaffInput, UpsertDefaultStaffInput, WorkingHours } from '../../staff/types';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * Create a mock LLM provider that fails parsing
 */
const createFailingLLMProvider = (errorMessage: string = 'Parse error'): ILLMProvider => ({
  parseSchedule: vi.fn().mockRejectedValue(new Error(errorMessage)),
  parseServices: vi.fn().mockRejectedValue(new Error(errorMessage)),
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
    llmProvider: createFailingLLMProvider(),
    onboardingRepository: createMockOnboardingRepository(),
    tenantRepository: createMockTenantRepository(),
    serviceRepository: createMockServiceRepository(),
    staffRepository: createMockStaffRepository(),
    ...overrides,
  };
  return new OnboardingService(deps);
};

// ============================================
// Property 21: Validation Failure Provides Guidance
// ============================================

/**
 * **Feature: chat-onboarding, Property 21: Validation failure provides guidance**
 * **Validates: Requirements 7.3**
 *
 * For any validation failure, the system must provide specific guidance on the
 * expected input format.
 */
describe('Validation Failure Guidance Property', () => {
  
  describe('Phone Number Validation Guidance', () => {
    // Arbitrary for invalid phone numbers (too short, too long, or empty)
    const invalidPhoneArb = fc.oneof(
      // Too short (less than 10 digits)
      fc.stringOf(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), {
        minLength: 0,
        maxLength: 9,
      }),
      // Too long (more than 15 digits)
      fc.stringOf(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), {
        minLength: 16,
        maxLength: 25,
      }),
      // Empty or whitespace
      fc.constantFrom('', '   ', '\t\n'),
      // Non-numeric characters only
      fc.stringOf(fc.constantFrom('a', 'b', 'c', 'x', 'y', 'z'), { minLength: 1, maxLength: 15 })
    );

    it('should provide example format for invalid phone numbers', async () => {
      /**
       * Feature: chat-onboarding, Property 21: Validation failure provides guidance
       * For any invalid phone number, the error message must include an example format.
       */
      await fc.assert(
        fc.asyncProperty(
          invalidPhoneArb,
          fc.uuid(),
          async (invalidPhone, tenantId) => {
            // Arrange
            const service = createOnboardingService();

            // Act
            const result = await service.sendVerificationCode(tenantId, invalidPhone);

            // Assert: Should fail with guidance
            expect(result.success).toBe(false);
            expect(result.message).toBeDefined();
            
            // Message should contain specific guidance with example format
            expect(result.message.toLowerCase()).toMatch(/valid phone number/);
            expect(result.message).toMatch(/\+1 234-567-8900/); // Example format
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should provide consistent guidance regardless of invalid phone format', async () => {
      /**
       * Feature: chat-onboarding, Property 21: Validation failure provides guidance
       * All invalid phone numbers should receive the same guidance message.
       */
      await fc.assert(
        fc.asyncProperty(
          fc.array(invalidPhoneArb, { minLength: 2, maxLength: 5 }),
          fc.uuid(),
          async (invalidPhones, tenantId) => {
            // Arrange
            const service = createOnboardingService();

            // Act: Get error messages for all invalid phones
            const results = await Promise.all(
              invalidPhones.map(phone => service.sendVerificationCode(tenantId, phone))
            );

            // Assert: All should fail with the same guidance message
            const errorMessages = results.map(r => r.message);
            const uniqueMessages = new Set(errorMessages);
            
            // All invalid inputs should get the same guidance
            expect(uniqueMessages.size).toBe(1);
            expect(errorMessages[0]).toContain('valid phone number');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Verification Code Validation Guidance', () => {
    // Arbitrary for invalid verification codes (not 4 digits)
    const invalidCodeArb = fc.oneof(
      // Too short
      fc.stringOf(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), {
        minLength: 0,
        maxLength: 3,
      }),
      // Too long
      fc.stringOf(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), {
        minLength: 5,
        maxLength: 10,
      }),
      // Non-numeric
      fc.string({ minLength: 4, maxLength: 4 }).filter(s => !/^\d{4}$/.test(s)),
      // Empty
      fc.constant('')
    );

    it('should provide format guidance for invalid verification codes', async () => {
      /**
       * Feature: chat-onboarding, Property 21: Validation failure provides guidance
       * For any invalid verification code, the error message must specify the expected format.
       */
      await fc.assert(
        fc.asyncProperty(
          invalidCodeArb,
          fc.uuid(),
          async (invalidCode, tenantId) => {
            // Arrange
            const service = createOnboardingService();

            // Act
            const result = await service.verifyCode(tenantId, invalidCode);

            // Assert: Should fail with guidance
            expect(result.success).toBe(false);
            expect(result.message).toBeDefined();
            
            // Message should specify the expected format (4-digit code)
            expect(result.message.toLowerCase()).toMatch(/valid.*4-digit.*code|4-digit.*code/);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Schedule Parsing Failure Guidance', () => {
    // Arbitrary for various schedule input strings
    const scheduleInputArb = fc.string({ minLength: 1, maxLength: 200 });

    it('should provide example format when schedule parsing fails', async () => {
      /**
       * Feature: chat-onboarding, Property 21: Validation failure provides guidance
       * For any schedule parsing failure, the error message must include example formats.
       */
      await fc.assert(
        fc.asyncProperty(
          scheduleInputArb,
          async (scheduleInput) => {
            // Arrange: LLM provider that always fails
            const llmProvider = createFailingLLMProvider('Could not parse schedule');
            const service = createOnboardingService({ llmProvider });

            // Act
            const result = await service.parseSchedule(scheduleInput);

            // Assert: Should fail with guidance
            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBeDefined();
              
              // Error should contain example format
              expect(result.error).toMatch(/Try something like/i);
              expect(result.error).toMatch(/Monday to Friday.*9am-5pm/);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should include original error context in schedule guidance', async () => {
      /**
       * Feature: chat-onboarding, Property 21: Validation failure provides guidance
       * Schedule parsing errors should include both the original error and guidance.
       */
      await fc.assert(
        fc.asyncProperty(
          scheduleInputArb,
          fc.string({ minLength: 5, maxLength: 50 }),
          async (scheduleInput, errorMessage) => {
            // Arrange: LLM provider that fails with specific error
            const llmProvider = createFailingLLMProvider(errorMessage);
            const service = createOnboardingService({ llmProvider });

            // Act
            const result = await service.parseSchedule(scheduleInput);

            // Assert: Error should contain both original error and guidance
            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toContain(errorMessage);
              expect(result.error).toMatch(/Try something like/i);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Service Parsing Failure Guidance', () => {
    // Arbitrary for various service input strings
    const serviceInputArb = fc.string({ minLength: 1, maxLength: 200 });

    it('should provide example format when service parsing fails', async () => {
      /**
       * Feature: chat-onboarding, Property 21: Validation failure provides guidance
       * For any service parsing failure, the error message must include example formats.
       */
      await fc.assert(
        fc.asyncProperty(
          serviceInputArb,
          async (serviceInput) => {
            // Arrange: LLM provider that always fails
            const llmProvider = createFailingLLMProvider('Could not parse services');
            const service = createOnboardingService({ llmProvider });

            // Act
            const result = await service.parseServices(serviceInput);

            // Assert: Should fail with guidance
            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBeDefined();
              
              // Error should contain example format
              expect(result.error).toMatch(/Try something like/i);
              expect(result.error).toMatch(/Haircut.*\$50.*60 min/);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should include original error context in service guidance', async () => {
      /**
       * Feature: chat-onboarding, Property 21: Validation failure provides guidance
       * Service parsing errors should include both the original error and guidance.
       */
      await fc.assert(
        fc.asyncProperty(
          serviceInputArb,
          fc.string({ minLength: 5, maxLength: 50 }),
          async (serviceInput, errorMessage) => {
            // Arrange: LLM provider that fails with specific error
            const llmProvider = createFailingLLMProvider(errorMessage);
            const service = createOnboardingService({ llmProvider });

            // Act
            const result = await service.parseServices(serviceInput);

            // Assert: Error should contain both original error and guidance
            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toContain(errorMessage);
              expect(result.error).toMatch(/Try something like/i);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Guidance Message Quality', () => {
    it('should provide non-empty guidance for all validation failures', async () => {
      /**
       * Feature: chat-onboarding, Property 21: Validation failure provides guidance
       * All validation failures must provide non-empty, meaningful guidance.
       */
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.string({ minLength: 1, maxLength: 100 }),
          async (tenantId, input) => {
            // Arrange
            const llmProvider = createFailingLLMProvider('Parse error');
            const service = createOnboardingService({ llmProvider });

            // Act: Try various validation methods
            const phoneResult = await service.sendVerificationCode(tenantId, 'invalid');
            const codeResult = await service.verifyCode(tenantId, 'abc');
            const scheduleResult = await service.parseSchedule(input);
            const serviceResult = await service.parseServices(input);

            // Assert: All failures should have non-empty guidance
            expect(phoneResult.message.trim().length).toBeGreaterThan(0);
            expect(codeResult.message.trim().length).toBeGreaterThan(0);
            if (!scheduleResult.success) {
              expect(scheduleResult.error.trim().length).toBeGreaterThan(0);
            }
            if (!serviceResult.success) {
              expect(serviceResult.error.trim().length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should provide actionable guidance with specific examples', async () => {
      /**
       * Feature: chat-onboarding, Property 21: Validation failure provides guidance
       * Guidance messages should be actionable and include specific examples.
       */
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          async (tenantId) => {
            // Arrange
            const llmProvider = createFailingLLMProvider('Parse error');
            const service = createOnboardingService({ llmProvider });

            // Act
            const phoneResult = await service.sendVerificationCode(tenantId, '123');
            const scheduleResult = await service.parseSchedule('invalid schedule');
            const serviceResult = await service.parseServices('invalid service');

            // Assert: Messages should contain actionable examples
            // Phone guidance should have example phone number
            expect(phoneResult.message).toMatch(/\+1 \d{3}-\d{3}-\d{4}/);
            
            // Schedule guidance should have example schedule
            if (!scheduleResult.success) {
              expect(scheduleResult.error).toMatch(/Monday to Friday/);
              expect(scheduleResult.error).toMatch(/\d+am-\d+pm/);
            }
            
            // Service guidance should have example service
            if (!serviceResult.success) {
              expect(serviceResult.error).toMatch(/Haircut/);
              expect(serviceResult.error).toMatch(/\$\d+/);
              expect(serviceResult.error).toMatch(/\d+ min/);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
