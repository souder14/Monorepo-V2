'use client';

import React from 'react';
import { cn } from '../../../lib/utils';
import type { DaySchedule, ServiceItem, MessageType } from '../../../lib/chat-onboarding/types';
import { ScheduleEditor } from './ScheduleEditor';
import { ServiceEditor } from './ServiceEditor';
import { IntegrationCard, type IntegrationProvider } from './IntegrationCard';
import { QuickReplyButtons, type QuickReplyOption } from './QuickReplyButtons';

/**
 * Payload types for different card types
 */
export interface ScheduleCardPayload {
  schedule: DaySchedule[];
}

export interface ServiceCardPayload {
  services: ServiceItem[];
}

export interface IntegrationCardPayload {
  provider: IntegrationProvider;
  isConnecting?: boolean;
}

export interface QuickReplyCardPayload {
  options: QuickReplyOption[];
}

export interface VerificationCardPayload {
  phoneNumber: string;
}

/**
 * Union type for all card payloads
 */
export type CardPayload =
  | ScheduleCardPayload
  | ServiceCardPayload
  | IntegrationCardPayload
  | QuickReplyCardPayload
  | VerificationCardPayload;

/**
 * Callback types for different card actions
 */
export interface InteractiveCardCallbacks {
  onScheduleConfirm?: (schedule: DaySchedule[]) => void;
  onScheduleChange?: (schedule: DaySchedule[]) => void;
  onServiceConfirm?: (services: ServiceItem[]) => void;
  onServiceChange?: (services: ServiceItem[]) => void;
  onIntegrationConnect?: (provider: IntegrationProvider) => void;
  onIntegrationSkip?: (provider: IntegrationProvider) => void;
  onQuickReplySelect?: (option: QuickReplyOption) => void;
  onVerificationSubmit?: (code: string) => void;
}

interface InteractiveCardProps {
  /** The type of card to render */
  type: MessageType;
  /** The payload data for the card */
  payload: CardPayload;
  /** Callbacks for card interactions */
  callbacks: InteractiveCardCallbacks;
  /** Whether the card is disabled */
  disabled?: boolean;
  /** Optional className for additional styling */
  className?: string;
}

/**
 * Type guard for schedule card payload
 */
function isSchedulePayload(payload: CardPayload): payload is ScheduleCardPayload {
  return 'schedule' in payload && Array.isArray((payload as ScheduleCardPayload).schedule);
}

/**
 * Type guard for service card payload
 */
function isServicePayload(payload: CardPayload): payload is ServiceCardPayload {
  return 'services' in payload && Array.isArray((payload as ServiceCardPayload).services);
}

/**
 * Type guard for integration card payload
 */
function isIntegrationPayload(payload: CardPayload): payload is IntegrationCardPayload {
  return 'provider' in payload && typeof (payload as IntegrationCardPayload).provider === 'string';
}

/**
 * Type guard for quick reply card payload
 */
function isQuickReplyPayload(payload: CardPayload): payload is QuickReplyCardPayload {
  return 'options' in payload && Array.isArray((payload as QuickReplyCardPayload).options);
}

/**
 * InteractiveCard wrapper component routes to the correct card type
 * based on the message type and handles card confirmation callbacks.
 *
 * Feature: chat-onboarding
 * Validates: Requirements 3.4, 4.4
 */
export const InteractiveCard: React.FC<InteractiveCardProps> = ({
  type,
  payload,
  callbacks,
  disabled = false,
  className,
}) => {
  // Route to the correct card component based on type
  switch (type) {
    case 'schedule_card':
      if (isSchedulePayload(payload)) {
        return (
          <ScheduleEditor
            schedule={payload.schedule}
            onChange={callbacks.onScheduleChange || (() => {})}
            onConfirm={callbacks.onScheduleConfirm || (() => {})}
            className={className}
          />
        );
      }
      break;

    case 'service_card':
      if (isServicePayload(payload)) {
        return (
          <ServiceEditor
            services={payload.services}
            onChange={callbacks.onServiceChange || (() => {})}
            onConfirm={callbacks.onServiceConfirm || (() => {})}
            className={className}
          />
        );
      }
      break;

    case 'integration_card':
      if (isIntegrationPayload(payload)) {
        return (
          <IntegrationCard
            provider={payload.provider}
            onConnect={callbacks.onIntegrationConnect || (() => {})}
            onSkip={callbacks.onIntegrationSkip || (() => {})}
            isConnecting={payload.isConnecting}
            className={className}
          />
        );
      }
      break;

    case 'quick_reply':
      if (isQuickReplyPayload(payload)) {
        return (
          <QuickReplyButtons
            options={payload.options}
            onSelect={callbacks.onQuickReplySelect || (() => {})}
            disabled={disabled}
            className={className}
          />
        );
      }
      break;

    case 'verification_card':
      // Verification card will be implemented in a later task
      return (
        <div
          className={cn(
            'w-full p-4 bg-white border border-slate-200 rounded-2xl shadow-sm text-center text-slate-500',
            className
          )}
        >
          Verification card (to be implemented)
        </div>
      );

    case 'text':
    case 'system':
      // Text and system messages don't have interactive cards
      return null;

    default:
      return null;
  }

  // If payload doesn't match expected type, return null
  return null;
};

export default InteractiveCard;
