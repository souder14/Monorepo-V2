/**
 * OnboardingService Property-Based Tests
 *
 * Property-based tests for onboarding service functionality.
 * Uses fast-check for property-based testing.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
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
import type { IOnboardingRepository, OnboardingSession, OnboardingStep } from '../types';
import type { ITenantRepository, Tenant } from '../../tenants/types';
import type { IServiceRepository, Service, CreateServiceInput } from '../../services/types';
import type { IStaffRepository, Staff, CreateStaffInput, UpsertDefaultStaffInput, WorkingHours } from '../../staff/types';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * Create a mock LLM provider for testing
 */
const createMockLLMProvider = (): ILLMProvider => ({
  parseSchedule: vi.fn().mockResolvedValue([]),
  parseServices: vi.fn().mockResolvedValue([]),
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
    llmProvider: createMockLLMProvider(),
    onboardingRepository: createMockOnboardingRepository(),
    tenantRepository: createMockTenantRepository(),
    serviceRepository: createMockServiceRepository(),
    staffRepository: createMockStaffRepository(),
    ...overrides,
  };
  return new OnboardingService(deps);
};

// ============================================
// Property Tests
// ============================================

/**
 * **Feature: chat-onboarding, Property 2: Phone number normalization consistency**
 * **Validates: Requirements 2.2**
 *
 * For any phone number input with various formatting (spaces, dashes, parentheses),
 * the normalization function must remove all non-numeric characters except a leading
 * plus sign, producing a consistent format.
 */
describe('Phone Number Normalization Property', () => {
  // Arbitrary for phone digits (10-15 digits)
  const phoneDigitsArb = fc.stringOf(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), {
    minLength: 10,
    maxLength: 15,
  });

  // Arbitrary for formatting characters
  const formattingCharsArb = fc.stringOf(
    fc.constantFrom(' ', '-', '(', ')', '.', ' '),
    { minLength: 0, maxLength: 5 }
  );

  it('should remove all non-numeric characters except leading plus', () => {
    fc.assert(
      fc.property(
        phoneDigitsArb,
        formattingCharsArb,
        fc.boolean(),
        (digits, formatting, hasPlus) => {
          // Create a formatted phone number by inserting formatting chars
          const prefix = hasPlus ? '+' : '';
          const formattedPhone = prefix + formatting + digits.split('').join(formatting.charAt(0) || '');

          // Normalize the phone number
          const normalized = normalizePhoneNumber(formattedPhone);

          // The normalized result should only contain digits (and optional leading plus)
          if (hasPlus) {
            expect(normalized).toBe(`+${digits}`);
          } else {
            expect(normalized).toBe(digits);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should produce consistent output regardless of formatting variations', () => {
    fc.assert(
      fc.property(
        phoneDigitsArb,
        fc.array(formattingCharsArb, { minLength: 2, maxLength: 5 }),
        fc.boolean(),
        (digits, formattingVariations, hasPlus) => {
          const prefix = hasPlus ? '+' : '';

          // Create multiple formatted versions of the same phone number
          const formattedVersions = formattingVariations.map(formatting => {
            return prefix + formatting + digits.split('').join(formatting.charAt(0) || '');
          });

          // Normalize all versions
          const normalizedVersions = formattedVersions.map(normalizePhoneNumber);

          // All normalized versions should be identical
          const expected = hasPlus ? `+${digits}` : digits;
          normalizedVersions.forEach(normalized => {
            expect(normalized).toBe(expected);
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle empty and whitespace-only input', () => {
    fc.assert(
      fc.property(
        fc.stringOf(fc.constantFrom(' ', '\t', '\n'), { minLength: 0, maxLength: 10 }),
        (whitespace) => {
          const normalized = normalizePhoneNumber(whitespace);
          expect(normalized).toBe('');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve leading plus sign only', () => {
    fc.assert(
      fc.property(
        phoneDigitsArb,
        fc.nat({ max: 3 }),
        (digits, plusCount) => {
          // Create phone with multiple plus signs
          const phone = '+'.repeat(plusCount) + digits;
          const normalized = normalizePhoneNumber(phone);

          // Should have at most one leading plus
          if (plusCount > 0) {
            expect(normalized).toBe(`+${digits}`);
          } else {
            expect(normalized).toBe(digits);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should validate phone numbers correctly', () => {
    fc.assert(
      fc.property(
        fc.stringOf(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), {
          minLength: 0,
          maxLength: 20,
        }),
        fc.boolean(),
        (digits, hasPlus) => {
          const phone = hasPlus ? `+${digits}` : digits;
          const isValid = isValidPhoneNumber(phone);

          // Valid if 10-15 digits
          const expectedValid = digits.length >= 10 && digits.length <= 15;
          expect(isValid).toBe(expectedValid);
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: chat-onboarding, Property 9: Schedule confirmation persists data**
 * **Validates: Requirements 3.8**
 *
 * For any confirmed schedule from the interactive card, the system must persist
 * the availability data to the tenant's database record.
 */
describe('Schedule Confirmation Persistence Property', () => {
  // Arbitrary for day of week
  const dayOfWeekArb = fc.constantFrom(
    'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
  );

  // Arbitrary for time in HH:MM format
  const timeArb = fc.tuple(
    fc.integer({ min: 0, max: 23 }),
    fc.integer({ min: 0, max: 59 })
  ).map(([h, m]) => `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`);

  // Arbitrary for open day schedule
  const openDayScheduleArb = fc.tuple(dayOfWeekArb, timeArb, timeArb)
    .filter(([_, open, close]) => open < close)
    .map(([day, open, close]): DaySchedule => ({
      dayOfWeek: day,
      isOpen: true,
      openTime: open,
      closeTime: close,
    }));

  // Arbitrary for closed day schedule
  const closedDayScheduleArb = dayOfWeekArb.map((day): DaySchedule => ({
    dayOfWeek: day,
    isOpen: false,
  }));

  // Arbitrary for any day schedule
  const dayScheduleArb = fc.oneof(openDayScheduleArb, closedDayScheduleArb);

  // Arbitrary for a full week schedule (unique days)
  const weekScheduleArb = fc.uniqueArray(dayScheduleArb, {
    minLength: 1,
    maxLength: 7,
    comparator: (a, b) => a.dayOfWeek === b.dayOfWeek,
  });

  it('should persist schedule to staff working hours', async () => {
    await fc.assert(
      fc.asyncProperty(
        weekScheduleArb,
        fc.uuid(),
        async (schedule, tenantId) => {
          // Arrange
          const staffRepository = createMockStaffRepository();
          const tenantRepository = createMockTenantRepository(createMockTenant({ id: tenantId }));
          const service = createOnboardingService({
            staffRepository,
            tenantRepository,
          });

          // Act
          await service.saveSchedule(tenantId, schedule);

          // Assert: Staff should be created with working hours
          expect(staffRepository.upsertDefaultStaff).toHaveBeenCalled();
          const createCall = vi.mocked(staffRepository.upsertDefaultStaff).mock.calls[0][0];
          expect(createCall.tenantId).toBe(tenantId);
          expect(createCall.workingHours).toBeDefined();

          // Verify working hours structure
          const workingHours = createCall.workingHours as WorkingHours;
          for (const day of schedule) {
            const dayIndex = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
              .indexOf(day.dayOfWeek);
            
            if (day.isOpen) {
              expect(workingHours[dayIndex]).toEqual({
                start: day.openTime,
                end: day.closeTime,
              });
            } else {
              expect(workingHours[dayIndex]).toBeNull();
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should update existing staff working hours if staff exists', async () => {
    await fc.assert(
      fc.asyncProperty(
        weekScheduleArb,
        fc.uuid(),
        async (schedule, tenantId) => {
          // Arrange: Create staff repository with existing staff
          const existingStaff: Staff = {
            id: 'existing-staff',
            tenantId,
            userId: null,
            name: 'Existing Staff',
            email: 'staff@test.com',
            phone: null,
            specialties: [],
            commissionRate: new Decimal(0),
            workingHours: {},
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          const staffRepository: IStaffRepository = {
            findById: vi.fn().mockResolvedValue(existingStaff),
            findByTenant: vi.fn().mockResolvedValue([existingStaff]),
            findByEmail: vi.fn().mockResolvedValue(null),
            findActive: vi.fn().mockResolvedValue([existingStaff]),
            create: vi.fn(),
            upsertDefaultStaff: vi.fn(),
            update: vi.fn().mockImplementation(async (id: string, data: Partial<Staff>) => ({
              ...existingStaff,
              ...data,
            })),
            delete: vi.fn(),
          };

          const service = createOnboardingService({ staffRepository });

          // Act
          await service.saveSchedule(tenantId, schedule);

          // Assert: Should update existing staff, not create new
          expect(staffRepository.create).not.toHaveBeenCalled();
          expect(staffRepository.update).toHaveBeenCalled();
          
          const updateCall = vi.mocked(staffRepository.update).mock.calls[0];
          expect(updateCall[0]).toBe('existing-staff');
          expect(updateCall[1].workingHours).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: chat-onboarding, Property 13: Service confirmation persists data**
 * **Validates: Requirements 4.8**
 *
 * For any confirmed service list from the interactive card, the system must persist
 * the service data to the tenant's database record.
 */
describe('Service Confirmation Persistence Property', () => {
  // Arbitrary for service name
  const serviceNameArb = fc.string({ minLength: 1, maxLength: 50 })
    .filter(s => s.trim().length > 0);

  // Arbitrary for price (positive number, using integer cents then converting)
  const priceArb = fc.integer({ min: 1, max: 1000000 })
    .map(cents => cents / 100);

  // Arbitrary for duration in minutes (positive integer)
  const durationArb = fc.integer({ min: 5, max: 480 });

  // Arbitrary for a single service item
  const serviceItemArb = fc.record({
    name: serviceNameArb,
    price: priceArb,
    durationMinutes: durationArb,
  });

  // Arbitrary for a list of services
  const servicesArb = fc.array(serviceItemArb, { minLength: 1, maxLength: 10 });

  it('should persist all services to the service repository', async () => {
    await fc.assert(
      fc.asyncProperty(
        servicesArb,
        fc.uuid(),
        async (services, tenantId) => {
          // Arrange
          const serviceRepository = createMockServiceRepository();
          const service = createOnboardingService({ serviceRepository });

          // Act
          await service.saveServices(tenantId, services);

          // Assert: Each service should be created
          expect(serviceRepository.create).toHaveBeenCalledTimes(services.length);

          // Verify each service was created with correct data
          const createCalls = vi.mocked(serviceRepository.create).mock.calls;
          for (let i = 0; i < services.length; i++) {
            const expectedService = services[i];
            const actualCall = createCalls[i][0];

            expect(actualCall.tenantId).toBe(tenantId);
            expect(actualCall.name).toBe(expectedService.name);
            expect(actualCall.price).toBe(expectedService.price);
            expect(actualCall.durationMinutes).toBe(expectedService.durationMinutes);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve service order during persistence', async () => {
    await fc.assert(
      fc.asyncProperty(
        servicesArb,
        fc.uuid(),
        async (services, tenantId) => {
          // Arrange
          const serviceRepository = createMockServiceRepository();
          const service = createOnboardingService({ serviceRepository });

          // Act
          await service.saveServices(tenantId, services);

          // Assert: Services should be created in order
          const createCalls = vi.mocked(serviceRepository.create).mock.calls;
          for (let i = 0; i < services.length; i++) {
            expect(createCalls[i][0].name).toBe(services[i].name);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle empty service list gracefully', async () => {
    // Arrange
    const serviceRepository = createMockServiceRepository();
    const service = createOnboardingService({ serviceRepository });

    // Act
    await service.saveServices('tenant-1', []);

    // Assert: No services should be created
    expect(serviceRepository.create).not.toHaveBeenCalled();
  });
});


/**
 * **Feature: chat-onboarding, Property 17: Deposit enablement conditional on Stripe**
 * **Validates: Requirements 6.2**
 *
 * For any user selection of "Yes" for deposits, if Stripe is not already connected,
 * the system must prompt for Stripe connection before enabling deposits.
 */
describe('Deposit Stripe Dependency Property', () => {
  it('should require Stripe connection before enabling deposits', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        async (tenantId) => {
          // Arrange: Tenant without Stripe connected
          const tenant = createMockTenant({
            id: tenantId,
            settings: { stripeConnected: false },
          });
          const tenantRepository = createMockTenantRepository(tenant);
          const service = createOnboardingService({ tenantRepository });

          // Act
          const result = await service.enableDeposits(tenantId);

          // Assert: Should fail and require Stripe
          expect(result.success).toBe(false);
          expect(result.requiresStripe).toBe(true);
          expect(result.message).toContain('Stripe');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should enable deposits when Stripe is connected', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        async (tenantId) => {
          // Arrange: Tenant with Stripe connected
          const tenant = createMockTenant({
            id: tenantId,
            settings: { stripeConnected: true },
          });
          const tenantRepository = createMockTenantRepository(tenant);
          const service = createOnboardingService({ tenantRepository });

          // Act
          const result = await service.enableDeposits(tenantId);

          // Assert: Should succeed
          expect(result.success).toBe(true);
          expect(result.requiresStripe).toBe(false);
          expect(tenantRepository.updateDepositPreference).toHaveBeenCalledWith(tenantId, true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle missing tenant gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        async (tenantId) => {
          // Arrange: Tenant not found
          const tenantRepository: ITenantRepository = {
            ...createMockTenantRepository(),
            findById: vi.fn().mockResolvedValue(null),
          };
          const service = createOnboardingService({ tenantRepository });

          // Act
          const result = await service.enableDeposits(tenantId);

          // Assert: Should fail gracefully
          expect(result.success).toBe(false);
          expect(result.message).toContain('not found');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should treat missing settings as Stripe not connected', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        async (tenantId) => {
          // Arrange: Tenant with null/empty settings
          const tenant = createMockTenant({
            id: tenantId,
            settings: null,
          });
          const tenantRepository = createMockTenantRepository(tenant);
          const service = createOnboardingService({ tenantRepository });

          // Act
          const result = await service.enableDeposits(tenantId);

          // Assert: Should require Stripe
          expect(result.success).toBe(false);
          expect(result.requiresStripe).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: chat-onboarding, Property 26: Completion marks onboarding finished**
 * **Validates: Requirements 9.2**
 *
 * For any onboarding completion, the system must mark the onboarding as finished
 * in the tenant's database record.
 */
describe('Completion Persistence Property', () => {
  it('should mark both session and tenant as complete', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        async (tenantId) => {
          // Arrange
          const onboardingRepository = createMockOnboardingRepository();
          const tenantRepository = createMockTenantRepository(createMockTenant({ id: tenantId }));
          const service = createOnboardingService({
            onboardingRepository,
            tenantRepository,
          });

          // Act
          await service.completeOnboarding(tenantId);

          // Assert: Both repositories should be called
          expect(onboardingRepository.markComplete).toHaveBeenCalledWith(tenantId);
          expect(tenantRepository.markOnboardingComplete).toHaveBeenCalledWith(tenantId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should report completion status correctly after completing', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        async (tenantId) => {
          // Arrange: Tenant that will be marked complete
          let isComplete = false;
          const tenant = createMockTenant({ id: tenantId, onboardingCompleted: false });
          const tenantRepository: ITenantRepository = {
            ...createMockTenantRepository(tenant),
            findById: vi.fn().mockImplementation(async () => ({
              ...tenant,
              onboardingCompleted: isComplete,
            })),
            markOnboardingComplete: vi.fn().mockImplementation(async () => {
              isComplete = true;
              return { ...tenant, onboardingCompleted: true };
            }),
          };
          const service = createOnboardingService({ tenantRepository });

          // Assert: Initially not complete
          const beforeComplete = await service.isOnboardingComplete(tenantId);
          expect(beforeComplete).toBe(false);

          // Act
          await service.completeOnboarding(tenantId);

          // Assert: Now complete
          const afterComplete = await service.isOnboardingComplete(tenantId);
          expect(afterComplete).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle non-existent tenant gracefully in completion check', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        async (tenantId) => {
          // Arrange: Tenant not found
          const tenantRepository: ITenantRepository = {
            ...createMockTenantRepository(),
            findById: vi.fn().mockResolvedValue(null),
          };
          const service = createOnboardingService({ tenantRepository });

          // Act
          const isComplete = await service.isOnboardingComplete(tenantId);

          // Assert: Should return false for non-existent tenant
          expect(isComplete).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});
