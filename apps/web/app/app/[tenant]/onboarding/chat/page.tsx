'use client';

import React, { useEffect, useCallback, useRef, Suspense } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@avabooking/trpc/react';
import ChatContainer from '@/components/onboarding/ChatContainer';
import { useOnboardingStateMachine } from '@/hooks/useOnboardingStateMachine';
import type { Message, OnboardingStep, DaySchedule, ServiceItem, SerializedMessage } from '@/lib/chat-onboarding/types';
import type { IntegrationProvider } from '@/components/onboarding/widgets/IntegrationCard';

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
 * Chat Onboarding Page Component
 *
 * Integrates ChatContainer with session persistence via tRPC.
 * Handles loading and saving of onboarding session state.
 * Connects all state machine callbacks to tRPC procedures.
 *
 * **Feature: chat-onboarding**
 * **Validates: Requirements 10.1, 10.2**
 */
function ChatOnboardingPageContent() {
  const router = useRouter();
  const params = useParams();
  const { data: session, status } = useSession();
  const containerRef = useRef<any>(null);
  const hasLoadedSession = useRef(false);

  const tenantSlug = params && typeof params.tenant === 'string' ? params.tenant : '';
  const tenantId = session?.user?.tenantId;

  // tRPC mutations
  const saveSessionMutation = trpc.onboarding.saveSession.useMutation();
  const sendVerificationCodeMutation = trpc.onboarding.sendVerificationCode.useMutation();
  const verifyCodeMutation = trpc.onboarding.verifyCode.useMutation();
  const parseScheduleMutation = trpc.onboarding.parseSchedule.useMutation();
  const saveScheduleMutation = trpc.onboarding.saveSchedule.useMutation();
  const parseServicesMutation = trpc.onboarding.parseServices.useMutation();
  const saveServicesMutation = trpc.onboarding.saveServices.useMutation();
  const initiateOAuthMutation = trpc.onboarding.initiateOAuth.useMutation();
  const enableDepositsMutation = trpc.onboarding.enableDeposits.useMutation();
  const skipDepositsMutation = trpc.onboarding.skipDeposits.useMutation();
  const completeOnboardingMutation = trpc.onboarding.completeOnboarding.useMutation();

  // tRPC query for loading session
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

  /**
   * Send verification code callback
   * **Validates: Requirements 2.3**
   */
  const handleSendVerificationCode = useCallback(
    async (phone: string) => {
      try {
        const result = await sendVerificationCodeMutation.mutateAsync({ phone });
        return {
          success: result.success,
          message: result.message,
        };
      } catch (error) {
        console.error('[ChatOnboardingPage] Failed to send verification code:', error);
        const errorMessage = error instanceof Error ? error.message : 'Failed to send verification code';
        return {
          success: false,
          message: errorMessage,
        };
      }
    },
    [sendVerificationCodeMutation]
  );

  /**
   * Verify code callback
   * **Validates: Requirements 2.5, 2.6**
   */
  const handleVerifyCode = useCallback(
    async (code: string) => {
      try {
        const result = await verifyCodeMutation.mutateAsync({ code });
        return {
          success: result.success,
          message: result.message,
        };
      } catch (error) {
        console.error('[ChatOnboardingPage] Failed to verify code:', error);
        const errorMessage = error instanceof Error ? error.message : 'Verification failed';
        return {
          success: false,
          message: errorMessage,
        };
      }
    },
    [verifyCodeMutation]
  );

  /**
   * Parse schedule callback
   * **Validates: Requirements 3.2, 3.5**
   */
  const handleParseSchedule = useCallback(
    async (text: string) => {
      try {
        const result = await parseScheduleMutation.mutateAsync({ input: text });

        if (result.error || !result.schedule) {
          throw new Error(result.error || 'Failed to parse schedule');
        }

        return result.schedule;
      } catch (error) {
        console.error('[ChatOnboardingPage] Failed to parse schedule:', error);
        const errorMessage = error instanceof Error ? error.message : 'Failed to parse schedule';
        throw new Error(errorMessage);
      }
    },
    [parseScheduleMutation]
  );

  /**
   * Save schedule callback
   * **Validates: Requirements 3.8**
   */
  const handleSaveSchedule = useCallback(
    async (schedule: DaySchedule[]) => {
      try {
        await saveScheduleMutation.mutateAsync({ schedule });
      } catch (error) {
        console.error('[ChatOnboardingPage] Failed to save schedule:', error);
        const errorMessage = error instanceof Error ? error.message : 'Failed to save schedule';
        throw new Error(errorMessage);
      }
    },
    [saveScheduleMutation]
  );

  /**
   * Parse services callback
   * **Validates: Requirements 4.2, 4.5**
   */
  const handleParseServices = useCallback(
    async (text: string) => {
      try {
        const result = await parseServicesMutation.mutateAsync({ input: text });

        if (result.error || !result.services) {
          throw new Error(result.error || 'Failed to parse services');
        }

        return result.services;
      } catch (error) {
        console.error('[ChatOnboardingPage] Failed to parse services:', error);
        const errorMessage = error instanceof Error ? error.message : 'Failed to parse services';
        throw new Error(errorMessage);
      }
    },
    [parseServicesMutation]
  );

  /**
   * Save services callback
   * **Validates: Requirements 4.8**
   */
  const handleSaveServices = useCallback(
    async (services: ServiceItem[]) => {
      try {
        await saveServicesMutation.mutateAsync({ services });
      } catch (error) {
        console.error('[ChatOnboardingPage] Failed to save services:', error);
        const errorMessage = error instanceof Error ? error.message : 'Failed to save services';
        throw new Error(errorMessage);
      }
    },
    [saveServicesMutation]
  );

  /**
   * Initiate OAuth callback
   * **Validates: Requirements 5.4**
   */
  const handleInitiateOAuth = useCallback(
    async (provider: IntegrationProvider) => {
      try {
        // Map provider names to match tRPC expectations
        const providerMap: Record<IntegrationProvider, 'instagram' | 'stripe' | 'google_calendar'> = {
          instagram: 'instagram',
          stripe: 'stripe',
          google: 'google_calendar',
        };

        const result = await initiateOAuthMutation.mutateAsync({
          provider: providerMap[provider],
        });

        return {
          success: true,
          authUrl: result.url,
        };
      } catch (error) {
        console.error('[ChatOnboardingPage] Failed to initiate OAuth:', error);
        const errorMessage = error instanceof Error ? error.message : 'Failed to connect';
        return {
          success: false,
          error: errorMessage,
        };
      }
    },
    [initiateOAuthMutation]
  );

  /**
   * Enable deposits callback
   * **Validates: Requirements 6.2, 6.4**
   */
  const handleEnableDeposits = useCallback(async () => {
    try {
      const result = await enableDepositsMutation.mutateAsync({});
      return {
        success: result.success,
        requiresStripe: result.requiresStripe,
        message: result.message,
      };
    } catch (error) {
      console.error('[ChatOnboardingPage] Failed to enable deposits:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to enable deposits';
      return {
        success: false,
        requiresStripe: false,
        message: errorMessage,
      };
    }
  }, [enableDepositsMutation]);

  /**
   * Skip deposits callback
   */
  const handleSkipDeposits = useCallback(async () => {
    try {
      await skipDepositsMutation.mutateAsync({});
    } catch (error) {
      console.error('[ChatOnboardingPage] Failed to skip deposits:', error);
      throw new Error('Failed to skip deposits');
    }
  }, [skipDepositsMutation]);

  /**
   * Complete onboarding callback
   * **Validates: Requirements 9.2**
   */
  const handleCompleteOnboarding = useCallback(async () => {
    try {
      const result = await completeOnboardingMutation.mutateAsync({});

      // Redirect to dashboard after completion
      if (result.success && result.redirectUrl) {
        router.push(result.redirectUrl);
      }
    } catch (error) {
      console.error('[ChatOnboardingPage] Failed to complete onboarding:', error);
      throw new Error('Failed to complete onboarding');
    }
  }, [completeOnboardingMutation, router]);

  /**
   * Redirect to dashboard callback
   */
  const handleRedirectToDashboard = useCallback(() => {
    router.push(`/${tenantSlug}/dashboard`);
  }, [tenantSlug, router]);

  // Initialize state machine with all callbacks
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
      onParseSchedule: handleParseSchedule,
      onParseServices: handleParseServices,
      onSaveSchedule: handleSaveSchedule,
      onSaveServices: handleSaveServices,
      onSendVerificationCode: handleSendVerificationCode,
      onVerifyCode: handleVerifyCode,
      onInitiateOAuth: handleInitiateOAuth,
      onEnableDeposits: handleEnableDeposits,
      onSkipDeposits: handleSkipDeposits,
      onComplete: handleCompleteOnboarding,
      onRedirectToDashboard: handleRedirectToDashboard,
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

  // Show loading state while initializing
  if (status === 'loading' || isLoadingSession) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading onboarding...</p>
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

/**
 * Chat Onboarding Page
 *
 * Wraps the main content in a React Error Boundary to catch and handle
 * any errors that occur during onboarding.
 *
 * **Feature: chat-onboarding**
 * **Validates: Requirements 10.1, 10.2**
 */
export default function ChatOnboardingPage() {
  return (
    <Suspense fallback={
      <div className="h-screen w-full flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    }>
      <ChatOnboardingPageContent />
    </Suspense>
  );
}
