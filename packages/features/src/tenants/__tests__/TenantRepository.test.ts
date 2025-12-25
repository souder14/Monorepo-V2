import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TenantRepository } from '../TenantRepository';

/**
 * Unit tests for TenantRepository onboarding methods
 * Tests phone number, verification, deposit, and onboarding completion
 * **Validates: Requirements 2.2, 6.4, 9.2**
 */
describe('TenantRepository - Onboarding Methods', () => {
  // Mock Prisma client
  const mockPrisma = {
    tenant: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };

  let repository: TenantRepository;

  const baseTenant = {
    id: 'tenant-123',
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
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new TenantRepository(mockPrisma as never);
  });

  describe('findById', () => {
    it('should find tenant by id', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue(baseTenant);

      const result = await repository.findById('tenant-123');

      expect(result).toEqual(baseTenant);
      expect(mockPrisma.tenant.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tenant-123' },
        })
      );
    });

    it('should return null if tenant not found', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue(null);

      const result = await repository.findById('non-existent');

      expect(result).toBeNull();
      expect(mockPrisma.tenant.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'non-existent' },
        })
      );
    });
  });

  describe('updatePhoneNumber', () => {
    it('should update tenant phone number', async () => {
      const phoneNumber = '+1234567890';
      const mockTenant = { ...baseTenant, phoneNumber };

      mockPrisma.tenant.update.mockResolvedValue(mockTenant);

      const result = await repository.updatePhoneNumber('tenant-123', phoneNumber);

      expect(result.phoneNumber).toBe(phoneNumber);
      expect(mockPrisma.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tenant-123' },
          data: { phoneNumber },
        })
      );
    });
  });

  describe('markPhoneVerified', () => {
    it('should mark phone as verified when phone number exists', async () => {
      const mockTenant = { ...baseTenant, phoneVerified: true, phoneNumber: '+1234567890' };

      // Mock finding the tenant with a phone number
      mockPrisma.tenant.findUnique.mockResolvedValue({ phoneNumber: '+1234567890' });
      mockPrisma.tenant.update.mockResolvedValue(mockTenant);

      const result = await repository.markPhoneVerified('tenant-123');

      expect(result.phoneVerified).toBe(true);
      expect(mockPrisma.tenant.findUnique).toHaveBeenCalledWith({
        where: { id: 'tenant-123' },
        select: { phoneNumber: true },
      });
      expect(mockPrisma.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tenant-123' },
          data: { phoneVerified: true },
        })
      );
    });

    it('should throw error when phone number is missing', async () => {
      // Mock finding the tenant without a phone number
      mockPrisma.tenant.findUnique.mockResolvedValue({ phoneNumber: null });

      await expect(repository.markPhoneVerified('tenant-123'))
        .rejects
        .toThrow('Cannot verify phone number: No phone number set for tenant');

      expect(mockPrisma.tenant.findUnique).toHaveBeenCalledWith({
        where: { id: 'tenant-123' },
        select: { phoneNumber: true },
      });
      expect(mockPrisma.tenant.update).not.toHaveBeenCalled();
    });
  });

  describe('updateDepositPreference', () => {
    it('should enable deposits', async () => {
      const mockTenant = { ...baseTenant, depositEnabled: true };

      mockPrisma.tenant.update.mockResolvedValue(mockTenant);

      const result = await repository.updateDepositPreference('tenant-123', true);

      expect(result.depositEnabled).toBe(true);
      expect(mockPrisma.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tenant-123' },
          data: { depositEnabled: true },
        })
      );
    });

    it('should disable deposits', async () => {
      const mockTenant = { ...baseTenant, depositEnabled: false };

      mockPrisma.tenant.update.mockResolvedValue(mockTenant);

      const result = await repository.updateDepositPreference('tenant-123', false);

      expect(result.depositEnabled).toBe(false);
      expect(mockPrisma.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tenant-123' },
          data: { depositEnabled: false },
        })
      );
    });
  });

  describe('markOnboardingComplete', () => {
    it('should mark onboarding as complete with timestamp when not completed', async () => {
      const completedAt = new Date();
      const mockTenant = {
        ...baseTenant,
        onboardingCompleted: true,
        onboardingCompletedAt: completedAt,
      };

      // Mock finding the tenant (not completed yet)
      mockPrisma.tenant.findUnique.mockResolvedValue({ ...baseTenant, onboardingCompleted: false });
      mockPrisma.tenant.update.mockResolvedValue(mockTenant);

      const result = await repository.markOnboardingComplete('tenant-123');

      expect(result.onboardingCompleted).toBe(true);
      expect(result.onboardingCompletedAt).toBeDefined();
      
      // Verify findUnique was called
      expect(mockPrisma.tenant.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tenant-123' },
          select: { onboardingCompleted: true },
        })
      );

      // Verify update included the timestamp
      expect(mockPrisma.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tenant-123' },
          data: expect.objectContaining({
            onboardingCompleted: true,
            onboardingCompletedAt: expect.any(Date),
          }),
        })
      );
    });

    it('should not update timestamp if already completed', async () => {
      const existingCompletedAt = new Date('2024-01-01');
      const mockTenant = {
        ...baseTenant,
        onboardingCompleted: true,
        onboardingCompletedAt: existingCompletedAt,
      };

      // Mock finding the tenant (already completed)
      mockPrisma.tenant.findUnique.mockResolvedValue({
        ...baseTenant,
        onboardingCompleted: true
      });
      mockPrisma.tenant.update.mockResolvedValue(mockTenant);

      const result = await repository.markOnboardingComplete('tenant-123');

      expect(result.onboardingCompleted).toBe(true);

      // Verify findUnique was called
      expect(mockPrisma.tenant.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tenant-123' },
          select: { onboardingCompleted: true },
        })
      );

      // Verify update DID NOT include the timestamp
      expect(mockPrisma.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tenant-123' },
          data: expect.objectContaining({
            onboardingCompleted: true,
          }),
        })
      );

      // Explicitly check that onboardingCompletedAt is NOT in the update data
      const updateCall = mockPrisma.tenant.update.mock.calls[0];
      expect(updateCall[0].data).not.toHaveProperty('onboardingCompletedAt');
    });
  });
});
