'use client';

import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import type {
  Message,
  OnboardingStep,
  DaySchedule,
  ServiceItem,
  MessageType,
} from '../lib/chat-onboarding/types';
import type { IntegrationProvider } from '../components/onboarding/widgets/IntegrationCard';
import type { QuickReplyOption } from '../components/onboarding/widgets/QuickReplyButtons';
import { DEPOSIT_OPTIONS } from '../components/onboarding/widgets/QuickReplyButtons';

/**
 * State machine transitions for onboarding flow
 * Maps current step to next step
 */
const STATE_TRANSITIONS: Record<OnboardingStep, OnboardingStep | null> = {
  welcome: 'phone',
  phone: 'phone_verify',
  phone_verify: 'schedule',
  schedule: 'schedule_confirm',
  schedule_confirm: 'services',
  services: 'services_confirm',
  services_confirm: 'integrations',
  integrations: 'deposits',
  deposits: 'complete',
  complete: null,
};

/**
 * Step labels for progress indicator
 */
const STEP_LABELS: Record<OnboardingStep, string> = {
  welcome: 'Welcome',
  phone: 'Phone Number',
  phone_verify: 'Verification',
  schedule: 'Schedule',
  schedule_confirm: 'Confirm Schedule',
  services: 'Services',
  services_confirm: 'Confirm Services',
  integrations: 'Integrations',
  deposits: 'Deposits',
  complete: 'Complete',
};

/**
 * Ordered list of steps for progress calculation
 */
const STEP_ORDER: OnboardingStep[] = [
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
];

/**
 * Integration providers to offer during onboarding
 */
const INTEGRATION_PROVIDERS: IntegrationProvider[] = ['instagram', 'stripe', 'google'];

/**
 * Ava's prompts for each step
 */
const AVA_PROMPTS: Record<OnboardingStep, string> = {
  welcome: "Hi! I'm Ava, your AI assistant. I'll help you set up your business in just a few minutes. Let's get started! 🎉",
  phone: "First, what's your phone number? I'll use this to send you important updates about your bookings.",
  phone_verify: "Great! I've sent a verification code to your phone. Please enter the 4-digit code below.",
  schedule: "Now let's set up your working hours. Just describe your schedule in your own words, like \"Monday to Friday 9am-5pm, Saturday 10am-2pm, closed Sunday\".",
  schedule_confirm: "Here's what I understood. Feel free to make any changes, then confirm when you're ready.",
  services: "What services do you offer? List them with prices and duration, like \"Haircut $50 (60 min), Color $120 (90 min)\".",
  services_confirm: "Here are your services. You can edit them or add more, then confirm when ready.",
  integrations: "Would you like to connect any of these services to enhance your business?",
  deposits: "Would you like to enable deposits to protect against no-shows?",
  complete: "You're all set! 🎊 Your business is ready to accept bookings. Taking you to your dashboard...",
};

/**
 * Input types expected for each step
 */
type StepInputType = 'text' | 'card' | 'button' | 'none';

const STEP_INPUT_TYPES: Record<OnboardingStep, StepInputType> = {
  welcome: 'none',
  phone: 'text',
  phone_verify: 'card',
  schedule: 'text',
  schedule_confirm: 'card',
  services: 'text',
  services_confirm: 'card',
  integrations: 'card',
  deposits: 'button',
  complete: 'none',
};

/**
 * Callbacks for external service interactions
 */
export interface OnboardingCallbacks {
  /** Parse schedule text using LLM */
  onParseSchedule?: (text: string) => Promise<DaySchedule[]>;
  /** Parse services text using LLM */
  onParseServices?: (text: string) => Promise<ServiceItem[]>;
  /** Save confirmed schedule */
  onSaveSchedule?: (schedule: DaySchedule[]) => Promise<void>;
  /** Save confirmed services */
  onSaveServices?: (services: ServiceItem[]) => Promise<void>;
  /** Send phone verification code */
  onSendVerificationCode?: (phone: string) => Promise<{ success: boolean; message: string }>;
  /** Verify phone code */
  onVerifyCode?: (code: string) => Promise<{ success: boolean; message: string }>;
  /** Initiate OAuth for integration */
  onInitiateOAuth?: (provider: IntegrationProvider) => Promise<{ success: boolean; authUrl?: string; error?: string }>;
  /** Enable deposits */
  onEnableDeposits?: () => Promise<{ success: boolean; requiresStripe: boolean; message: string }>;
  /** Skip deposits */
  onSkipDeposits?: () => Promise<void>;
  /** Complete onboarding */
  onComplete?: () => Promise<void>;
  /** Redirect to dashboard */
  onRedirectToDashboard?: () => void;
  /** Save session messages to persistence */
  onSaveSession?: (messages: Message[], currentStep: OnboardingStep) => Promise<void>;
  /** Load session from persistence */
  onLoadSession?: () => Promise<{ messages: Message[]; currentStep: OnboardingStep } | null>;
}

/**
 * State machine state
 */
export interface OnboardingMachineState {
  currentStep: OnboardingStep;
  messages: Message[];
  isTyping: boolean;
  isProcessing: boolean;
  error: string | null;
  phoneNumber: string | null;
  schedule: DaySchedule[] | null;
  services: ServiceItem[] | null;
  currentIntegrationIndex: number;
  integrationsConnected: Record<IntegrationProvider, boolean>;
  depositsEnabled: boolean;
}

/**
 * Return type for the state machine hook
 */
export interface UseOnboardingStateMachineReturn {
  /** Current state */
  state: OnboardingMachineState;
  /** Current step label */
  currentStepLabel: string;
  /** Progress percentage (0-100) */
  progressPercent: number;
  /** Total number of steps */
  totalSteps: number;
  /** Current step number (1-based) */
  currentStepNumber: number;
  /** Whether text input should be shown */
  showTextInput: boolean;
  /** Handle user text input */
  handleTextInput: (text: string) => Promise<void>;
  /** Handle schedule confirmation */
  handleScheduleConfirm: (schedule: DaySchedule[]) => Promise<void>;
  /** Handle service confirmation */
  handleServiceConfirm: (services: ServiceItem[]) => Promise<void>;
  /** Handle integration connect */
  handleIntegrationConnect: (provider: IntegrationProvider) => Promise<void>;
  /** Handle integration skip */
  handleIntegrationSkip: (provider: IntegrationProvider) => Promise<void>;
  /** Handle quick reply selection */
  handleQuickReplySelect: (option: QuickReplyOption) => Promise<void>;
  /** Handle verification code submission */
  handleVerificationSubmit: (code: string) => Promise<void>;
  /** Start the onboarding flow */
  startOnboarding: () => Promise<void>;
  /** Load session from persistence */
  loadSession: () => Promise<boolean>;
  /** Reset the state machine */
  reset: () => void;
}

/**
 * Generate a unique message ID
 */
function generateMessageId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Create an Ava message
 */
function createAvaMessage(
  content: string,
  type: MessageType = 'text',
  payload?: unknown
): Message {
  return {
    id: generateMessageId('ava'),
    sender: 'ava',
    type,
    content,
    payload,
    timestamp: new Date(),
  };
}

/**
 * Create a user message
 */
function createUserMessage(content: string): Message {
  return {
    id: generateMessageId('user'),
    sender: 'user',
    type: 'text',
    content,
    timestamp: new Date(),
  };
}

/**
 * useOnboardingStateMachine hook
 * 
 * Manages the state machine for the chat-based onboarding flow.
 * Handles state transitions, user input processing, and Ava responses.
 * 
 * **Feature: chat-onboarding**
 * **Validates: Requirements 3.1, 4.1, 5.1, 6.1**
 */
export function useOnboardingStateMachine(
  callbacks: OnboardingCallbacks = {},
  initialStep: OnboardingStep = 'welcome'
): UseOnboardingStateMachineReturn {
  // State
  const [state, setState] = useState<OnboardingMachineState>({
    currentStep: initialStep,
    messages: [],
    isTyping: false,
    isProcessing: false,
    error: null,
    phoneNumber: null,
    schedule: null,
    services: null,
    currentIntegrationIndex: 0,
    integrationsConnected: {
      instagram: false,
      stripe: false,
      google: false,
    },
    depositsEnabled: false,
  });

  // Ref to track if onboarding has started
  const hasStarted = useRef(false);
  
  // Ref to track if session has been loaded
  const sessionLoaded = useRef(false);

  /**
   * Save session to persistence
   * **Validates: Requirements 10.1**
   */
  const saveSession = useCallback(async (messages: Message[], currentStep: OnboardingStep) => {
    if (callbacks.onSaveSession) {
      try {
        await callbacks.onSaveSession(messages, currentStep);
      } catch (error) {
        console.error('[useOnboardingStateMachine] Failed to save session:', error);
        // Don't throw - session save failures shouldn't block the flow
      }
    }
  }, [callbacks]);

  /**
   * Effect to persist session when messages or currentStep change
   * **Validates: Requirements 10.1**
   */
  useEffect(() => {
    // Only save if we have messages (avoid saving empty initial state)
    if (state.messages.length > 0) {
      saveSession(state.messages, state.currentStep);
    }
  }, [state.messages, state.currentStep, saveSession]);

  /**
   * Add a message to the state
   * **Validates: Requirements 10.1**
   */
  const addMessage = useCallback((message: Message) => {
    setState((prev) => ({
      ...prev,
      messages: [...prev.messages, message],
    }));
  }, []);

  /**
   * Show typing indicator, then add Ava's message
   * **Validates: Requirements 10.1**
   */
  const showTypingThenMessage = useCallback(
    async (message: Message, delay = 1000) => {
      setState((prev) => ({ ...prev, isTyping: true }));
      await new Promise((resolve) => setTimeout(resolve, delay));
      setState((prev) => ({
        ...prev,
        isTyping: false,
        messages: [...prev.messages, message],
      }));
    },
    []
  );

  /**
   * Set error state
   */
  const setError = useCallback((error: string | null) => {
    setState((prev) => ({ ...prev, error }));
  }, []);

  /**
   * Transition to the next step
   * **Validates: Requirements 10.1**
   */
  const transitionToStep = useCallback(
    async (
      nextStep: OnboardingStep,
      data?: {
        schedule?: DaySchedule[] | null;
        services?: ServiceItem[] | null;
        phoneNumber?: string | null;
      }
    ) => {
      setState((prev) => ({ ...prev, currentStep: nextStep, error: null }));

      // Show Ava's prompt for the new step
      const prompt = AVA_PROMPTS[nextStep];
      let messageType: MessageType = 'text';
      let payload: unknown = undefined;

      // Determine message type and payload based on step
      if (nextStep === 'schedule_confirm') {
        messageType = 'schedule_card';
        payload = { schedule: data?.schedule };
      } else if (nextStep === 'services_confirm') {
        messageType = 'service_card';
        payload = { services: data?.services };
      } else if (nextStep === 'integrations') {
        messageType = 'integration_card';
        payload = { provider: INTEGRATION_PROVIDERS[0] };
      } else if (nextStep === 'deposits') {
        messageType = 'quick_reply';
        payload = { options: DEPOSIT_OPTIONS };
      } else if (nextStep === 'phone_verify') {
        messageType = 'verification_card';
        payload = { phoneNumber: data?.phoneNumber };
      }

      const avaMessage = createAvaMessage(prompt, messageType, payload);
      await showTypingThenMessage(avaMessage);

      // Handle auto-advance for complete step
      if (nextStep === 'complete') {
        // Call completion callback
        if (callbacks.onComplete) {
          await callbacks.onComplete();
        }
        // Redirect after delay
        setTimeout(() => {
          if (callbacks.onRedirectToDashboard) {
            callbacks.onRedirectToDashboard();
          }
        }, 3000);
      }
    },
    [showTypingThenMessage, callbacks]
  );

  /**
   * Load session from persistence
   * **Validates: Requirements 10.2**
   */
  const loadSession = useCallback(async (): Promise<boolean> => {
    if (sessionLoaded.current) return false;
    sessionLoaded.current = true;

    if (callbacks.onLoadSession) {
      try {
        const session = await callbacks.onLoadSession();
        if (session) {
          setState((prev) => ({
            ...prev,
            messages: session.messages,
            currentStep: session.currentStep,
          }));
          return true;
        }
      } catch (error) {
        console.error('[useOnboardingStateMachine] Failed to load session:', error);
      }
    }
    return false;
  }, [callbacks]);

  /**
   * Start the onboarding flow
   * **Validates: Requirements 10.2**
   */
  const startOnboarding = useCallback(async () => {
    if (hasStarted.current) return;
    hasStarted.current = true;

    // Try to load existing session first
    const sessionRestored = await loadSession();
    
    // If no session was restored, start fresh
    if (!sessionRestored) {
      const welcomeMessage = createAvaMessage(AVA_PROMPTS.welcome);
      await showTypingThenMessage(welcomeMessage);

      // Auto-advance to phone step after welcome
      setTimeout(async () => {
        await transitionToStep('phone');
      }, 1500);
    }
  }, [showTypingThenMessage, transitionToStep, loadSession]);

  /**
   * Handle text input based on current step
   */
  const handleTextInput = useCallback(
    async (text: string) => {
      const trimmedText = text.trim();
      if (!trimmedText) return;

      // Add user message
      addMessage(createUserMessage(trimmedText));
      setState((prev) => ({ ...prev, isProcessing: true, error: null }));

      try {
        switch (state.currentStep) {
          case 'phone': {
            // Send verification code
            if (callbacks.onSendVerificationCode) {
              const result = await callbacks.onSendVerificationCode(trimmedText);
              if (result.success) {
                setState((prev) => ({ ...prev, phoneNumber: trimmedText }));
                await transitionToStep('phone_verify', { phoneNumber: trimmedText });
              } else {
                setError(result.message);
                const errorMessage = createAvaMessage(result.message);
                await showTypingThenMessage(errorMessage, 500);
              }
            } else {
              // No callback, just advance
              setState((prev) => ({ ...prev, phoneNumber: trimmedText }));
              await transitionToStep('phone_verify', { phoneNumber: trimmedText });
            }
            break;
          }

          case 'schedule': {
            // Parse schedule using LLM
            if (callbacks.onParseSchedule) {
              try {
                const schedule = await callbacks.onParseSchedule(trimmedText);
                setState((prev) => ({ ...prev, schedule }));
                await transitionToStep('schedule_confirm', { schedule });
              } catch (err) {
                const errorMsg = err instanceof Error ? err.message : 'Failed to parse schedule';
                setError(errorMsg);
                const errorMessage = createAvaMessage(
                  `I couldn't understand that schedule. ${errorMsg} Try something like "Monday to Friday 9am-5pm, Saturday 10am-2pm, closed Sunday".`
                );
                await showTypingThenMessage(errorMessage, 500);
              }
            } else {
              // No callback, create default schedule
              const defaultSchedule: DaySchedule[] = [
                { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
                { dayOfWeek: 'Tuesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
                { dayOfWeek: 'Wednesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
                { dayOfWeek: 'Thursday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
                { dayOfWeek: 'Friday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
                { dayOfWeek: 'Saturday', isOpen: false },
                { dayOfWeek: 'Sunday', isOpen: false },
              ];
              setState((prev) => ({ ...prev, schedule: defaultSchedule }));
              await transitionToStep('schedule_confirm', { schedule: defaultSchedule });
            }
            break;
          }

          case 'services': {
            // Parse services using LLM
            if (callbacks.onParseServices) {
              try {
                const services = await callbacks.onParseServices(trimmedText);
                setState((prev) => ({ ...prev, services }));
                await transitionToStep('services_confirm', { services });
              } catch (err) {
                const errorMsg = err instanceof Error ? err.message : 'Failed to parse services';
                setError(errorMsg);
                const errorMessage = createAvaMessage(
                  `I couldn't understand those services. ${errorMsg} Try something like "Haircut $50 (60 min), Color $120 (90 min)".`
                );
                await showTypingThenMessage(errorMessage, 500);
              }
            } else {
              // No callback, create default services
              const defaultServices: ServiceItem[] = [
                { name: 'Consultation', price: 0, durationMinutes: 30 },
              ];
              setState((prev) => ({ ...prev, services: defaultServices }));
              await transitionToStep('services_confirm', { services: defaultServices });
            }
            break;
          }

          default:
            // Unexpected text input for current step
            const unexpectedMessage = createAvaMessage(
              "I'm not sure what to do with that. Let me help you with the current step."
            );
            await showTypingThenMessage(unexpectedMessage, 500);
        }
      } finally {
        setState((prev) => ({ ...prev, isProcessing: false }));
      }
    },
    [
      state.currentStep,
      addMessage,
      setError,
      showTypingThenMessage,
      transitionToStep,
      callbacks,
    ]
  );

  /**
   * Handle schedule confirmation
   */
  const handleScheduleConfirm = useCallback(
    async (schedule: DaySchedule[]) => {
      setState((prev) => ({ ...prev, isProcessing: true, error: null }));

      try {
        // Save schedule
        if (callbacks.onSaveSchedule) {
          await callbacks.onSaveSchedule(schedule);
        }

        setState((prev) => ({ ...prev, schedule }));

        // Show confirmation message
        const confirmMessage = createAvaMessage('Great! Your schedule has been saved. ✓', 'system');
        await showTypingThenMessage(confirmMessage, 500);

        // Advance to services step
        await transitionToStep('services');
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to save schedule';
        setError(errorMsg);
        const errorMessage = createAvaMessage(`Something went wrong: ${errorMsg}. Please try again.`);
        await showTypingThenMessage(errorMessage, 500);
      } finally {
        setState((prev) => ({ ...prev, isProcessing: false }));
      }
    },
    [callbacks, setError, showTypingThenMessage, transitionToStep]
  );

  /**
   * Handle service confirmation
   */
  const handleServiceConfirm = useCallback(
    async (services: ServiceItem[]) => {
      setState((prev) => ({ ...prev, isProcessing: true, error: null }));

      try {
        // Save services
        if (callbacks.onSaveServices) {
          await callbacks.onSaveServices(services);
        }

        setState((prev) => ({ ...prev, services }));

        // Show confirmation message
        const confirmMessage = createAvaMessage('Perfect! Your services have been saved. ✓', 'system');
        await showTypingThenMessage(confirmMessage, 500);

        // Advance to integrations step
        await transitionToStep('integrations');
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to save services';
        setError(errorMsg);
        const errorMessage = createAvaMessage(`Something went wrong: ${errorMsg}. Please try again.`);
        await showTypingThenMessage(errorMessage, 500);
      } finally {
        setState((prev) => ({ ...prev, isProcessing: false }));
      }
    },
    [callbacks, setError, showTypingThenMessage, transitionToStep]
  );

  /**
   * Advance to next integration or deposits step
   */
  const advanceIntegration = useCallback(async () => {
    const nextIndex = state.currentIntegrationIndex + 1;

    if (nextIndex < INTEGRATION_PROVIDERS.length) {
      // Show next integration
      setState((prev) => ({ ...prev, currentIntegrationIndex: nextIndex }));
      const nextProvider = INTEGRATION_PROVIDERS[nextIndex];
      const integrationMessage = createAvaMessage(
        `How about connecting ${nextProvider.charAt(0).toUpperCase() + nextProvider.slice(1)}?`,
        'integration_card',
        { provider: nextProvider }
      );
      await showTypingThenMessage(integrationMessage);
    } else {
      // All integrations done, move to deposits
      await transitionToStep('deposits');
    }
  }, [state.currentIntegrationIndex, showTypingThenMessage, transitionToStep]);

  /**
   * Handle integration connect
   */
  const handleIntegrationConnect = useCallback(
    async (provider: IntegrationProvider) => {
      setState((prev) => ({ ...prev, isProcessing: true, error: null }));

      try {
        if (callbacks.onInitiateOAuth) {
          const result = await callbacks.onInitiateOAuth(provider);
          if (result.success && result.authUrl) {
            // Open OAuth URL in new window/tab
            window.open(result.authUrl, '_blank');
            
            // Mark as connected (in real app, this would be confirmed via callback)
            setState((prev) => ({
              ...prev,
              integrationsConnected: {
                ...prev.integrationsConnected,
                [provider]: true,
              },
            }));

            // Show success message
            const successMessage = createAvaMessage(
              `${provider.charAt(0).toUpperCase() + provider.slice(1)} connected successfully! ✓`,
              'system'
            );
            await showTypingThenMessage(successMessage, 500);
          } else {
            setError(result.error || 'Failed to connect');
            const errorMessage = createAvaMessage(
              result.error || 'Failed to connect. Please try again.'
            );
            await showTypingThenMessage(errorMessage, 500);
          }
        }

        // Move to next integration or deposits
        await advanceIntegration();
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to connect';
        setError(errorMsg);
        const errorMessage = createAvaMessage(`Connection failed: ${errorMsg}. Please try again.`);
        await showTypingThenMessage(errorMessage, 500);
      } finally {
        setState((prev) => ({ ...prev, isProcessing: false }));
      }
    },
    [callbacks, setError, showTypingThenMessage, advanceIntegration]
  );

  /**
   * Handle integration skip
   */
  const handleIntegrationSkip = useCallback(
    async (provider: IntegrationProvider) => {
      // Show skip message
      const skipMessage = createAvaMessage(
        `No problem! You can always connect ${provider.charAt(0).toUpperCase() + provider.slice(1)} later from your settings.`
      );
      await showTypingThenMessage(skipMessage, 500);

      // Move to next integration or deposits
      await advanceIntegration();
    },
    [showTypingThenMessage, advanceIntegration]
  );

  /**
   * Handle quick reply selection (for deposits)
   */
  const handleQuickReplySelect = useCallback(
    async (option: QuickReplyOption) => {
      // Add user message
      addMessage(createUserMessage(option.label));
      setState((prev) => ({ ...prev, isProcessing: true, error: null }));

      try {
        if (option.id === 'yes') {
          // Enable deposits
          if (callbacks.onEnableDeposits) {
            const result = await callbacks.onEnableDeposits();
            if (result.success) {
              setState((prev) => ({ ...prev, depositsEnabled: true }));
              const successMessage = createAvaMessage('Deposits enabled! ✓', 'system');
              await showTypingThenMessage(successMessage, 500);
            } else if (result.requiresStripe) {
              // Need to connect Stripe first
              setError(result.message);
              const stripeMessage = createAvaMessage(
                result.message,
                'integration_card',
                { provider: 'stripe' }
              );
              await showTypingThenMessage(stripeMessage, 500);
              return; // Don't advance yet
            } else {
              setError(result.message);
              const errorMessage = createAvaMessage(result.message);
              await showTypingThenMessage(errorMessage, 500);
            }
          } else {
            setState((prev) => ({ ...prev, depositsEnabled: true }));
          }
        } else {
          // Skip deposits
          if (callbacks.onSkipDeposits) {
            await callbacks.onSkipDeposits();
          }
          const skipMessage = createAvaMessage(
            'No problem! You can enable deposits anytime from your settings.'
          );
          await showTypingThenMessage(skipMessage, 500);
        }

        // Advance to complete
        await transitionToStep('complete');
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Something went wrong';
        setError(errorMsg);
        const errorMessage = createAvaMessage(`${errorMsg}. Please try again.`);
        await showTypingThenMessage(errorMessage, 500);
      } finally {
        setState((prev) => ({ ...prev, isProcessing: false }));
      }
    },
    [addMessage, callbacks, setError, showTypingThenMessage, transitionToStep]
  );

  /**
   * Handle verification code submission
   */
  const handleVerificationSubmit = useCallback(
    async (code: string) => {
      setState((prev) => ({ ...prev, isProcessing: true, error: null }));

      try {
        if (callbacks.onVerifyCode) {
          const result = await callbacks.onVerifyCode(code);
          if (result.success) {
            const successMessage = createAvaMessage('Phone verified! ✓', 'system');
            await showTypingThenMessage(successMessage, 500);
            await transitionToStep('schedule');
          } else {
            setError(result.message);
            const errorMessage = createAvaMessage(result.message);
            await showTypingThenMessage(errorMessage, 500);
          }
        } else {
          // No callback, just advance
          const successMessage = createAvaMessage('Phone verified! ✓', 'system');
          await showTypingThenMessage(successMessage, 500);
          await transitionToStep('schedule');
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Verification failed';
        setError(errorMsg);
        const errorMessage = createAvaMessage(`${errorMsg}. Please try again.`);
        await showTypingThenMessage(errorMessage, 500);
      } finally {
        setState((prev) => ({ ...prev, isProcessing: false }));
      }
    },
    [callbacks, setError, showTypingThenMessage, transitionToStep]
  );

  /**
   * Reset the state machine
   */
  const reset = useCallback(() => {
    hasStarted.current = false;
    sessionLoaded.current = false;
    setState({
      currentStep: 'welcome',
      messages: [],
      isTyping: false,
      isProcessing: false,
      error: null,
      phoneNumber: null,
      schedule: null,
      services: null,
      currentIntegrationIndex: 0,
      integrationsConnected: {
        instagram: false,
        stripe: false,
        google: false,
      },
      depositsEnabled: false,
    });
  }, []);

  // Computed values
  const currentStepLabel = useMemo(
    () => STEP_LABELS[state.currentStep],
    [state.currentStep]
  );

  const currentStepNumber = useMemo(
    () => STEP_ORDER.indexOf(state.currentStep) + 1,
    [state.currentStep]
  );

  const totalSteps = STEP_ORDER.length;

  const progressPercent = useMemo(
    () => Math.round((currentStepNumber / totalSteps) * 100),
    [currentStepNumber, totalSteps]
  );

  const showTextInput = useMemo(() => {
    const inputType = STEP_INPUT_TYPES[state.currentStep];
    return inputType === 'text' && !state.isProcessing;
  }, [state.currentStep, state.isProcessing]);

  return {
    state,
    currentStepLabel,
    progressPercent,
    totalSteps,
    currentStepNumber,
    showTextInput,
    handleTextInput,
    handleScheduleConfirm,
    handleServiceConfirm,
    handleIntegrationConnect,
    handleIntegrationSkip,
    handleQuickReplySelect,
    handleVerificationSubmit,
    startOnboarding,
    loadSession,
    reset,
  };
}

export default useOnboardingStateMachine;
