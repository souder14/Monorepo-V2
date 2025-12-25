'use client';

import React, { useRef, useEffect, useCallback, useState, forwardRef, useImperativeHandle } from 'react';
import { cn } from '../../lib/utils';
import type { Message, OnboardingStep, DaySchedule, ServiceItem } from '../../lib/chat-onboarding/types';
import { MessageBubble } from './MessageBubble';
import TypingIndicator from './TypingIndicator';
import { ChatInput } from './ChatInput';
import { ProgressIndicator } from './ProgressIndicator';
import { InteractiveCard, type CardPayload } from './widgets/InteractiveCard';
import type { IntegrationProvider } from './widgets/IntegrationCard';
import type { QuickReplyOption } from './widgets/QuickReplyButtons';

/**
 * Error types for categorizing errors
 */
export type ErrorType = 
  | 'validation'    // Input validation errors
  | 'network'       // Network/connection errors
  | 'parsing'       // LLM parsing errors
  | 'persistence'   // Database save errors
  | 'unknown';      // Unknown errors

/**
 * Error state for the chat container
 * 
 * Feature: chat-onboarding
 * Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5
 */
export interface ChatError {
  /** User-friendly error message */
  message: string;
  /** Type of error for appropriate handling */
  type: ErrorType;
  /** Whether this is a network-related error */
  isNetworkError: boolean;
  /** Whether the user can retry the operation */
  canRetry: boolean;
  /** Guidance on expected format (for validation errors) */
  formatGuidance?: string;
  /** The step where the error occurred (for retry resumption) */
  failedStep?: OnboardingStep;
  /** The original input that caused the error (for preservation) */
  originalInput?: string;
}

/**
 * Creates a user-friendly error from an unknown error
 * 
 * Feature: chat-onboarding
 * Validates: Requirements 7.1, 7.3
 */
export function createFriendlyError(
  error: unknown,
  context: {
    step?: OnboardingStep;
    input?: string;
    defaultMessage?: string;
  } = {}
): ChatError {
  const { step, input, defaultMessage = 'Something went wrong. Please try again.' } = context;
  
  // Determine error type and message
  let type: ErrorType = 'unknown';
  let message = defaultMessage;
  let isNetworkError = false;
  let formatGuidance: string | undefined;
  
  if (error instanceof Error) {
    const errorMessage = error.message.toLowerCase();
    
    // Network errors
    if (
      errorMessage.includes('network') ||
      errorMessage.includes('fetch') ||
      errorMessage.includes('connection') ||
      errorMessage.includes('timeout') ||
      errorMessage.includes('offline') ||
      errorMessage.includes('reach server')
    ) {
      type = 'network';
      isNetworkError = true;
      message = 'Connection issue. Please check your internet and try again.';
    }
    // Validation errors
    else if (
      errorMessage.includes('invalid') ||
      errorMessage.includes('validation') ||
      errorMessage.includes('required') ||
      errorMessage.includes('format')
    ) {
      type = 'validation';
      message = error.message;
      
      // Add format guidance based on step
      if (step === 'phone' || step === 'phone_verify') {
        formatGuidance = 'Please enter a valid phone number (e.g., +1 234-567-8900)';
      } else if (step === 'schedule') {
        formatGuidance = 'Try describing your schedule like: "Monday to Friday 9am-5pm, Saturday 10am-2pm, closed Sunday"';
      } else if (step === 'services') {
        formatGuidance = 'Try listing services like: "Haircut $50 (60 min), Color $120 (90 min)"';
      }
    }
    // Parsing errors
    else if (
      errorMessage.includes('parse') ||
      errorMessage.includes('parsing') ||
      errorMessage.includes('understand') ||
      errorMessage.includes('couldn\'t')
    ) {
      type = 'parsing';
      message = error.message;
      
      // Add format guidance for parsing errors
      if (step === 'schedule') {
        formatGuidance = 'Try describing your schedule like: "Monday to Friday 9am-5pm, Saturday 10am-2pm, closed Sunday"';
      } else if (step === 'services') {
        formatGuidance = 'Try listing services like: "Haircut $50 (60 min), Color $120 (90 min)"';
      }
    }
    // Persistence errors
    else if (
      errorMessage.includes('save') ||
      errorMessage.includes('database') ||
      errorMessage.includes('persist')
    ) {
      type = 'persistence';
      message = 'Failed to save your data. Please try again.';
    }
    // Use original message if it's user-friendly
    else if (error.message && error.message.length < 200) {
      message = error.message;
    }
  }
  
  return {
    message,
    type,
    isNetworkError,
    canRetry: true,
    formatGuidance,
    failedStep: step,
    originalInput: input,
  };
}

/**
 * Props for ChatContainer component
 */
export interface ChatContainerProps {
  /** Initial messages to display */
  initialMessages?: Message[];
  /** Initial step in the onboarding flow */
  initialStep?: OnboardingStep;
  /** Callback when a message is sent */
  onSendMessage?: (content: string) => Promise<void>;
  /** Callback when schedule is confirmed */
  onScheduleConfirm?: (schedule: DaySchedule[]) => Promise<void>;
  /** Callback when services are confirmed */
  onServiceConfirm?: (services: ServiceItem[]) => Promise<void>;
  /** Callback when integration connect is clicked */
  onIntegrationConnect?: (provider: IntegrationProvider) => Promise<void>;
  /** Callback when integration skip is clicked */
  onIntegrationSkip?: (provider: IntegrationProvider) => Promise<void>;
  /** Callback when quick reply is selected */
  onQuickReplySelect?: (option: QuickReplyOption) => Promise<void>;
  /** Callback when retry is clicked */
  onRetry?: () => Promise<void>;
  /** Optional className for additional styling */
  className?: string;
}

/**
 * Map OnboardingStep from backend format to frontend format
 */
function mapStepToFrontend(step: OnboardingStep | string): OnboardingStep {
  const stepMap: Record<string, OnboardingStep> = {
    'WELCOME': 'welcome',
    'PHONE_VERIFICATION': 'phone',
    'SCHEDULE_INPUT': 'schedule',
    'SCHEDULE_CONFIRM': 'schedule_confirm',
    'SERVICE_INPUT': 'services',
    'SERVICE_CONFIRM': 'services_confirm',
    'INTEGRATIONS': 'integrations',
    'DEPOSITS': 'deposits',
    'COMPLETE': 'complete',
  };
  return stepMap[step] || (step as OnboardingStep);
}

/**
 * Ref interface for external control of ChatContainer
 */
export interface ChatContainerRef {
  addMessage: (message: Message) => void;
  showTypingThenMessage: (message: Message, delay?: number) => Promise<void>;
  setCurrentStep: (step: OnboardingStep) => void;
  setError: (error: ChatError | null) => void;
  clearInput: () => void;
}

/**
 * ChatContainer component manages the chat interface for onboarding.
 * It handles message list state, scroll behavior, typing indicator,
 * and coordinates with the OnboardingService.
 *
 * Feature: chat-onboarding
 * Validates: Requirements 1.1, 1.2
 */
export const ChatContainer = forwardRef<ChatContainerRef, ChatContainerProps>(function ChatContainer({
  initialMessages = [],
  initialStep = 'welcome',
  onSendMessage,
  onScheduleConfirm,
  onServiceConfirm,
  onIntegrationConnect,
  onIntegrationSkip,
  onQuickReplySelect,
  onRetry,
  className,
}, ref) {
  // Message list state
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  
  // Typing indicator state
  const [isTyping, setIsTyping] = useState(false);
  
  // Current step in the onboarding flow
  const [currentStep, setCurrentStep] = useState<OnboardingStep>(mapStepToFrontend(initialStep));
  
  // Input state
  const [inputValue, setInputValue] = useState('');
  const [inputDisabled, setInputDisabled] = useState(false);
  
  // Error state
  const [error, setError] = useState<ChatError | null>(null);
  
  // Track the last input for error recovery
  const [lastInput, setLastInput] = useState<string>('');
  
  // Ref for scrolling to bottom
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  /**
   * Scroll to the bottom of the message list
   */
  const scrollToBottom = useCallback(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping, scrollToBottom]);

  /**
   * Add a message to the list
   */
  const addMessage = useCallback((message: Message) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  /**
   * Show typing indicator before Ava's message
   */
  const showTypingThenMessage = useCallback(async (message: Message, delay = 1000) => {
    setIsTyping(true);
    await new Promise((resolve) => setTimeout(resolve, delay));
    setIsTyping(false);
    addMessage(message);
  }, [addMessage]);

  /**
   * Clear the input field
   */
  const clearInput = useCallback(() => {
    setInputValue('');
  }, []);

  // Expose methods via ref for external control
  useImperativeHandle(ref, () => ({
    addMessage,
    showTypingThenMessage,
    setCurrentStep,
    setError,
    clearInput,
  }), [addMessage, showTypingThenMessage, clearInput]);

  /**
   * Handle user message submission
   * 
   * Feature: chat-onboarding
   * Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5
   */
  const handleSubmit = useCallback(async (content: string) => {
    // Clear any previous error
    setError(null);
    
    // Store input for error recovery (Property 20: Error preserves input)
    setLastInput(content);
    
    // Add user message
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      type: 'text',
      content,
      timestamp: new Date(),
    };
    addMessage(userMessage);
    
    // Disable input while processing
    setInputDisabled(true);
    
    try {
      if (onSendMessage) {
        await onSendMessage(content);
      }
      // Clear input on success
      setInputValue('');
      setLastInput('');
    } catch (err) {
      // Create friendly error with context (Property 19: Invalid input shows friendly error)
      const friendlyError = createFriendlyError(err, {
        step: currentStep,
        input: content,
      });
      
      setError(friendlyError);
      
      // Preserve input on error (Property 20: Error preserves input)
      // Input value is already preserved since we don't clear it on error
    } finally {
      setInputDisabled(false);
    }
  }, [addMessage, onSendMessage, currentStep]);

  /**
   * Handle schedule confirmation
   * 
   * Feature: chat-onboarding
   * Validates: Requirements 7.1, 7.4, 7.5
   */
  const handleScheduleConfirm = useCallback(async (schedule: DaySchedule[]) => {
    setError(null);
    setInputDisabled(true);
    
    try {
      if (onScheduleConfirm) {
        await onScheduleConfirm(schedule);
      }
    } catch (err) {
      const friendlyError = createFriendlyError(err, {
        step: 'schedule_confirm',
        defaultMessage: 'Failed to save schedule. Please try again.',
      });
      setError(friendlyError);
    } finally {
      setInputDisabled(false);
    }
  }, [onScheduleConfirm]);

  /**
   * Handle service confirmation
   * 
   * Feature: chat-onboarding
   * Validates: Requirements 7.1, 7.4, 7.5
   */
  const handleServiceConfirm = useCallback(async (services: ServiceItem[]) => {
    setError(null);
    setInputDisabled(true);
    
    try {
      if (onServiceConfirm) {
        await onServiceConfirm(services);
      }
    } catch (err) {
      const friendlyError = createFriendlyError(err, {
        step: 'services_confirm',
        defaultMessage: 'Failed to save services. Please try again.',
      });
      setError(friendlyError);
    } finally {
      setInputDisabled(false);
    }
  }, [onServiceConfirm]);

  /**
   * Handle integration connect
   * 
   * Feature: chat-onboarding
   * Validates: Requirements 7.1, 7.4, 7.5
   */
  const handleIntegrationConnect = useCallback(async (provider: IntegrationProvider) => {
    setError(null);
    
    try {
      if (onIntegrationConnect) {
        await onIntegrationConnect(provider);
      }
    } catch (err) {
      const friendlyError = createFriendlyError(err, {
        step: 'integrations',
        defaultMessage: 'Failed to connect. Please check your internet and try again.',
      });
      // Integration errors are typically network-related
      friendlyError.isNetworkError = true;
      setError(friendlyError);
    }
  }, [onIntegrationConnect]);

  /**
   * Handle integration skip
   * 
   * Feature: chat-onboarding
   * Validates: Requirements 7.1, 7.4, 7.5
   */
  const handleIntegrationSkip = useCallback(async (provider: IntegrationProvider) => {
    setError(null);
    
    try {
      if (onIntegrationSkip) {
        await onIntegrationSkip(provider);
      }
    } catch (err) {
      const friendlyError = createFriendlyError(err, {
        step: 'integrations',
        defaultMessage: 'Failed to skip. Please try again.',
      });
      setError(friendlyError);
    }
  }, [onIntegrationSkip]);

  /**
   * Handle quick reply selection
   * 
   * Feature: chat-onboarding
   * Validates: Requirements 7.1, 7.4, 7.5
   */
  const handleQuickReplySelect = useCallback(async (option: QuickReplyOption) => {
    setError(null);
    
    // Add user message for the selection
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      type: 'text',
      content: option.label,
      timestamp: new Date(),
    };
    addMessage(userMessage);
    
    try {
      if (onQuickReplySelect) {
        await onQuickReplySelect(option);
      }
    } catch (err) {
      const friendlyError = createFriendlyError(err, {
        step: 'deposits',
        defaultMessage: 'Something went wrong. Please try again.',
      });
      setError(friendlyError);
    }
  }, [addMessage, onQuickReplySelect]);

  /**
   * Handle retry after error
   * 
   * Feature: chat-onboarding
   * Validates: Requirements 7.4, 7.5 (Property 22: Network error shows retry, Property 23: Retry resumes from failed step)
   */
  const handleRetry = useCallback(async () => {
    // Store the failed step before clearing error
    const failedStep = error?.failedStep;
    const originalInput = error?.originalInput || lastInput;
    
    setError(null);
    
    try {
      if (onRetry) {
        // Pass the failed step context to the retry handler
        await onRetry();
      }
      
      // If there was original input, restore it for the user to retry
      if (originalInput && !inputValue) {
        setInputValue(originalInput);
      }
    } catch (err) {
      const friendlyError = createFriendlyError(err, {
        step: failedStep,
        input: originalInput,
        defaultMessage: 'Retry failed. Please try again.',
      });
      setError(friendlyError);
    }
  }, [onRetry, error, lastInput, inputValue]);

  /**
   * Get the last message that has an interactive card
   */
  const getLastCardMessage = useCallback((): Message | null => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg.type !== 'text' && msg.type !== 'system' && msg.payload) {
        return msg;
      }
    }
    return null;
  }, [messages]);

  const lastCardMessage = getLastCardMessage();

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex flex-col h-full bg-slate-50',
        className
      )}
    >
      {/* Progress Indicator - Sticky at top */}
      <ProgressIndicator currentStep={currentStep} />

      {/* Message List */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {messages.map((message): React.ReactElement => (
          <MessageBubble key={message.id} message={message} />
        ))}
        
        {/* Typing Indicator */}
        <TypingIndicator isVisible={isTyping} />
        
        {/* Interactive Card for last card message */}
        {lastCardMessage != null && lastCardMessage.payload != null && (
          <div className="mb-4 ml-11">
            <InteractiveCard
              type={lastCardMessage.type}
              payload={lastCardMessage.payload as CardPayload}
              callbacks={{
                onScheduleConfirm: handleScheduleConfirm,
                onServiceConfirm: handleServiceConfirm,
                onIntegrationConnect: handleIntegrationConnect,
                onIntegrationSkip: handleIntegrationSkip,
                onQuickReplySelect: handleQuickReplySelect,
              }}
              disabled={inputDisabled}
            />
          </div>
        )}
        
        {/* Error Message - Property 19: Invalid input shows friendly error */}
        {error && (
          <div
            className="mb-4 ml-11 p-3 bg-red-50 border border-red-200 rounded-xl text-sm"
            role="alert"
            aria-live="polite"
          >
            <p className="text-red-700 font-medium">{error.message}</p>
            
            {/* Property 21: Validation failure provides guidance */}
            {error.formatGuidance && (
              <p className="mt-1 text-red-600 text-xs">
                {error.formatGuidance}
              </p>
            )}
            
            {/* Property 22: Network error shows retry */}
            {error.canRetry && (
              <button
                type="button"
                onClick={handleRetry}
                className="mt-2 text-red-600 hover:text-red-800 font-medium text-sm underline focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1 rounded"
                aria-label={error.isNetworkError ? 'Retry connection' : 'Try again'}
              >
                {error.isNetworkError ? 'Retry connection' : 'Try again'}
              </button>
            )}
          </div>
        )}
        
        {/* Scroll anchor */}
        <div ref={messagesEndRef} />
      </div>

      {/* Chat Input */}
      <ChatInput
        value={inputValue}
        onChange={setInputValue}
        onSubmit={handleSubmit}
        disabled={inputDisabled}
        hasError={!!error}
        errorMessage={error?.message}
        autoFocus
      />
    </div>
  );
});

export default ChatContainer;
