/**
 * Onboarding Repository
 *
 * Data access layer for onboarding session operations.
 * Uses select instead of include for performance and security.
 *
 * **Pattern:** Repository -> DTO transformation
 * - All database queries use `select` to explicitly specify fields
 * - Returns DTO types, never raw Prisma types
 * - Uses ErrorWithCode subclasses for error handling
 */

import type { PrismaClient } from '@prisma/client';
import { Prisma } from '@prisma/client';
import type { JsonValue, InputJsonValue } from '@prisma/client/runtime/library';
import type {
  OnboardingSession,
  OnboardingStep,
  CreateOnboardingSessionInput,
  IOnboardingRepository,
} from './types';
import { NotFoundError, ValidationError } from '../shared/errors';

/**
 * Convert JsonValue to InputJsonValue for Prisma writes
 * Handles null values by converting to Prisma.JsonNull
 */
function toInputJson(value: JsonValue): InputJsonValue | typeof Prisma.JsonNull {
  if (value === null) {
    return Prisma.JsonNull;
  }
  return value as InputJsonValue;
}

/**
 * Select fields for onboarding session queries
 * Ensures consistent field selection and prevents accidental
 * exposure of sensitive data
 */
const onboardingSessionSelect = {
  id: true,
  tenantId: true,
  currentStep: true,
  messages: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Transform raw Prisma result to OnboardingSession DTO
 * Casts currentStep string to OnboardingStep type
 */
function transformSession(raw: {
  id: string;
  tenantId: string;
  currentStep: string;
  messages: JsonValue;
  createdAt: Date;
  updatedAt: Date;
}): OnboardingSession {
  return {
    ...raw,
    currentStep: raw.currentStep as OnboardingStep,
  };
}

/**
 * OnboardingRepository
 *
 * Implements IOnboardingRepository interface for onboarding session operations.
 * All methods use select queries and return DTO types.
 *
 * **Error Handling:**
 * - Uses NotFoundError for missing sessions (404)
 * - Uses ValidationError for invalid input (400)
 * - Throws Error for unexpected Prisma errors
 *
 * **Database Operations:**
 * - saveSession: Upsert for create or update
 * - loadSession: Find by tenantId (unique)
 * - updateStep: Update current step
 * - updateMessages: Update messages array
 * - markComplete: Mark session as complete
 * - addMessage: Helper to append a single message
 * - getMessages: Helper to retrieve messages only
 */
export class OnboardingRepository implements IOnboardingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Save a new onboarding session or update existing one
   * Uses upsert to handle both create and update scenarios atomically
   *
   * @param data - Session creation input with tenantId, optional currentStep, and messages
   * @returns Created or updated session DTO
   * @throws ValidationError if tenantId is invalid
   *
   * **Database Operation:** Upsert on unique tenantId constraint
   * **Default Values:** currentStep defaults to 'WELCOME', messages defaults to empty array
   */
  async saveSession(data: CreateOnboardingSessionInput): Promise<OnboardingSession> {
    // Validate input
    if (!data.tenantId || data.tenantId.trim() === '') {
      throw new ValidationError('tenantId is required', 'tenantId');
    }

    const session = await this.prisma.onboardingSession.upsert({
      where: {
        tenantId: data.tenantId,
      },
      create: {
        tenantId: data.tenantId,
        currentStep: data.currentStep ?? 'WELCOME',
        messages: data.messages !== undefined ? toInputJson(data.messages) : [],
      },
      update: {
        currentStep: data.currentStep,
        messages: data.messages !== undefined ? toInputJson(data.messages) : undefined,
      },
      select: onboardingSessionSelect,
    });

    return transformSession(session);
  }

  /**
   * Load an onboarding session for a tenant
   *
   * @param tenantId - Tenant UUID
   * @returns Session DTO or null if not found
   *
   * **Database Operation:** Find unique by tenantId
   * **Note:** Returns null instead of throwing for missing sessions
   */
  async loadSession(tenantId: string): Promise<OnboardingSession | null> {
    const session = await this.prisma.onboardingSession.findUnique({
      where: { tenantId },
      select: onboardingSessionSelect,
    });

    if (!session) return null;
    return transformSession(session);
  }

  /**
   * Update the current step of an onboarding session
   *
   * @param tenantId - Tenant UUID
   * @param step - New onboarding step
   * @returns Updated session DTO
   * @throws NotFoundError if session doesn't exist
   *
   * **Database Operation:** Update currentStep field
   * **Error Handling:** P2025 (record not found) converted to NotFoundError
   */
  async updateStep(tenantId: string, step: OnboardingStep): Promise<OnboardingSession> {
    try {
      const session = await this.prisma.onboardingSession.update({
        where: { tenantId },
        data: { currentStep: step },
        select: onboardingSessionSelect,
      });

      return transformSession(session);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundError('OnboardingSession', tenantId);
      }
      throw error;
    }
  }

  /**
   * Update the messages of an onboarding session
   * Replaces the entire messages array with the provided value
   *
   * @param tenantId - Tenant UUID
   * @param messages - New messages array (serialized)
   * @returns Updated session DTO
   * @throws NotFoundError if session doesn't exist
   *
   * **Database Operation:** Update messages field
   * **Error Handling:** P2025 (record not found) converted to NotFoundError
   */
  async updateMessages(tenantId: string, messages: JsonValue): Promise<OnboardingSession> {
    try {
      const session = await this.prisma.onboardingSession.update({
        where: { tenantId },
        data: { messages: toInputJson(messages) },
        select: onboardingSessionSelect,
      });

      return transformSession(session);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundError('OnboardingSession', tenantId);
      }
      throw error;
    }
  }

  /**
   * Mark an onboarding session as complete
   * Sets currentStep to 'COMPLETE'
   *
   * @param tenantId - Tenant UUID
   * @returns Updated session DTO
   * @throws NotFoundError if session doesn't exist
   *
   * **Database Operation:** Update currentStep to 'COMPLETE'
   * **Error Handling:** P2025 (record not found) converted to NotFoundError
   */
  async markComplete(tenantId: string): Promise<OnboardingSession> {
    try {
      const session = await this.prisma.onboardingSession.update({
        where: { tenantId },
        data: { currentStep: 'COMPLETE' },
        select: onboardingSessionSelect,
      });

      return transformSession(session);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundError('OnboardingSession', tenantId);
      }
      throw error;
    }
  }

  /**
   * Add a single message to the session's messages array
   * Helper method that loads, appends, and saves in one operation
   *
   * @param tenantId - Tenant UUID
   * @param message - Message object to append
   * @returns Updated session DTO
   * @throws NotFoundError if session doesn't exist
   *
   * **Database Operation:** Read messages, append new message, update
   * **Use Case:** Adding individual messages without loading entire session in service layer
   */
  async addMessage(tenantId: string, message: unknown): Promise<OnboardingSession> {
    try {
      // First, load the current session
      const current = await this.prisma.onboardingSession.findUnique({
        where: { tenantId },
        select: { messages: true },
      });

      if (!current) {
        throw new NotFoundError('OnboardingSession', tenantId);
      }

      // Parse current messages
      let messages: unknown[] = [];
      if (typeof current.messages === 'string') {
        try {
          messages = JSON.parse(current.messages) as unknown[];
        } catch {
          messages = [];
        }
      } else if (Array.isArray(current.messages)) {
        messages = current.messages as unknown[];
      }

      // Append new message
      messages.push(message);

      // Update session
      const session = await this.prisma.onboardingSession.update({
        where: { tenantId },
        data: { messages: toInputJson(messages as JsonValue) },
        select: onboardingSessionSelect,
      });

      return transformSession(session);
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundError('OnboardingSession', tenantId);
      }
      throw error;
    }
  }

  /**
   * Get messages from a session without returning the full session
   * Helper method for retrieving only the messages array
   *
   * @param tenantId - Tenant UUID
   * @returns Messages array or null if session not found
   *
   * **Database Operation:** Find unique and select only messages field
   * **Use Case:** Loading messages when you don't need other session data
   */
  async getMessages(tenantId: string): Promise<unknown[] | null> {
    const session = await this.prisma.onboardingSession.findUnique({
      where: { tenantId },
      select: { messages: true },
    });

    if (!session) return null;

    // Parse messages if stored as string
    if (typeof session.messages === 'string') {
      try {
        return JSON.parse(session.messages) as unknown[];
      } catch {
        return [];
      }
    }

    return session.messages as unknown[];
  }
}
