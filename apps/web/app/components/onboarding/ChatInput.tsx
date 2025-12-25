'use client';

import React, { useRef, useEffect, useCallback } from 'react';
import { Send } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { InputType } from '../../lib/chat-onboarding/types';

interface ChatInputProps {
  /** Current input value */
  value: string;
  /** Callback when input value changes */
  onChange: (value: string) => void;
  /** Callback when user submits the input */
  onSubmit: (value: string) => void;
  /** Placeholder text for the input */
  placeholder?: string;
  /** Whether the input is disabled */
  disabled?: boolean;
  /** Input type (text, tel, or disabled) */
  inputType?: InputType;
  /** Whether there's an error state (preserves input) */
  hasError?: boolean;
  /** Whether the input should auto-focus */
  autoFocus?: boolean;
  /** Optional error message to display */
  errorMessage?: string;
  /** Optional className for additional styling */
  className?: string;
}

/**
 * ChatInput component provides a text input for the chat interface.
 * Features:
 * - Auto-focus on mount
 * - Submit on Enter key
 * - Preserves input on error
 * - Accessible with proper ARIA attributes
 *
 * Feature: chat-onboarding
 * Validates: Requirements 1.4, 7.2
 */
export const ChatInput: React.FC<ChatInputProps> = ({
  value,
  onChange,
  onSubmit,
  placeholder = 'Type your message...',
  disabled = false,
  inputType = 'text',
  hasError = false,
  autoFocus = true,
  errorMessage,
  className,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus on mount and when error clears
  useEffect(() => {
    if (autoFocus && !disabled && !hasError && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus, disabled, hasError]);

  // Re-focus after error state changes (input is preserved)
  useEffect(() => {
    if (hasError && inputRef.current) {
      // Keep focus on input so user can correct their input
      inputRef.current.focus();
    }
  }, [hasError]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && !e.shiftKey && !disabled) {
        e.preventDefault();
        const trimmedValue = value.trim();
        if (trimmedValue) {
          onSubmit(trimmedValue);
        }
      }
    },
    [value, onSubmit, disabled]
  );

  const handleSubmitClick = useCallback(() => {
    const trimmedValue = value.trim();
    if (trimmedValue && !disabled) {
      onSubmit(trimmedValue);
    }
  }, [value, onSubmit, disabled]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange(e.target.value);
    },
    [onChange]
  );

  const isDisabled = disabled || inputType === 'disabled';
  const inputTypeAttr = inputType === 'tel' ? 'tel' : 'text';

  return (
    <div
      className={cn(
        "flex items-center gap-2 p-3 bg-white border-t border-slate-200",
        className
      )}
    >
      <div className="relative flex-1">
        <input
          ref={inputRef}
          type={inputTypeAttr}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={isDisabled}
          aria-label="Chat message input"
          aria-invalid={hasError}
          aria-describedby={hasError && errorMessage ? "input-error" : undefined}
          autoComplete={inputType === 'tel' ? 'tel' : 'off'}
          className={cn(
            "w-full px-4 py-2.5 rounded-full border text-sm transition-all duration-200",
            "focus:outline-none focus:ring-2 focus:ring-offset-1",
            isDisabled && "bg-slate-100 text-slate-400 cursor-not-allowed",
            hasError
              ? "border-red-300 focus:ring-red-500 focus:border-red-500"
              : "border-slate-300 focus:ring-indigo-500 focus:border-indigo-500",
            !isDisabled && !hasError && "hover:border-slate-400"
          )}
        />
        {hasError && errorMessage && (
          <div
            id="input-error"
            role="alert"
            className="mt-1 px-4 text-xs text-red-500"
          >
            {errorMessage}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={handleSubmitClick}
        disabled={isDisabled || !value.trim()}
        aria-label="Send message"
        className={cn(
          "flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200",
          "focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-indigo-500",
          isDisabled || !value.trim()
            ? "bg-slate-200 text-slate-400 cursor-not-allowed"
            : "bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95"
        )}
      >
        <Send size={18} />
      </button>
    </div>
  );
};

export default ChatInput;
