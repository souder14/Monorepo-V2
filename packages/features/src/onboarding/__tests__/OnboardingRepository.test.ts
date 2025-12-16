import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OnboardingRepository } from '../OnboardingRepository';
import type { OnboardingStep } from '../types';
import { Prisma } from '@prisma/client';

/**
 * Unit tests for OnboardingRepository
 * Tests CRUD operations for onboarding sessions
 * **Validates: Requirements 9.2**
 */
describe('OnboardingRepository', () => {
  // Mock Prisma client
  const mockPrisma = {
    onboardingSession: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
  };

  let repository: OnboardingRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new OnboardingRepository(mockPrisma as never);
  });

  describe('saveSession', () => {
    it('should upsert session directly using tenantId', async () => {
      const tenantId = 'tenant-123';
      const mockSession = {
        id: 'session-1',
        tenantId,
        currentStep: 'WELCOME',
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.onboardingSession.upsert.mockResolvedValue(mockSession);

      const result = await repository.saveSession({ tenantId });

      expect(result.tenantId).toBe(tenantId);
      expect(mockPrisma.onboardingSession.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId },
          create: expect.objectContaining({ tenantId }),
          update: expect.any(Object),
        })
      );
    });
  });

  describe('loadSession', () => {
    it('should return session when found', async () => {
      const tenantId = 'tenant-123';
      const mockSession = {
        id: 'session-1',
        tenantId,
        currentStep: 'SCHEDULE_INPUT',
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.onboardingSession.findUnique.mockResolvedValue(mockSession);

      const result = await repository.loadSession(tenantId);

      expect(result).not.toBeNull();
      expect(result?.tenantId).toBe(tenantId);
      expect(result?.currentStep).toBe('SCHEDULE_INPUT');
      expect(mockPrisma.onboardingSession.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenantId } })
      );
    });

    it('should return null when session not found', async () => {
      mockPrisma.onboardingSession.findUnique.mockResolvedValue(null);

      const result = await repository.loadSession('non-existent-tenant');

      expect(result).toBeNull();
    });
  });

  describe('updateStep', () => {
    it('should update the current step', async () => {
      const tenantId = 'tenant-123';
      const newStep: OnboardingStep = 'SERVICE_INPUT';
      const mockSession = {
        id: 'session-1',
        tenantId,
        currentStep: newStep,
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.onboardingSession.update.mockResolvedValue(mockSession);

      const result = await repository.updateStep(tenantId, newStep);

      expect(result.currentStep).toBe(newStep);
      expect(mockPrisma.onboardingSession.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId },
          data: { currentStep: newStep },
        })
      );
    });

    it('should throw error when session not found', async () => {
      const error = new Prisma.PrismaClientKnownRequestError('Record not found', {
        code: 'P2025',
        clientVersion: '5.0.0',
      });
      mockPrisma.onboardingSession.update.mockRejectedValue(error);

      await expect(
        repository.updateStep('non-existent-tenant', 'WELCOME')
      ).rejects.toThrow('Onboarding session not found');
    });
  });

  describe('updateMessages', () => {
    it('should update messages array', async () => {
      const tenantId = 'tenant-123';
      const newMessages = [{ id: '1', content: 'Hello' }, { id: '2', content: 'World' }];
      const mockSession = {
        id: 'session-1',
        tenantId,
        currentStep: 'WELCOME',
        messages: newMessages,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.onboardingSession.update.mockResolvedValue(mockSession);

      const result = await repository.updateMessages(tenantId, newMessages);

      expect(result.messages).toEqual(newMessages);
      expect(mockPrisma.onboardingSession.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId },
          data: expect.any(Object),
        })
      );
    });

    it('should throw error when session not found', async () => {
      const error = new Prisma.PrismaClientKnownRequestError('Record not found', {
        code: 'P2025',
        clientVersion: '5.0.0',
      });
      mockPrisma.onboardingSession.update.mockRejectedValue(error);

      await expect(
        repository.updateMessages('non-existent-tenant', [])
      ).rejects.toThrow('Onboarding session not found');
    });
  });

  describe('markComplete', () => {
    it('should mark session as complete', async () => {
      const tenantId = 'tenant-123';
      const mockSession = {
        id: 'session-1',
        tenantId,
        currentStep: 'COMPLETE',
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.onboardingSession.update.mockResolvedValue(mockSession);

      const result = await repository.markComplete(tenantId);

      expect(result.currentStep).toBe('COMPLETE');
      expect(mockPrisma.onboardingSession.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId },
          data: { currentStep: 'COMPLETE' },
        })
      );
    });

    it('should throw error when session not found', async () => {
      const error = new Prisma.PrismaClientKnownRequestError('Record not found', {
        code: 'P2025',
        clientVersion: '5.0.0',
      });
      mockPrisma.onboardingSession.update.mockRejectedValue(error);

      await expect(
        repository.markComplete('non-existent-tenant')
      ).rejects.toThrow('Onboarding session not found');
    });
  });
});
