'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { Check, CalendarDays, AlertCircle } from 'lucide-react';
import { cn } from '../../../lib/utils';
import type { DaySchedule } from '../../../lib/chat-onboarding/types';

interface ScheduleEditorProps {
  /** Initial schedule data to display */
  schedule: DaySchedule[];
  /** Callback when schedule changes */
  onChange: (schedule: DaySchedule[]) => void;
  /** Callback when user confirms the schedule */
  onConfirm: (schedule: DaySchedule[]) => void;
  /** Optional className for additional styling */
  className?: string;
}

/**
 * Validates that openTime is before closeTime
 * Returns true if valid, false if invalid
 */
export function validateTimeConstraint(openTime: string, closeTime: string): boolean {
  if (!openTime || !closeTime) return false;
  return openTime < closeTime;
}

/**
 * Validates the entire schedule
 * Returns an array of day indices with validation errors
 */
export function validateSchedule(schedule: DaySchedule[]): number[] {
  const errors: number[] = [];
  schedule.forEach((day, index) => {
    if (day.isOpen && !validateTimeConstraint(day.openTime, day.closeTime)) {
      errors.push(index);
    }
  });
  return errors;
}

const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

/**
 * ScheduleEditor component displays a 7-day week grid with toggle switches
 * and time pickers for editing business hours.
 *
 * Feature: chat-onboarding
 * Validates: Requirements 3.4, 3.6, 3.7
 */
export const ScheduleEditor: React.FC<ScheduleEditorProps> = ({
  schedule,
  onChange,
  onConfirm,
  className,
}) => {
  const [validationErrors, setValidationErrors] = useState<number[]>([]);

  // Ensure schedule has all 7 days
  const normalizedSchedule = useMemo(
    () =>
      DAYS_OF_WEEK.map((dayName) => {
        const existing = schedule.find((d) => d.dayOfWeek === dayName);
        if (existing) return existing;
        // Default to closed if not found
        return { dayOfWeek: dayName, isOpen: false } as DaySchedule;
      }),
    [schedule]
  );

  const handleToggle = useCallback(
    (index: number) => {
      const newSchedule = [...normalizedSchedule];
      const day = newSchedule[index];

      if (day.isOpen) {
        // Switching to closed
        newSchedule[index] = { dayOfWeek: day.dayOfWeek, isOpen: false };
      } else {
        // Switching to open - set default times
        newSchedule[index] = {
          dayOfWeek: day.dayOfWeek,
          isOpen: true,
          openTime: '09:00',
          closeTime: '17:00',
        };
      }

      // Clear validation error for this day if it exists
      setValidationErrors((prev) => prev.filter((i) => i !== index));
      onChange(newSchedule);
    },
    [normalizedSchedule, onChange]
  );

  const handleTimeChange = useCallback(
    (index: number, field: 'openTime' | 'closeTime', value: string) => {
      const newSchedule = [...normalizedSchedule];
      const day = newSchedule[index];

      if (day.isOpen) {
        newSchedule[index] = { ...day, [field]: value };

        // Validate time constraint
        const updatedDay = newSchedule[index];
        if (updatedDay.isOpen) {
          const isValid = validateTimeConstraint(
            updatedDay.openTime,
            updatedDay.closeTime
          );
          if (!isValid) {
            setValidationErrors((prev) =>
              prev.includes(index) ? prev : [...prev, index]
            );
          } else {
            setValidationErrors((prev) => prev.filter((i) => i !== index));
          }
        }

        onChange(newSchedule);
      }
    },
    [normalizedSchedule, onChange]
  );

  const handleConfirm = useCallback(() => {
    const errors = validateSchedule(normalizedSchedule);
    if (errors.length > 0) {
      setValidationErrors(errors);
      return;
    }
    onConfirm(normalizedSchedule);
  }, [normalizedSchedule, onConfirm]);

  const hasErrors = validationErrors.length > 0;

  return (
    <div
      className={cn(
        'w-full bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col',
        className
      )}
      role="region"
      aria-label="Schedule editor"
    >
      {/* Header */}
      <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
        <div className="p-2 bg-indigo-100 text-indigo-600 rounded-xl">
          <CalendarDays size={20} />
        </div>
        <div>
          <h4 className="font-bold text-sm text-slate-800">Edit Schedule</h4>
          <p className="text-xs text-slate-500">Toggle days and set hours</p>
        </div>
      </div>

      {/* Schedule Grid */}
      <div className="p-2 space-y-1">
        {normalizedSchedule.map((day, index) => {
          const hasError = validationErrors.includes(index);

          return (
            <div
              key={day.dayOfWeek}
              className={cn(
                'flex items-center justify-between p-2 rounded-lg transition-colors',
                day.isOpen ? 'bg-white' : 'opacity-60 bg-slate-50',
                hasError && 'ring-2 ring-red-300 bg-red-50'
              )}
            >
              {/* Day toggle */}
              <div className="flex items-center gap-3 min-w-[100px]">
                <button
                  type="button"
                  onClick={() => handleToggle(index)}
                  aria-label={`Toggle ${day.dayOfWeek} ${day.isOpen ? 'closed' : 'open'}`}
                  aria-pressed={day.isOpen}
                  className={cn(
                    'w-10 h-6 rounded-full relative transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-indigo-500',
                    day.isOpen ? 'bg-indigo-600' : 'bg-slate-300'
                  )}
                >
                  <div
                    className={cn(
                      'absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform shadow-sm',
                      day.isOpen ? 'translate-x-4' : 'translate-x-0'
                    )}
                  />
                </button>
                <span className="text-sm font-medium text-slate-700">
                  {day.dayOfWeek.slice(0, 3)}
                </span>
              </div>

              {/* Time pickers or Closed label */}
              {day.isOpen ? (
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={day.openTime}
                    onChange={(e) =>
                      handleTimeChange(index, 'openTime', e.target.value)
                    }
                    aria-label={`${day.dayOfWeek} opening time`}
                    className={cn(
                      'bg-slate-100 border rounded-md px-2 py-1 text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none',
                      hasError ? 'border-red-300' : 'border-slate-200'
                    )}
                  />
                  <span className="text-slate-400">-</span>
                  <input
                    type="time"
                    value={day.closeTime}
                    onChange={(e) =>
                      handleTimeChange(index, 'closeTime', e.target.value)
                    }
                    aria-label={`${day.dayOfWeek} closing time`}
                    className={cn(
                      'bg-slate-100 border rounded-md px-2 py-1 text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none',
                      hasError ? 'border-red-300' : 'border-slate-200'
                    )}
                  />
                  {hasError && (
                    <AlertCircle
                      size={14}
                      className="text-red-500"
                      aria-hidden="true"
                    />
                  )}
                </div>
              ) : (
                <span className="text-xs text-slate-400 italic px-4">
                  Closed
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Error message */}
      {hasErrors && (
        <div
          className="px-4 py-2 text-xs text-red-600 bg-red-50 flex items-center gap-2"
          role="alert"
        >
          <AlertCircle size={14} />
          Opening time must be before closing time
        </div>
      )}

      {/* Confirm button */}
      <div className="p-3 border-t border-slate-200 bg-slate-50">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={hasErrors}
          className={cn(
            'w-full py-2.5 font-bold text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2',
            'focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-indigo-500',
            hasErrors
              ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white active:scale-[0.98]'
          )}
        >
          <Check size={16} />
          Confirm Schedule
        </button>
      </div>
    </div>
  );
};

export default ScheduleEditor;
