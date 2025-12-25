'use client';

import React, { useEffect, useCallback, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@avabooking/trpc/react';
import ChatContainer from '@/components/onboarding/ChatContainer';
import { useOnboardingStateMachine } from '@/hooks/useOnboardingStateMachine';
import type { Message, OnboardingStep, DaySchedule, ServiceItem, SerializedMessage } from '@/lib/chat-onboarding/types';
import type { IntegrationProvider } from '@/components/onboarding/widgets/IntegrationCard';
import type { QuickReplyOption } from '@/components/onboarding/widgets/QuickReplyButtons';

/**
 * Serialize a message for tRPC transmission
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
 * Deserialize a message from tRPC response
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
 * Chat Onboarding Page
 * 
 * Integrates ChatContainer with session persistence via tRPC.
 * Handles loading and saving of onboarding session state.
 * 
 * **Feature: chat-onboarding**
 * **Validates: Requirements 10.1, 10.2**
 */
export default function ChatOnboardingPage() {
  const router = useRouter();
  const params = useParams();
  const { data: session, status } = useSession();
  const containerRef = useRef<any>(null);
  const hasLoadedSession = useRef(false);

  const tenantSlug = params && typeof params.tenant === 'string' ? params.tenant : '';
  const tenantId = session?.user?.tenantId;

  // tRPC mutations and queries
  const saveSessionMutation = trpc.onboarding.saveSession.useMutation();
  const { data: loadedSession, isLoading: isLoadingSession } = trpc.onboarding.loadSession.useQuery(
    { tenantId: tenantId || '' },
    { 
      enabled: !!tenantId && !hasLoadedSession.current,
      refetchOnWindowFocus: false,
      refetchOnMount: false,
    }
  );

  /**
   * Save session callback for state machine
   * **Validates: Requirements 10.1**
   */
  const handleSaveSession = useCallback(
    async (messages: Message[], currentStep: OnboardingStep) => {
      if (!tenantId) return;

      try {
        const serializedMessages = messages.map(serializeMessage);
        await saveSessionMutation.mutateAsync({
          tenantId,
          messages: serializedMessages,
          currentStep,
        });
      } catch (error) {
        console.error('[ChatOnboardingPage] Failed to save session:', error);
        // Don't throw - session save failures shouldn't block the flow
      }
    },
    [tenantId, saveSessionMutation]
  );

  /**
   * Load session callback for state machine
   * **Validates: Requirements 10.2**
   */
  const handleLoadSession = useCallback(async () => {
    if (!loadedSession || hasLoadedSession.current) {
      return null;
    }

    hasLoadedSession.current = true;

    try {
      const messages = loadedSession.messages.map(deserializeMessage);
      return {
        messages,
        currentStep: loadedSession.currentStep as OnboardingStep,
      };
    } catch (error) {
      console.error('[ChatOnboardingPage] Failed to deserialize session:', error);
      return null;
    }
  }, [loadedSession]);

  // Initialize state machine with callbacks
  const {
    state,
    currentStepLabel,
    progressPercent,
    handleTextInput,
    handleScheduleConfirm,
    handleServiceConfirm,
    handleIntegrationConnect,
    handleIntegrationSkip,
    handleQuickReplySelect,
    startOnboarding,
  } = useOnboardingStateMachine(
    {
      onSaveSession: handleSaveSession,
      onLoadSession: handleLoadSession,
      // TODO: Add other callbacks for parsing, verification, etc.
    },
    'welcome'
  );

  // Start onboarding when component mounts
  useEffect(() => {
    if (status === 'authenticated' && tenantId) {
      startOnboarding();
    }
  }, [status, tenantId, startOnboarding]);

  // Redirect if not authenticated
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push(`/${tenantSlug}/login`);
    }
  }, [status, tenantSlug, router]);

  // Handle completion redirect
  useEffect(() => {
    if (state.currentStep === 'complete') {
      const timeoutId = setTimeout(() => {
        router.push(`/${tenantSlug}/dashboard`);
      }, 3000);

      return () => clearTimeout(timeoutId);
    }
  }, [state.currentStep, tenantSlug, router]);

  // Show loading state
  if (status === 'loading' || isLoadingSession) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Show error if no tenant
  if (!tenantId) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <p className="text-red-600">Error: No tenant found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-slate-50">
      <ChatContainer
        ref={containerRef}
        initialMessages={state.messages}
        initialStep={state.currentStep}
        onSendMessage={handleTextInput}
        onScheduleConfirm={handleScheduleConfirm}
        onServiceConfirm={handleServiceConfirm}
        onIntegrationConnect={handleIntegrationConnect}
        onIntegrationSkip={handleIntegrationSkip}
        onQuickReplySelect={handleQuickReplySelect}
      />
    </div>
  );
}
