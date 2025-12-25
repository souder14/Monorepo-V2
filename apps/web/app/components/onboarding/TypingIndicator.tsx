import React from 'react';
import { Sparkles } from 'lucide-react';
import { cn } from '../../lib/utils';

interface TypingIndicatorProps {
  /** Whether the typing indicator is visible */
  isVisible: boolean;
  /** Optional className for additional styling */
  className?: string;
}

/**
 * TypingIndicator component displays animated dots to indicate Ava is "thinking"
 * or preparing a response. Includes smooth fade-in/fade-out transitions.
 * 
 * Feature: chat-onboarding
 * Validates: Requirements 1.2
 */
export function TypingIndicator({
  isVisible,
  className
}: TypingIndicatorProps): JSX.Element {
  return (
    <div
      className={cn(
        "flex w-full gap-3 mb-4 justify-start transition-opacity duration-300",
        isVisible ? "opacity-100" : "opacity-0 pointer-events-none",
        className
      )}
      aria-live="polite"
      aria-label={isVisible ? "Ava is typing" : undefined}
      role="status"
    >
      {/* Ava's Avatar */}
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-sm">
        <Sparkles size={14} />
      </div>

      {/* Typing Bubble with Animated Dots */}
      <div className="flex flex-col items-start">
        <div className="px-4 py-3 rounded-2xl rounded-tl-none bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center gap-1">
            <span
              className="w-2 h-2 rounded-full bg-slate-400 animate-typing-dot"
              style={{ animationDelay: '0ms' }}
            />
            <span
              className="w-2 h-2 rounded-full bg-slate-400 animate-typing-dot"
              style={{ animationDelay: '150ms' }}
            />
            <span
              className="w-2 h-2 rounded-full bg-slate-400 animate-typing-dot"
              style={{ animationDelay: '300ms' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default TypingIndicator;
