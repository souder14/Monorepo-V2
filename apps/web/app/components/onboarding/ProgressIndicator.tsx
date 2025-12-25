'use client';

import React from 'react';
import { Phone, Calendar, Briefcase, Link2, CreditCard, CheckCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { OnboardingStep } from '../../lib/chat-onboarding/types';

/**
 * Step configuration for the progress indicator
 */
interface StepConfig {
  id: OnboardingStep;
  label: string;
  icon: React.ElementType;
  /** Steps that are grouped under this main step */
  includes: OnboardingStep[];
}

/**
 * Main steps displayed in the progress indicator
 * Some steps are grouped together (e.g., phone and phone_verify)
 */
const PROGRESS_STEPS: StepConfig[] = [
  {
    id: 'phone',
    label: 'Phone',
    icon: Phone,
    includes: ['welcome', 'phone', 'phone_verify'],
  },
  {
    id: 'schedule',
    label: 'Schedule',
    icon: Calendar,
    includes: ['schedule', 'schedule_confirm'],
  },
  {
    id: 'services',
    label: 'Services',
    icon: Briefcase,
    includes: ['services', 'services_confirm'],
  },
  {
    id: 'integrations',
    label: 'Connect',
    icon: Link2,
    includes: ['integrations'],
  },
  {
    id: 'deposits',
    label: 'Deposits',
    icon: CreditCard,
    includes: ['deposits'],
  },
  {
    id: 'complete',
    label: 'Done',
    icon: CheckCircle,
    includes: ['complete'],
  },
];

interface ProgressIndicatorProps {
  /** Current step in the onboarding flow */
  currentStep: OnboardingStep;
  /** Optional className for additional styling */
  className?: string;
}

/**
 * ProgressIndicator component displays the current progress through the chat onboarding flow.
 * It remains sticky at the top during scroll and updates as steps are completed.
 *
 * Feature: chat-onboarding
 * Validates: Requirements 8.1, 8.2, 8.3
 */
export const ProgressIndicator: React.FC<ProgressIndicatorProps> = ({
  currentStep,
  className,
}) => {
  const currentStepIndex = PROGRESS_STEPS.findIndex(s => s.includes.includes(currentStep));
  const totalSteps = PROGRESS_STEPS.length;

  // Handle invalid step gracefully
  if (currentStepIndex === -1) {
    console.warn(`ProgressIndicator: Step "${currentStep}" not found in configuration`);
  }

  const safeIndex = currentStepIndex === -1 ? 0 : currentStepIndex;
  const ariaValueNow = Math.max(1, Math.min(safeIndex + 1, totalSteps));

  /**
   * Determines the status of a step based on the current step
   */
  const getStepStatus = (step: StepConfig): 'completed' | 'active' | 'pending' => {
    const stepIndex = PROGRESS_STEPS.indexOf(step);

    if (stepIndex < safeIndex) return 'completed';
    // When currentStep is invalid, use safeIndex to mark the first step as active
    if (currentStepIndex === -1 && stepIndex === safeIndex) return 'active';
    if (step.includes.includes(currentStep)) return 'active';
    return 'pending';
  };

  /**
   * Calculates the progress percentage for the progress bar
   */
  const getProgressPercentage = (): number => {
    if (currentStepIndex === -1) return 0;
    if (currentStep === 'complete') return 100;
    return (safeIndex / (PROGRESS_STEPS.length - 1)) * 100;
  };

  return (
    <div
      className={cn(
        "sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 py-3",
        className
      )}
      role="progressbar"
      aria-valuenow={ariaValueNow}
      aria-valuemin={1}
      aria-valuemax={totalSteps}
      aria-label={`Onboarding progress: Step ${ariaValueNow} of ${totalSteps}`}
    >
      {/* Step counter text */}
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-medium text-slate-600">
          Step {ariaValueNow} of {totalSteps}
        </span>
        <span className="text-xs text-slate-500">
          {PROGRESS_STEPS[safeIndex]?.label || 'Getting started'}
        </span>
      </div>

      {/* Progress bar */}
      <div className="relative h-1.5 bg-slate-200 rounded-full overflow-hidden mb-3">
        <div
          className="absolute top-0 left-0 h-full bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full transition-all duration-500 ease-out"
          style={{ width: `${getProgressPercentage()}%` }}
        />
      </div>

      {/* Step indicators */}
      <div className="flex justify-between items-center">
        {PROGRESS_STEPS.map((step) => {
          const status = getStepStatus(step);
          const Icon = step.icon;

          return (
            <div
              key={step.id}
              className="flex flex-col items-center"
            >
              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300",
                  status === 'completed' && "bg-indigo-600 text-white",
                  status === 'active' && "bg-indigo-100 text-indigo-600 ring-2 ring-indigo-600 ring-offset-1",
                  status === 'pending' && "bg-slate-100 text-slate-400"
                )}
                aria-current={status === 'active' ? 'step' : undefined}
              >
                <Icon size={14} />
              </div>
              <span
                className={cn(
                  "text-[10px] mt-1 font-medium transition-colors duration-300",
                  status === 'completed' && "text-indigo-600",
                  status === 'active' && "text-indigo-600",
                  status === 'pending' && "text-slate-400"
                )}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ProgressIndicator;
