/**
 * Onboarding tRPC Router
 * 
 * Handles chat-based onboarding operations including:
 * - Session persistence (save/load messages)
 * - Phone verification
 * - Schedule and service parsing
 * - Integration OAuth flows
 * - Completion handling
 */

import { z } from 'zod';
import { protectedProcedure, router } from '../trpc';
import { TRPCError } from '@trpc/server';
import {
  OnboardingService,
  OnboardingRepository,
  TenantRepository,
  ServiceRepository,
  StaffRepository,
} from '@avabooking/features';
import type { OnboardingStep } from '@avabooking/features';

/**
 * Message serializer - we'll need to import this from the web app
 * For now, we'll handle serialization inline
 */
export interface SerializedMessage {
  id: string;
  sender: 'ava' | 'user';
  type: string;
  content: string;
  payload: string | null;
  timestamp: string;
}

export interface Message {
  id: string;
  sender: 'ava' | 'user';
  type: string;
  content: string;
  payload?: unknown;
  timestamp: Date;
}

/**
 * Serialize a message
 */
function serializeMessage(message: Message): SerializedMessage {
  return {
    id: message.id,
    sender: message.sender,
    type: message.type,
    content: message.content,
    payload: message.payload !== undefined ? JSON.stringify(message.payload) : null,
    timestamp: message.timestamp.toISOString(),
  };
}

/**
 * Deserialize a message
 */
function deserializeMessage(serialized: SerializedMessage): Message {
  let payload: unknown | undefined;
  
  if (serialized.payload !== null) {
    try {
      payload = JSON.parse(serialized.payload);
    } catch (error) {
      console.warn(`Failed to parse payload for message ${serialized.id}`, error);
      payload = undefined;
    }
  }

  return {
    id: serialized.id,
    sender: serialized.sender,
    type: serialized.type,
    content: serialized.content,
    payload,
    timestamp: new Date(serialized.timestamp),
  };
}

/**
 * Extract safe, non-sensitive diagnostic info from a message for logging.
 * Redacts all content, IDs, and payloads that may contain PII.
 */
function getSafeMessageDiagnostics(obj: unknown): {
  hasId: boolean;
  senderType: string;
  hasType: boolean;
  contentLength: number;
  hasPayload: boolean;
  timestampType: string;
  structureType: string;
} {
  if (!obj || typeof obj !== 'object') {
    return {
      hasId: false,
      senderType: 'none',
      hasType: false,
      contentLength: 0,
      hasPayload: false,
      timestampType: 'none',
      structureType: typeof obj,
    };
  }

  const msg = obj as Record<string, unknown>;
  const content = msg.content;

  return {
    hasId: typeof msg.id === 'string',
    senderType: typeof msg.sender === 'string' ? 'present' : 'none',
    hasType: typeof msg.type === 'string',
    contentLength: typeof content === 'string' ? content.length : 0,
    hasPayload: msg.payload !== undefined && msg.payload !== null,
    timestampType: msg.timestamp instanceof Date ? 'Date' : typeof msg.timestamp,
    structureType: Array.isArray(obj) ? 'array' : 'object',
  };
}

/**
 * Type guard to validate if an object is a valid Message
 */
function isValidMessage(obj: unknown): obj is Message {
  if (!obj || typeof obj !== 'object') return false;

  const msg = obj as Record<string, unknown>;

  return (
    typeof msg.id === 'string' &&
    (msg.sender === 'ava' || msg.sender === 'user') &&
    typeof msg.type === 'string' &&
    typeof msg.content === 'string' &&
    msg.timestamp instanceof Date
  );
}

/**
 * Validate and filter messages array from session data
 */
function validateMessages(messages: unknown): Message[] {
  if (!Array.isArray(messages)) {
    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Session messages data is corrupted: expected array',
    });
  }

  const validMessages: Message[] = [];
  const invalidIndices: number[] = [];

  messages.forEach((msg, index) => {
    if (isValidMessage(msg)) {
      validMessages.push(msg);
    } else {
      invalidIndices.push(index);
      const diagnostics = getSafeMessageDiagnostics(msg);
      console.error(
        `Invalid message at index ${index}: ${JSON.stringify(diagnostics)}`
      );
    }
  });

  if (invalidIndices.length > 0) {
    console.warn(
      `Filtered out ${invalidIndices.length} invalid message(s) from session at indices: ${invalidIndices.join(', ')}`
    );
  }

  return validMessages;
}

/**
 * Message schema for validation
 */
const messageSchema = z.object({
  id: z.string(),
  sender: z.enum(['ava', 'user']),
  type: z.enum(['text', 'system', 'schedule_card', 'service_card', 'integration_card', 'verification_card', 'quick_reply']),
  content: z.string(),
  payload: z.string().nullable(),
  timestamp: z.string(),
});

/**
 * Onboarding step schema
 */
const onboardingStepSchema = z.enum([
  'welcome',
  'phone',
  'phone_verify',
  'schedule',
  'schedule_confirm',
  'services',
  'services_confirm',
  'integrations',
  'deposits',
  'complete',
]);

/**
 * Map frontend step format to backend format
 */
function mapStepToBackend(step: string): OnboardingStep {
  const stepMap: Record<string, OnboardingStep> = {
    'welcome': 'WELCOME',
    'phone': 'PHONE_VERIFICATION',
    'phone_verify': 'PHONE_VERIFY',
    'schedule': 'SCHEDULE_INPUT',
    'schedule_confirm': 'SCHEDULE_CONFIRM',
    'services': 'SERVICE_INPUT',
    'services_confirm': 'SERVICE_CONFIRM',
    'integrations': 'INTEGRATIONS',
    'deposits': 'DEPOSITS',
    'complete': 'COMPLETE',
  };
  return stepMap[step] || 'WELCOME';
}

/**
 * Map backend step format to frontend format
 */
function mapStepToFrontend(step: string): string {
  const stepMap: Record<string, string> = {
    'WELCOME': 'welcome',
    'PHONE_VERIFICATION': 'phone',
    'PHONE_VERIFY': 'phone_verify',
    'SCHEDULE_INPUT': 'schedule',
    'SCHEDULE_CONFIRM': 'schedule_confirm',
    'SERVICE_INPUT': 'services',
    'SERVICE_CONFIRM': 'services_confirm',
    'INTEGRATIONS': 'integrations',
    'DEPOSITS': 'deposits',
    'COMPLETE': 'complete',
  };
  return stepMap[step] || step;
}

export const onboardingRouter = router({
  /**
   * Save session messages to persistence
   * **Validates: Requirements 10.1**
   */
  saveSession: protectedProcedure
    .input(
      z.object({
        tenantId: z.string().uuid(),
        messages: z.array(messageSchema),
        currentStep: onboardingStepSchema,
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { tenantId, messages, currentStep } = input;

      // Verify user has access to this tenant
      if (ctx.user.tenantId !== tenantId) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You do not have access to this tenant',
        });
      }

      // Deserialize messages from SerializedMessage format to Message format
      const deserializedMessages: Message[] = messages.map((msg) =>
        deserializeMessage(msg as SerializedMessage)
      );

      // Create service instance
      const onboardingService = new OnboardingService({
        onboardingRepository: new OnboardingRepository(ctx.prisma),
        tenantRepository: new TenantRepository(ctx.prisma),
        serviceRepository: new ServiceRepository(ctx.prisma),
        staffRepository: new StaffRepository(ctx.prisma),
      });

      // Map frontend step to backend step
      const backendStep = mapStepToBackend(currentStep);

      // Save session
      await onboardingService.saveSession(
        tenantId,
        deserializedMessages,
        backendStep
      );

      return { success: true };
    }),

  /**
   * Load session from persistence
   * **Validates: Requirements 10.2**
   */
  loadSession: protectedProcedure
    .input(
      z.object({
        tenantId: z.string().uuid(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { tenantId } = input;

      // Verify user has access to this tenant
      if (ctx.user.tenantId !== tenantId) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You do not have access to this tenant',
        });
      }

      // Create service instance
      const onboardingService = new OnboardingService({
        onboardingRepository: new OnboardingRepository(ctx.prisma),
        tenantRepository: new TenantRepository(ctx.prisma),
        serviceRepository: new ServiceRepository(ctx.prisma),
        staffRepository: new StaffRepository(ctx.prisma),
      });

      // Load session
      const session = await onboardingService.loadSession(tenantId);

      if (!session) {
        return null;
      }

      // Validate messages structure at runtime
      const validatedMessages = validateMessages(session.messages);

      // Serialize messages to SerializedMessage format
      const serializedMessages: SerializedMessage[] = validatedMessages.map((msg) =>
        serializeMessage(msg)
      );

      // Map backend step to frontend step
      const frontendStep = mapStepToFrontend(session.currentStep);

      return {
        messages: serializedMessages,
        currentStep: frontendStep,
      };
    }),
});
