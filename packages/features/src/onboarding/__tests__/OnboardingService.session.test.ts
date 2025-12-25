/**
 * OnboardingService Session Persistence Tests
 * 
 * Tests for session save and load functionality
 * **Validates: Requirements 10.1, 10.2**
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OnboardingService } from '../OnboardingService';
import type { ILLMProvider } from '../OnboardingService';
import type { IOnboardingRepository, OnboardingSession } from '../types';
import type { ITenantRepository } from '../../tenants/types';
import type { IServiceRepository } from '../../services/types';
import type { IStaffRepository } from '../../staff/types';

describe('OnboardingService - Session Persistence', () => {
  let service: OnboardingService;
  let mockLLMProvider: ILLMProvider;
  let mockOnboardingRepo: IOnboardingRepository;
  let mockTenantRepo: ITenantRepository;
  let mockServiceRepo: IServiceRepository;
  let mockStaffRepo: IStaffRepository;

  beforeEach(() => {
    // Create mock implementations
    mockLLMProvider = {
      parseSchedule: vi.fn(),
      parseServices: vi.fn(),
    };

    mockOnboardingRepo = {
      saveSession: vi.fn(),
      loadSession: vi.fn(),
      updateStep: vi.fn(),
      updateMessages: vi.fn(),
      markComplete: vi.fn(),
    };

    mockTenantRepo = {
      findById: vi.fn(),
      findBySlug: vi.fn(),
      findBySubdomain: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updatePhoneNumber: vi.fn(),
      markPhoneVerified: vi.fn(),
      updateDepositPreference: vi.fn(),
      markOnboardingComplete: vi.fn(),
      updateSettings: vi.fn(),
    };

    mockServiceRepo = {
      findById: vi.fn(),
      findByTenant: vi.fn(),
      findByCategory: vi.fn(),
      findActive: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    };

    mockStaffRepo = {
      findById: vi.fn(),
      findByTenant: vi.fn(),
      findByEmail: vi.fn(),
      findActive: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      upsertDefaultStaff: vi.fn(),
    };

    service = new OnboardingService({
      llmProvider: mockLLMProvider,
      onboardingRepository: mockOnboardingRepo,
      tenantRepository: mockTenantRepo,
      serviceRepository: mockServiceRepo,
      staffRepository: mockStaffRepo,
    });
  });

  describe('saveSession', () => {
    it('should serialize and save messages to repository', async () => {
      // Arrange
      const tenantId = 'tenant-123';
      const messages = [
        {
          id: 'msg-1',
          sender: 'ava' as const,
          type: 'text' as const,
          content: 'Hello!',
          timestamp: new Date('2024-01-01T00:00:00Z'),
        },
        {
          id: 'msg-2',
          sender: 'user' as const,
          type: 'text' as const,
          content: 'Hi there',
          timestamp: new Date('2024-01-01T00:00:01Z'),
        },
      ];
      const currentStep = 'PHONE_VERIFICATION';

      // Act
      await service.saveSession(tenantId, messages, currentStep);

      // Assert
      expect(mockOnboardingRepo.saveSession).toHaveBeenCalledWith({
        tenantId,
        currentStep,
        messages: expect.any(String),
      });

      // Verify messages were serialized to JSON
      const call = vi.mocked(mockOnboardingRepo.saveSession).mock.calls[0][0];
      const serializedMessages = JSON.parse(call.messages as string);
      expect(serializedMessages).toHaveLength(2);
      expect(serializedMessages[0].id).toBe('msg-1');
      expect(serializedMessages[1].id).toBe('msg-2');
    });

    it('should handle messages with payload', async () => {
      // Arrange
      const tenantId = 'tenant-123';
      const messages = [
        {
          id: 'msg-1',
          sender: 'ava' as const,
          type: 'schedule_card' as const,
          content: 'Review your schedule',
          payload: {
            schedule: [
              { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
            ],
          },
          timestamp: new Date('2024-01-01T00:00:00Z'),
        },
      ];
      const currentStep = 'SCHEDULE_CONFIRM';

      // Act
      await service.saveSession(tenantId, messages, currentStep);

      // Assert
      const call = vi.mocked(mockOnboardingRepo.saveSession).mock.calls[0][0];
      const serializedMessages = JSON.parse(call.messages as string);
      expect(serializedMessages[0].payload).toBeDefined();
      expect(serializedMessages[0].payload.schedule).toHaveLength(1);
    });

    it('should handle BigInt values by converting to string', async () => {
      // Arrange
      const tenantId = 'tenant-123';
      const messages = [
        {
          id: 'msg-1',
          sender: 'user' as const,
          type: 'text' as const,
          content: 'Test',
          payload: {
            bigNumber: BigInt(9007199254740991),
          },
          timestamp: new Date('2024-01-01T00:00:00Z'),
        },
      ];
      const currentStep = 'PHONE_VERIFICATION';

      // Act
      await service.saveSession(tenantId, messages, currentStep);

      // Assert
      const call = vi.mocked(mockOnboardingRepo.saveSession).mock.calls[0][0];
      const serializedMessages = JSON.parse(call.messages as string);
      expect(serializedMessages[0].payload.bigNumber).toBe('9007199254740991');
    });

    it('should handle circular references gracefully', async () => {
      // Arrange
      const tenantId = 'tenant-123';
      const circularObj: any = { id: 'msg-1', sender: 'user', type: 'text', content: 'Test' };
      circularObj.self = circularObj; // Create circular reference
      const messages = [circularObj];
      const currentStep = 'PHONE_VERIFICATION';

      // Act
      await service.saveSession(tenantId, messages, currentStep);

      // Assert
      const call = vi.mocked(mockOnboardingRepo.saveSession).mock.calls[0][0];
      const serializedMessages = JSON.parse(call.messages as string);
      expect(serializedMessages[0].self).toBe('[Circular Reference]');
    });

    it('should throw ErrorWithCode on serialization failure', async () => {
      // Arrange
      const tenantId = 'tenant-123';
      const messages = [
        {
          id: 'msg-1',
          // Create an object that will fail JSON.stringify in an unexpected way
          get badGetter() {
            throw new Error('Getter error');
          },
        },
      ];
      const currentStep = 'PHONE_VERIFICATION';

      // Act & Assert
      await expect(service.saveSession(tenantId, messages, currentStep)).rejects.toThrow(
        /Failed to serialize onboarding session messages for tenant tenant-123 at step PHONE_VERIFICATION/
      );
    });
  });

  describe('loadSession', () => {
    it('should load and deserialize messages from repository', async () => {
      // Arrange
      const tenantId = 'tenant-123';
      const savedMessages = [
        {
          id: 'msg-1',
          sender: 'ava',
          type: 'text',
          content: 'Hello!',
          timestamp: new Date('2024-01-01T00:00:00Z'),
        },
      ];
      const mockSession: OnboardingSession = {
        id: 'session-1',
        tenantId,
        currentStep: 'PHONE_VERIFICATION',
        messages: JSON.stringify(savedMessages),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockOnboardingRepo.loadSession).mockResolvedValue(mockSession);

      // Act
      const result = await service.loadSession(tenantId);

      // Assert
      expect(mockOnboardingRepo.loadSession).toHaveBeenCalledWith(tenantId);
      expect(result).not.toBeNull();
      expect(result?.currentStep).toBe('PHONE_VERIFICATION');
      expect(result?.messages).toHaveLength(1);
      expect((result?.messages as any)[0].id).toBe('msg-1');
    });

    it('should return null when no session exists', async () => {
      // Arrange
      const tenantId = 'tenant-123';
      vi.mocked(mockOnboardingRepo.loadSession).mockResolvedValue(null);

      // Act
      const result = await service.loadSession(tenantId);

      // Assert
      expect(result).toBeNull();
    });

    it('should handle messages stored as array (not stringified)', async () => {
      // Arrange
      const tenantId = 'tenant-123';
      const savedMessages = [
        {
          id: 'msg-1',
          sender: 'ava',
          type: 'text',
          content: 'Hello!',
          timestamp: '2024-01-01T00:00:00.000Z',
        },
      ];
      const mockSession: OnboardingSession = {
        id: 'session-1',
        tenantId,
        currentStep: 'PHONE_VERIFICATION',
        messages: savedMessages, // Not stringified
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockOnboardingRepo.loadSession).mockResolvedValue(mockSession);

      // Act
      const result = await service.loadSession(tenantId);

      // Assert
      expect(result).not.toBeNull();
      expect(result?.messages).toHaveLength(1);
    });

    it('should handle malformed JSON gracefully', async () => {
      // Arrange
      const tenantId = 'tenant-123';
      const mockSession: OnboardingSession = {
        id: 'session-1',
        tenantId,
        currentStep: 'PHONE_VERIFICATION',
        messages: 'invalid json{', // Malformed JSON
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockOnboardingRepo.loadSession).mockResolvedValue(mockSession);

      // Act
      const result = await service.loadSession(tenantId);

      // Assert
      expect(result).not.toBeNull();
      expect(result?.messages).toEqual([]); // Should return empty array on parse error
    });
  });

  describe('session round-trip', () => {
    it('should preserve message data through save and load cycle', async () => {
      // Arrange
      const tenantId = 'tenant-123';
      const originalMessages = [
        {
          id: 'msg-1',
          sender: 'ava' as const,
          type: 'text' as const,
          content: 'Hello!',
          timestamp: new Date('2024-01-01T00:00:00Z'),
        },
        {
          id: 'msg-2',
          sender: 'user' as const,
          type: 'text' as const,
          content: 'Hi there',
          payload: { test: 'data' },
          timestamp: new Date('2024-01-01T00:00:01Z'),
        },
      ];
      const currentStep = 'PHONE_VERIFICATION';

      // Mock the repository to return what was saved
      vi.mocked(mockOnboardingRepo.saveSession).mockImplementation(async (data) => {
        vi.mocked(mockOnboardingRepo.loadSession).mockResolvedValue({
          id: 'session-1',
          tenantId: data.tenantId,
          currentStep: data.currentStep || 'WELCOME',
          messages: data.messages || '[]',
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        return {
          id: 'session-1',
          tenantId: data.tenantId,
          currentStep: data.currentStep || 'WELCOME',
          messages: data.messages || '[]',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      });

      // Act
      await service.saveSession(tenantId, originalMessages, currentStep);
      const loaded = await service.loadSession(tenantId);

      // Assert
      expect(loaded).not.toBeNull();
      expect(loaded?.currentStep).toBe(currentStep);
      expect(loaded?.messages).toHaveLength(2);
      
      const loadedMessages = loaded?.messages as any[];
      expect(loadedMessages[0].id).toBe('msg-1');
      expect(loadedMessages[0].content).toBe('Hello!');
      expect(loadedMessages[1].id).toBe('msg-2');
      expect(loadedMessages[1].payload).toEqual({ test: 'data' });
    });
  });
});
