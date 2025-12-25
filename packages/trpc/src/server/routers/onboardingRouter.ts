/**
 * Onboarding tRPC Router
 *
 * Handles chat-based onboarding operations including:
 * - Session persistence (save/load messages)
 * - Phone verification with rate limiting
 * - Schedule and service parsing via LLM
 * - Integration OAuth flows
 * - Deposit configuration
 * - Completion handling
 */

import { z } from 'zod';
import { protectedProcedure, router } from '../trpc';
import { TRPCError } from '@trpc/server';
import { withErrorMapping } from '../errorMapper';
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

  /**
   * Send verification code to phone number
   * **Validates: Requirements 2.3**
   *
   * Rate limiting: Max 3 requests per hour per phone number
   */
  sendVerificationCode: protectedProcedure
    .input(
      z.object({
        phone: z.string().min(10, 'Phone number must be at least 10 characters'),
      })
    )
    .mutation(
      withErrorMapping(async ({ ctx, input }) => {
        const { phone } = input;
        const tenantId = ctx.user.tenantId;

        // Check rate limit - last verification timestamp
        const tenant = await new TenantRepository(ctx.prisma).findById(tenantId);
        if (!tenant) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Tenant not found',
          });
        }

        // Check if there's a recent verification attempt
        const settings = tenant.settings as Record<string, unknown> | null;
        const lastVerificationAttempt = settings?.lastVerificationAttempt as number | undefined;
        const verificationAttempts = (settings?.verificationAttempts as number | undefined) ?? 0;

        const now = Date.now();
        const oneHour = 60 * 60 * 1000;

        // Reset counter if more than an hour has passed
        if (lastVerificationAttempt && now - lastVerificationAttempt > oneHour) {
          // Reset attempts counter
          await new TenantRepository(ctx.prisma).updateSettings(tenantId, {
            ...settings,
            verificationAttempts: 0,
            lastVerificationAttempt: undefined,
          });
        } else if (verificationAttempts >= 3) {
          // Rate limit exceeded
          throw new TRPCError({
            code: 'TOO_MANY_REQUESTS',
            message: 'Too many verification attempts. Please try again later.',
          });
        }

        // Create service instance
        const onboardingService = new OnboardingService({
          onboardingRepository: new OnboardingRepository(ctx.prisma),
          tenantRepository: new TenantRepository(ctx.prisma),
          serviceRepository: new ServiceRepository(ctx.prisma),
          staffRepository: new StaffRepository(ctx.prisma),
        });

        // Send verification code
        const result = await onboardingService.sendVerificationCode(tenantId, phone);

        if (result.success) {
          // Increment attempt counter
          await new TenantRepository(ctx.prisma).updateSettings(tenantId, {
            ...settings,
            verificationAttempts: verificationAttempts + 1,
            lastVerificationAttempt: now,
          });
        }

        return result;
      })
    ),

  /**
   * Verify phone verification code
   * **Validates: Requirements 2.5, 2.6**
   */
  verifyCode: protectedProcedure
    .input(
      z.object({
        code: z.string().regex(/^\d{4}$/, 'Code must be 4 digits'),
      })
    )
    .mutation(
      withErrorMapping(async ({ ctx, input }) => {
        const { code } = input;
        const tenantId = ctx.user.tenantId;

        // Create service instance
        const onboardingService = new OnboardingService({
          onboardingRepository: new OnboardingRepository(ctx.prisma),
          tenantRepository: new TenantRepository(ctx.prisma),
          serviceRepository: new ServiceRepository(ctx.prisma),
          staffRepository: new StaffRepository(ctx.prisma),
        });

        // Verify code
        const result = await onboardingService.verifyCode(tenantId, code);

        // Reset rate limit on successful verification
        if (result.success) {
          const tenant = await new TenantRepository(ctx.prisma).findById(tenantId);
          if (tenant) {
            const settings = tenant.settings as Record<string, unknown> | null;
            await new TenantRepository(ctx.prisma).updateSettings(tenantId, {
              ...settings,
              verificationAttempts: 0,
              lastVerificationAttempt: undefined,
            });
          }
        }

        return result;
      })
    ),

  /**
   * Parse natural language schedule input
   * **Validates: Requirements 3.2, 3.5**
   */
  parseSchedule: protectedProcedure
    .input(
      z.object({
        input: z.string().min(5, 'Schedule description is too short'),
      })
    )
    .mutation(
      withErrorMapping(async ({ ctx, input }) => {
        const { input: scheduleInput } = input;
        const tenantId = ctx.user.tenantId;

        // Create service instance with LLM provider
        // Note: LLM provider needs to be injected via environment
        const onboardingService = new OnboardingService({
          onboardingRepository: new OnboardingRepository(ctx.prisma),
          tenantRepository: new TenantRepository(ctx.prisma),
          serviceRepository: new ServiceRepository(ctx.prisma),
          staffRepository: new StaffRepository(ctx.prisma),
          // llmProvider: new LLMProvider(), // TODO: Inject LLM provider
        });

        // Parse schedule
        const result = await onboardingService.parseSchedule(scheduleInput);

        if (!result.success) {
          // Return error in a user-friendly format
          return {
            schedule: null,
            error: result.error,
          };
        }

        return {
          schedule: result.data,
          error: null,
        };
      })
    ),

  /**
   * Parse natural language services input
   * **Validates: Requirements 4.2, 4.5**
   */
  parseServices: protectedProcedure
    .input(
      z.object({
        input: z.string().min(5, 'Services description is too short'),
      })
    )
    .mutation(
      withErrorMapping(async ({ ctx, input }) => {
        const { input: servicesInput } = input;
        const tenantId = ctx.user.tenantId;

        // Create service instance with LLM provider
        const onboardingService = new OnboardingService({
          onboardingRepository: new OnboardingRepository(ctx.prisma),
          tenantRepository: new TenantRepository(ctx.prisma),
          serviceRepository: new ServiceRepository(ctx.prisma),
          staffRepository: new StaffRepository(ctx.prisma),
          // llmProvider: new LLMProvider(), // TODO: Inject LLM provider
        });

        // Parse services
        const result = await onboardingService.parseServices(servicesInput);

        if (!result.success) {
          // Return error in a user-friendly format
          return {
            services: null,
            error: result.error,
          };
        }

        return {
          services: result.data,
          error: null,
        };
      })
    ),

  /**
   * Save parsed schedule to database
   * **Validates: Requirements 3.8**
   */
  saveSchedule: protectedProcedure
    .input(
      z.object({
        schedule: z.array(
          z.union([
            z.object({
              dayOfWeek: z.string(),
              isOpen: z.literal(true),
              openTime: z.string(),
              closeTime: z.string(),
            }),
            z.object({
              dayOfWeek: z.string(),
              isOpen: z.literal(false),
            }),
          ])
        ),
      })
    )
    .mutation(
      withErrorMapping(async ({ ctx, input }) => {
        const { schedule } = input;
        const tenantId = ctx.user.tenantId;

        // Create service instance
        const onboardingService = new OnboardingService({
          onboardingRepository: new OnboardingRepository(ctx.prisma),
          tenantRepository: new TenantRepository(ctx.prisma),
          serviceRepository: new ServiceRepository(ctx.prisma),
          staffRepository: new StaffRepository(ctx.prisma),
        });

        // Save schedule
        await onboardingService.saveSchedule(tenantId, schedule);

        return { success: true };
      })
    ),

  /**
   * Save parsed services to database
   * **Validates: Requirements 4.8**
   */
  saveServices: protectedProcedure
    .input(
      z.object({
        services: z.array(
          z.object({
            name: z.string().min(1, 'Service name is required'),
            price: z.number().nonnegative('Price must be non-negative'),
            durationMinutes: z.number().int().positive('Duration must be positive'),
          })
        ),
      })
    )
    .mutation(
      withErrorMapping(async ({ ctx, input }) => {
        const { services } = input;
        const tenantId = ctx.user.tenantId;

        // Create service instance
        const onboardingService = new OnboardingService({
          onboardingRepository: new OnboardingRepository(ctx.prisma),
          tenantRepository: new TenantRepository(ctx.prisma),
          serviceRepository: new ServiceRepository(ctx.prisma),
          staffRepository: new StaffRepository(ctx.prisma),
        });

        // Save services
        await onboardingService.saveServices(tenantId, services);

        return { success: true };
      })
    ),

  /**
   * Initiate OAuth flow for integrations
   * **Validates: Requirements 5.4**
   */
  initiateOAuth: protectedProcedure
    .input(
      z.object({
        provider: z.enum(['instagram', 'stripe', 'google_calendar']),
        redirectUri: z.string().url().optional(),
      })
    )
    .mutation(
      withErrorMapping(async ({ ctx, input }) => {
        const { provider, redirectUri } = input;
        const tenantId = ctx.user.tenantId;

        // Default redirect URI if not provided
        const defaultRedirectUri = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/onboarding/oauth/callback`;

        // Create service instance
        const onboardingService = new OnboardingService({
          onboardingRepository: new OnboardingRepository(ctx.prisma),
          tenantRepository: new TenantRepository(ctx.prisma),
          serviceRepository: new ServiceRepository(ctx.prisma),
          staffRepository: new StaffRepository(ctx.prisma),
        });

        // Map provider names to service expectations
        const providerMap: Record<string, 'instagram' | 'stripe' | 'google'> = {
          instagram: 'instagram',
          stripe: 'stripe',
          google_calendar: 'google',
        };

        // Initiate OAuth
        const result = await onboardingService.initiateOAuth(
          providerMap[provider],
          tenantId,
          redirectUri || defaultRedirectUri
        );

        if (!result.success || !result.authUrl) {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: result.error || 'Failed to initiate OAuth flow',
          });
        }

        return { url: result.authUrl };
      })
    ),

  /**
   * Handle OAuth callback
   * **Validates: Requirements 5.4**
   */
  handleOAuthCallback: protectedProcedure
    .input(
      z.object({
        provider: z.string(),
        code: z.string(),
        state: z.string(),
      })
    )
    .mutation(
      withErrorMapping(async ({ ctx, input }) => {
        const { provider, code, state } = input;
        const tenantId = ctx.user.tenantId;

        // Create service instance
        const onboardingService = new OnboardingService({
          onboardingRepository: new OnboardingRepository(ctx.prisma),
          tenantRepository: new TenantRepository(ctx.prisma),
          serviceRepository: new ServiceRepository(ctx.prisma),
          staffRepository: new StaffRepository(ctx.prisma),
        });

        // Map provider names to service expectations
        const providerMap: Record<string, 'instagram' | 'stripe' | 'google'> = {
          instagram: 'instagram',
          stripe: 'stripe',
          google_calendar: 'google',
        };

        const mappedProvider = providerMap[provider];
        if (!mappedProvider) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: `Unknown provider: ${provider}`,
          });
        }

        // Handle OAuth callback
        const result = await onboardingService.handleOAuthCallback(
          mappedProvider,
          code,
          tenantId
        );

        if (!result.success) {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: result.error || 'Failed to complete OAuth flow',
          });
        }

        return {
          success: true,
          message: `${provider} connected successfully!`,
        };
      })
    ),

  /**
   * Enable deposit feature
   * **Validates: Requirements 6.2, 6.4**
   */
  enableDeposits: protectedProcedure
    .input(z.object({}))
    .mutation(
      withErrorMapping(async ({ ctx }) => {
        const tenantId = ctx.user.tenantId;

        // Create service instance
        const onboardingService = new OnboardingService({
          onboardingRepository: new OnboardingRepository(ctx.prisma),
          tenantRepository: new TenantRepository(ctx.prisma),
          serviceRepository: new ServiceRepository(ctx.prisma),
          staffRepository: new StaffRepository(ctx.prisma),
        });

        // Enable deposits
        const result = await onboardingService.enableDeposits(tenantId);

        return {
          success: result.success,
          requiresStripe: result.requiresStripe,
          message: result.message,
        };
      })
    ),

  /**
   * Skip deposit setup
   */
  skipDeposits: protectedProcedure
    .input(z.object({}))
    .mutation(
      withErrorMapping(async ({ ctx }) => {
        const tenantId = ctx.user.tenantId;

        // Create service instance
        const onboardingService = new OnboardingService({
          onboardingRepository: new OnboardingRepository(ctx.prisma),
          tenantRepository: new TenantRepository(ctx.prisma),
          serviceRepository: new ServiceRepository(ctx.prisma),
          staffRepository: new StaffRepository(ctx.prisma),
        });

        // Skip deposits
        await onboardingService.skipDeposits(tenantId);

        return { success: true };
      })
    ),

  /**
   * Complete onboarding flow
   * **Validates: Requirements 9.2**
   */
  completeOnboarding: protectedProcedure
    .input(z.object({}))
    .mutation(
      withErrorMapping(async ({ ctx }) => {
        const tenantId = ctx.user.tenantId;

        // Create service instance
        const onboardingService = new OnboardingService({
          onboardingRepository: new OnboardingRepository(ctx.prisma),
          tenantRepository: new TenantRepository(ctx.prisma),
          serviceRepository: new ServiceRepository(ctx.prisma),
          staffRepository: new StaffRepository(ctx.prisma),
        });

        // Complete onboarding
        await onboardingService.completeOnboarding(tenantId);

        // Determine redirect URL based on tenant slug
        const tenant = await new TenantRepository(ctx.prisma).findById(tenantId);
        const redirectUrl = tenant
          ? `/${tenant.slug}/dashboard`
          : '/dashboard';

        return {
          success: true,
          redirectUrl,
        };
      })
    ),
});
