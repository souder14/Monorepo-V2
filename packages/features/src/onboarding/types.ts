/**
 * Onboarding feature types
 * 
 * Types and interfaces for onboarding session management.
 */

import type { JsonValue } from '@prisma/client/runtime/library';

export type { JsonValue };

/**
 * Onboarding step states
 */
export type OnboardingStep =
  | 'WELCOME'
  | 'PHONE_VERIFICATION'
  | 'PHONE_VERIFY'
  | 'SCHEDULE_INPUT'
  | 'SCHEDULE_CONFIRM'
  | 'SERVICE_INPUT'
  | 'SERVICE_CONFIRM'
  | 'INTEGRATIONS'
  | 'DEPOSITS'
  | 'COMPLETE';

/**
 * OnboardingSession entity type with selected fields
 */
export interface OnboardingSession {
  id: string;
  tenantId: string;
  currentStep: OnboardingStep;
  messages: JsonValue;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Input for creating a new onboarding session
 */
export interface CreateOnboardingSessionInput {
  tenantId: string;
  currentStep?: OnboardingStep;
  messages?: JsonValue;
}

/**
 * Input for updating an onboarding session
 */
export interface UpdateOnboardingSessionInput {
  currentStep?: OnboardingStep;
  messages?: JsonValue;
}

/**
 * Onboarding repository interface
 */
export interface IOnboardingRepository {
  saveSession(data: CreateOnboardingSessionInput): Promise<OnboardingSession>;
  loadSession(tenantId: string): Promise<OnboardingSession | null>;
  updateStep(tenantId: string, step: OnboardingStep): Promise<OnboardingSession>;
  updateMessages(tenantId: string, messages: JsonValue): Promise<OnboardingSession>;
  markComplete(tenantId: string): Promise<OnboardingSession>;
}
