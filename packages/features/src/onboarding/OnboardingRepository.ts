/**
 * Onboarding Repository
 * 
 * Data access layer for onboarding session operations.
 * Uses select instead of include for performance and security.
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
 * Transform raw Prisma result to OnboardingSession type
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

export class OnboardingRepository implements IOnboardingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Save a new onboarding session or update existing one
   * Uses upsert to handle both create and update scenarios
   * @param data - Session creation input
   * @returns Created or updated session
   */
  async saveSession(data: CreateOnboardingSessionInput): Promise<OnboardingSession> {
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
   * @param tenantId - Tenant UUID
   * @returns Session or null if not found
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
   * @param tenantId - Tenant UUID
   * @param step - New step
   * @returns Updated session
   * @throws Error if session not found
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
        throw new Error(`Onboarding session not found for tenant ${tenantId}`);
      }
      throw error;
    }
  }

  /**
   * Update the messages of an onboarding session
   * @param tenantId - Tenant UUID
   * @param messages - New messages array
   * @returns Updated session
   * @throws Error if session not found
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
        throw new Error(`Onboarding session not found for tenant ${tenantId}`);
      }
      throw error;
    }
  }

  /**
   * Mark an onboarding session as complete
   * @param tenantId - Tenant UUID
   * @returns Updated session
   * @throws Error if session not found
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
        throw new Error(`Onboarding session not found for tenant ${tenantId}`);
      }
      throw error;
    }
  }
}
