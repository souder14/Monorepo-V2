'use client';

import React, { useCallback } from 'react';
import { cn } from '../../../lib/utils';

/**
 * A single quick reply option
 */
export interface QuickReplyOption {
  /** Unique identifier for the option */
  id: string;
  /** Display label for the button */
  label: string;
  /** Optional icon to display before the label */
  icon?: React.ReactNode;
  /** Optional variant for styling */
  variant?: 'primary' | 'secondary';
}

interface QuickReplyButtonsProps {
  /** Array of quick reply options to display */
  options: QuickReplyOption[];
  /** Callback when user clicks an option */
  onSelect: (option: QuickReplyOption) => void;
  /** Whether the buttons are disabled */
  disabled?: boolean;
  /** Optional className for additional styling */
  className?: string;
}

/**
 * QuickReplyButtons component displays a set of pre-defined response buttons
 * that users can tap instead of typing.
 *
 * Feature: chat-onboarding
 * Validates: Requirements 6.1
 */
export const QuickReplyButtons: React.FC<QuickReplyButtonsProps> = ({
  options,
  onSelect,
  disabled = false,
  className,
}) => {
  const handleClick = useCallback(
    (option: QuickReplyOption) => {
      if (!disabled) {
        onSelect(option);
      }
    },
    [onSelect, disabled]
  );

  if (options.length === 0) {
    return null;
  }

  return (
    <div
      className={cn('flex flex-wrap gap-2', className)}
      role="group"
      aria-label="Quick reply options"
    >
      {options.map((option) => {
        const isPrimary = option.variant === 'primary';

        return (
          <button
            key={option.id}
            type="button"
            onClick={() => handleClick(option)}
            disabled={disabled}
            aria-label={option.label}
            className={cn(
              'px-4 py-2 rounded-full text-sm font-medium transition-all',
              'focus:outline-none focus:ring-2 focus:ring-offset-1',
              disabled && 'opacity-50 cursor-not-allowed',
              isPrimary
                ? cn(
                    'bg-indigo-600 text-white',
                    'focus:ring-indigo-500',
                    !disabled && 'hover:bg-indigo-500 active:scale-[0.98]'
                  )
                : cn(
                    'bg-slate-100 text-slate-700 border border-slate-200',
                    'focus:ring-slate-400',
                    !disabled && 'hover:bg-slate-200 active:scale-[0.98]'
                  )
            )}
          >
            {option.icon && (
              <span className="mr-2 inline-flex items-center">{option.icon}</span>
            )}
            {option.label}
          </button>
        );
      })}
    </div>
  );
};

/**
 * Pre-defined quick reply options for common use cases
 */
export const DEPOSIT_OPTIONS: QuickReplyOption[] = [
  { id: 'yes', label: 'Yes, enable deposits', variant: 'primary' },
  { id: 'skip', label: 'Skip for now', variant: 'secondary' },
];

export const YES_NO_OPTIONS: QuickReplyOption[] = [
  { id: 'yes', label: 'Yes', variant: 'primary' },
  { id: 'no', label: 'No', variant: 'secondary' },
];

export const CONFIRM_SKIP_OPTIONS: QuickReplyOption[] = [
  { id: 'confirm', label: 'Confirm', variant: 'primary' },
  { id: 'skip', label: 'Skip', variant: 'secondary' },
];

export default QuickReplyButtons;
