/**
 * Core TypeScript interfaces for chat-based onboarding UI
 * 
 * This module defines the data structures used throughout the chat onboarding flow,
 * including message types, onboarding state machine, and serialization formats.
 */

/**
 * Message types supported in the chat interface
 */
export type MessageType = 
  | 'text'              // Plain text message
  | 'system'            // System notification (e.g., "Verified ✓")
  | 'schedule_card'     // Schedule review interactive card
  | 'service_card'      // Service menu interactive card
  | 'integration_card'  // OAuth connection card
  | 'verification_card' // Phone verification code input
  | 'quick_reply';      // Button options (Yes/Skip)

/**
 * Message sender type
 */
export type MessageSender = 'ava' | 'user';

/**
 * A single message in the chat conversation
 */
export interface Message {
  id: string;
  sender: MessageSender;
  type: MessageType;
  content: string;
  payload?: unknown;  // Type-specific data for cards
  timestamp: Date;
}

/**
 * Onboarding flow steps
 * Note: business_name, email, password steps are handled during signup (Identity.tsx)
 * The chat onboarding starts after the user is authenticated
 */
export type OnboardingStep =
  | 'welcome'
  | 'phone'
  | 'phone_verify'
  | 'schedule'
  | 'schedule_confirm'
  | 'services'
  | 'services_confirm'
  | 'integrations'
  | 'deposits'
  | 'complete';

/**
 * Integration connection status
 */
export interface IntegrationStatus {
  instagram: boolean;
  stripe: boolean;
  calendar: boolean;
}

/**
 * Onboarding state machine
 * Tracks the current step and collected data throughout the onboarding flow
 */
export interface OnboardingState {
  currentStep: OnboardingStep;
  // businessName and email are available from the authenticated session
  phoneNumber: string | null;
  phoneVerified: boolean;
  schedule: DaySchedule[] | null;
  services: ServiceItem[] | null;
  integrations: IntegrationStatus;
  depositsEnabled: boolean;
}

/**
 * Represents a single day's schedule
 * Used for schedule parsing and display
 */
export type DaySchedule = 
  | {
      dayOfWeek: string;      // "Monday", "Tuesday", etc.
      isOpen: true;           // Business is open
      openTime: string;       // Opening time in "HH:MM" 24-hour format
      closeTime: string;      // Closing time in "HH:MM" 24-hour format
    }
  | {
      dayOfWeek: string;      // "Monday", "Tuesday", etc.
      isOpen: false;          // Business is closed
      openTime?: never;       // No opening time when closed
      closeTime?: never;      // No closing time when closed
    };

/**
 * Represents a service offered by the business
 * Used for service parsing and display
 */
export interface ServiceItem {
  name: string;           // Service name (e.g., "Haircut", "Color Treatment")
  price: number;          // Price in dollars (e.g., 50.00)
  durationMinutes: number; // Duration in minutes (e.g., 60)
}

/**
 * Serialized message format for persistence
 * All fields are JSON-compatible primitives
 */
export interface SerializedMessage {
  id: string;
  sender: MessageSender;
  type: MessageType;
  content: string;
  payload: string | null;  // JSON stringified payload
  timestamp: string;       // ISO 8601 format
}

/**
 * Input type for the chat input field
 */
export type InputType = 'text' | 'tel' | 'disabled';
