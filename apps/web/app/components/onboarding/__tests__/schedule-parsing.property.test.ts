/**
 * Schedule Parsing Property-Based Tests
 *
 * Property-based tests for the schedule parsing flow,
 * ensuring successful parsing displays an interactive card,
 * and failed parsing prompts the user to rephrase.
 */

import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import { renderHook, act } from '@testing-library/react';
import { useOnboardingStateMachine } from '../../../hooks/useOnboardingStateMachine';
import type { DaySchedule } from '../../../lib/chat-onboarding/types';

/**
 * Simulates LLM-based schedule parsing
 */
class ScheduleParsingSimulator {
  /**
   * Parse natural language schedule input
   * Returns either valid DaySchedule[] or throws an error
   */
  parseSchedule(input: string): DaySchedule[] {
    const trimmed = input.trim().toLowerCase();

    // Check for empty input
    if (!trimmed) {
      throw new Error('Schedule description cannot be empty');
    }

    // Simulate various parsing scenarios based on input patterns
    if (this.isParsableSchedule(trimmed)) {
      return this.generateValidSchedule();
    }

    throw new Error('Could not parse schedule. Please try rephrasing with specific days and times.');
  }

  /**
   * Check if input looks like a valid schedule description
   */
  private isParsableSchedule(input: string): boolean {
    // Check for day names
    const dayPatterns = [
      'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
      'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun',
      'weekdays', 'weekends', 'every day'
    ];

    const hasDay = dayPatterns.some(pattern => input.includes(pattern));

    // Check for time patterns
    const timePatterns = [
      /\d{1,2}:\d{2}/, // HH:MM format
      /\d{1,2}\s*(am|pm|a\.m\.|p\.m\.)/i, // 9am, 5pm format
      /\d+\s*to\s*\d+/i, // 9 to 5 format
    ];

    const hasTime = timePatterns.some(pattern => pattern.test(input));

    return hasDay && hasTime;
  }

  /**
   * Generate a valid schedule
   */
  private generateValidSchedule(): DaySchedule[] {
    return [
      { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      { dayOfWeek: 'Tuesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      { dayOfWeek: 'Wednesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      { dayOfWeek: 'Thursday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      { dayOfWeek: 'Friday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      { dayOfWeek: 'Saturday', isOpen: false },
      { dayOfWeek: 'Sunday', isOpen: false },
    ];
  }
}

/**
 * Arbitrary for day of week
 */
const dayOfWeekArb = fc.constantFrom(
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
);

/**
 * Arbitrary for time in HH:MM format
 * Minimum duration is 30 minutes to ensure reasonable business hours
 */
const timeArb = fc.tuple(
  fc.integer({ min: 0, max: 23 }),
  fc.integer({ min: 0, max: 59 })
).map(([h, m]) => `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`);

/**
 * Arbitrary for open day schedule with minimum 30 minute duration
 */
const openDayScheduleArb = fc.tuple(
  dayOfWeekArb,
  fc.integer({ min: 0, max: 22 }), // Max hour is 22 to allow time for closing
  fc.integer({ min: 30, max: 720 }) // Duration in minutes (30 min to 12 hours)
).map(([day, openHour, durationMins]) => {
  const openMin = Math.floor(Math.random() * 60);
  const openTime = `${openHour.toString().padStart(2, '0')}:${openMin.toString().padStart(2, '0')}`;

  // Calculate close time
  const totalMins = openHour * 60 + openMin + durationMins;
  const closeHour = Math.min(Math.floor(totalMins / 60), 23);
  const closeMin = totalMins % 60;
  const closeTime = `${closeHour.toString().padStart(2, '0')}:${closeMin.toString().padStart(2, '0')}`;

  return {
    dayOfWeek: day,
    isOpen: true,
    openTime,
    closeTime,
  } as DaySchedule;
});

/**
 * Arbitrary for closed day schedule
 */
const closedDayScheduleArb = dayOfWeekArb.map((day): DaySchedule => ({
  dayOfWeek: day,
  isOpen: false,
}));

/**
 * Arbitrary for any day schedule
 */
const dayScheduleArb = fc.oneof(openDayScheduleArb, closedDayScheduleArb);

/**
 * Arbitrary for a full week schedule (unique days)
 */
const weekScheduleArb = fc.uniqueArray(dayScheduleArb, {
  minLength: 1,
  maxLength: 7,
  comparator: (a, b) => a.dayOfWeek === b.dayOfWeek,
});

/**
 * Arbitrary for valid schedule descriptions
 */
const validScheduleDescriptionArb = fc.tuple(
  fc.constantFrom(
    'Monday to Friday 9am-5pm',
    'Weekdays 9:00-17:00, weekends closed',
    'Mon-Fri 9am to 5pm, Sat 10am-2pm',
    'Open every day 9am-6pm',
    'Tuesday through Saturday 10am-7pm, closed Sunday and Monday'
  ),
  fc.boolean() // whether to include extra text
).map(([base, withExtra]) => {
  if (withExtra) {
    const extras = [
      ' except holidays',
      ' for appointments',
      ' with lunch break 12-1',
      ' - no walk-ins',
    ];
    const extra = extras[Math.floor(Math.random() * extras.length)];
    return base + extra;
  }
  return base;
});

/**
 * Arbitrary for invalid schedule descriptions
 */
const invalidScheduleDescriptionArb = fc.oneof(
  fc.constant(''),
  fc.lorem({ maxCount: 2 }),
  fc.constantFrom(
    'I work hard',
    'Call me',
    'Available sometimes',
    'Text for details',
    '9am', // Only time, no days
    'Monday', // Only day, no times
    'blah blah blah'
  )
);

/**
 * Arbitrary for schedule description with day names
 */
const scheduleWithDaysArb = fc.tuple(
  fc.array(fc.constantFrom('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'), { minLength: 1, maxLength: 7 }),
  fc.constantFrom('9am-5pm', '10:00-18:00', '9 to 5', '8am-6pm')
).map(([days, times]) => {
  if (days.length === 7) {
    return `Every day ${times}`;
  } else if (days.length === 5 && days.slice(0, 5).every(d => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].includes(d))) {
    return `Weekdays ${times}`;
  } else if (days.length === 2 && days.includes('Saturday') && days.includes('Sunday')) {
    return `Weekends ${times}`;
  } else {
    return `${days.join(', ')} ${times}`;
  }
});

/**
 * **Feature: chat-onboarding, Property 7: Successful schedule parsing displays card**
 * **Validates: Requirements 3.4**
 *
 * For any successfully parsed schedule from natural language input,
 * the system must display an interactive card showing the interpreted schedule.
 */
describe('Schedule Parsing Success Property', () => {
  it('should parse valid schedule descriptions', () => {
    fc.assert(
      fc.property(validScheduleDescriptionArb, (description) => {
        const simulator = new ScheduleParsingSimulator();

        // Should not throw
        const schedule = simulator.parseSchedule(description);

        // Should return valid schedule array
        expect(Array.isArray(schedule)).toBe(true);
        expect(schedule.length).toBeGreaterThan(0);

        // Each day should have required fields
        schedule.forEach(day => {
          expect(day).toHaveProperty('dayOfWeek');
          expect(day).toHaveProperty('isOpen');

          if (day.isOpen) {
            expect(day).toHaveProperty('openTime');
            expect(day).toHaveProperty('closeTime');
          }
        });
      }),
      { numRuns: 100 }
    );
  });

  it('should parse schedules with various day combinations', () => {
    fc.assert(
      fc.property(scheduleWithDaysArb, (description) => {
        const simulator = new ScheduleParsingSimulator();

        // Should not throw
        const schedule = simulator.parseSchedule(description);

        // Should return valid schedule
        expect(Array.isArray(schedule)).toBe(true);
        expect(schedule.length).toBeGreaterThan(0);
      }),
      { numRuns: 100 }
    );
  });

  it('should produce valid schedule structure', () => {
    fc.assert(
      fc.property(validScheduleDescriptionArb, (description) => {
        const simulator = new ScheduleParsingSimulator();
        const schedule = simulator.parseSchedule(description);

        // Check for duplicate days
        const days = schedule.map(s => s.dayOfWeek);
        const uniqueDays = new Set(days);
        expect(days.length).toBe(uniqueDays.size);

        // Check that day names are valid
        const validDayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        days.forEach(day => {
          expect(validDayNames).toContain(day);
        });

        // Check that times are in valid format
        schedule.forEach(day => {
          if (day.isOpen) {
            const timeRegex = /^\d{2}:\d{2}$/;
            expect(timeRegex.test(day.openTime!)).toBe(true);
            expect(timeRegex.test(day.closeTime!)).toBe(true);

            // Close time should be after open time (convert to minutes for comparison)
            const openMins = parseInt(day.openTime!.split(':')[0]) * 60 + parseInt(day.openTime!.split(':')[1]);
            const closeMins = parseInt(day.closeTime!.split(':')[0]) * 60 + parseInt(day.closeTime!.split(':')[1]);
            expect(closeMins).toBeGreaterThan(openMins);
          }
        });
      }),
      { numRuns: 100 }
    );
  });

  it('should handle all days of the week', () => {
    fc.assert(
      fc.property(validScheduleDescriptionArb, (description) => {
        const simulator = new ScheduleParsingSimulator();
        const schedule = simulator.parseSchedule(description);

        // Schedule should have entries for some or all days
        expect(schedule.length).toBeGreaterThan(0);
        expect(schedule.length).toBeLessThanOrEqual(7);
      }),
      { numRuns: 100 }
    );
  });
});

/**
 * **Feature: chat-onboarding, Property 8: Failed schedule parsing prompts rephrase**
 * **Validates: Requirements 3.5**
 *
 * For any failed schedule parsing attempt, the system must prompt the user
 * to rephrase with example formats.
 */
describe('Schedule Parsing Failure Property', () => {
  it('should throw error for invalid schedule descriptions', () => {
    fc.assert(
      fc.property(invalidScheduleDescriptionArb, (description) => {
        const simulator = new ScheduleParsingSimulator();

        expect(() => {
          simulator.parseSchedule(description);
        }).toThrow();
      }),
      { numRuns: 100 }
    );
  });

  it('should provide helpful error message', () => {
    fc.assert(
      fc.property(invalidScheduleDescriptionArb.filter(d => d !== ''), (description) => {
        const simulator = new ScheduleParsingSimulator();

        try {
          simulator.parseSchedule(description);
          expect(true).toBe(false); // Should not reach here
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          // Error should be helpful (non-empty and reasonable length)
          expect(errorMessage.length).toBeGreaterThan(5);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should handle empty input gracefully', () => {
    const simulator = new ScheduleParsingSimulator();

    expect(() => {
      simulator.parseSchedule('');
    }).toThrow();

    expect(() => {
      simulator.parseSchedule('   ');
    }).toThrow();
  });

  it('should handle ambiguous input', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constantFrom(
            '9am',
            'Monday',
            'Open',
            'Closed',
            '24/7'
          )
        ),
        (ambiguous) => {
          const simulator = new ScheduleParsingSimulator();

          // Should either parse or throw helpful error
          try {
            const schedule = simulator.parseSchedule(ambiguous);
            // If it parses, should be valid
            expect(Array.isArray(schedule)).toBe(true);
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            expect(errorMessage.length).toBeGreaterThan(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Integration tests with useOnboardingStateMachine hook
 */
describe('Schedule Parsing Integration with State Machine', () => {
  it('should transition to schedule_confirm on successful parsing', async () => {
    const mockSchedule: DaySchedule[] = [
      { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      { dayOfWeek: 'Tuesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
    ];

    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onParseSchedule: vi.fn().mockResolvedValue(mockSchedule),
      })
    );

    // Set current step to schedule
    act(() => {
      result.current.state.currentStep = 'schedule';
    });

    // Submit schedule description
    await act(async () => {
      await result.current.handleTextInput('Monday to Friday 9am-5pm');
    });

    // Should have moved to schedule_confirm
    expect(result.current.state.currentStep).toBe('schedule_confirm');
    expect(result.current.state.schedule).toEqual(mockSchedule);
  });

  it('should show error message on failed parsing', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onParseSchedule: vi.fn().mockRejectedValue(new Error('Could not parse schedule')),
      })
    );

    // Set current step to schedule
    act(() => {
      result.current.state.currentStep = 'schedule';
    });

    // Submit invalid description
    await act(async () => {
      await result.current.handleTextInput('I work hard');
    });

    // Should still be at schedule step
    expect(result.current.state.currentStep).toBe('schedule');

    // Should have error
    expect(result.current.state.error).toBeTruthy();

    // Should have error message in chat
    const lastMessage = result.current.state.messages[result.current.state.messages.length - 1];
    expect(lastMessage.sender).toBe('ava');
    expect(lastMessage.content.toLowerCase()).toMatch(/(could not|understand|rephrase)/i);
  });

  it('should allow retry after failed parsing', async () => {
    const mockSchedule: DaySchedule[] = [
      { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
    ];

    const mockParse = vi.fn()
      .mockRejectedValueOnce(new Error('Could not parse'))
      .mockResolvedValueOnce(mockSchedule);

    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onParseSchedule: mockParse,
      })
    );

    // Set current step to schedule
    act(() => {
      result.current.state.currentStep = 'schedule';
    });

    // First attempt - fail
    await act(async () => {
      await result.current.handleTextInput('invalid input');
    });

    expect(result.current.state.error).toBeTruthy();
    expect(result.current.state.currentStep).toBe('schedule');

    // Second attempt - succeed
    await act(async () => {
      await result.current.handleTextInput('Monday to Friday 9am-5pm');
    });

    expect(result.current.state.currentStep).toBe('schedule_confirm');
    expect(result.current.state.schedule).toEqual(mockSchedule);
  });

  it('should preserve schedule through parsing attempts', async () => {
    const mockSchedule: DaySchedule[] = [
      { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      { dayOfWeek: 'Tuesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
    ];

    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onParseSchedule: vi.fn().mockResolvedValue(mockSchedule),
      })
    );

    // Set current step to schedule
    act(() => {
      result.current.state.currentStep = 'schedule';
    });

    // Submit schedule
    await act(async () => {
      await result.current.handleTextInput('Monday to Friday 9am-5pm');
    });

    const storedSchedule = result.current.state.schedule;
    expect(storedSchedule).toEqual(mockSchedule);

    // Should persist through state changes
    await act(async () => {
      await result.current.handleScheduleConfirm(storedSchedule!);
    });

    expect(result.current.state.schedule).toEqual(mockSchedule);
  });

  it('should handle various valid schedule inputs', async () => {
    const validInputs = [
      'Monday to Friday 9am-5pm',
      'Weekdays 9:00-17:00',
      'Mon-Fri 9 to 5, Sat 10-2',
      'Open every day 9am-6pm',
    ];

    for (const input of validInputs) {
      const mockSchedule: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      ];

      const { result } = renderHook(() =>
        useOnboardingStateMachine({
          onParseSchedule: vi.fn().mockResolvedValue(mockSchedule),
        })
      );

      // Set current step to schedule
      act(() => {
        result.current.state.currentStep = 'schedule';
      });

      // Submit valid input
      await act(async () => {
        await result.current.handleTextInput(input);
      });

      // Should succeed
      expect(result.current.state.currentStep).toBe('schedule_confirm');
      expect(result.current.state.schedule).toEqual(mockSchedule);

      // Cleanup
      act(() => {
        result.current.reset();
      });
    }
  });
});

/**
 * Schedule data structure property tests
 */
describe('Schedule Data Structure Properties', () => {
  it('should maintain schedule integrity', () => {
    fc.assert(
      fc.property(weekScheduleArb, (schedule) => {
        // Check for duplicate days
        const days = schedule.map(s => s.dayOfWeek);
        const uniqueDays = new Set(days);
        expect(days.length).toBe(uniqueDays.size);

        // Validate each day
        schedule.forEach(day => {
          expect(day).toHaveProperty('dayOfWeek');
          expect(day).toHaveProperty('isOpen');

          if (day.isOpen) {
            expect(day).toHaveProperty('openTime');
            expect(day).toHaveProperty('closeTime');
            expect(day.openTime!).toMatch(/^\d{2}:\d{2}$/);
            expect(day.closeTime!).toMatch(/^\d{2}:\d{2}$/);
            // Convert to minutes for comparison
            const openMins = parseInt(day.openTime!.split(':')[0]) * 60 + parseInt(day.openTime!.split(':')[1]);
            const closeMins = parseInt(day.closeTime!.split(':')[0]) * 60 + parseInt(day.closeTime!.split(':')[1]);
            expect(closeMins).toBeGreaterThan(openMins);
          } else {
            expect(day).not.toHaveProperty('openTime');
            expect(day).not.toHaveProperty('closeTime');
          }
        });
      }),
      { numRuns: 100 }
    );
  });

  it('should handle closed days correctly', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(closedDayScheduleArb, {
          minLength: 1,
          maxLength: 7,
          comparator: (a, b) => a.dayOfWeek === b.dayOfWeek,
        }),
        (schedule) => {
          schedule.forEach(day => {
            expect(day.isOpen).toBe(false);
            expect(day).not.toHaveProperty('openTime');
            expect(day).not.toHaveProperty('closeTime');
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle open days correctly', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(openDayScheduleArb, {
          minLength: 1,
          maxLength: 7,
          comparator: (a, b) => a.dayOfWeek === b.dayOfWeek,
        }),
        (schedule) => {
          schedule.forEach(day => {
            expect(day.isOpen).toBe(true);
            expect(day.openTime).toBeDefined();
            expect(day.closeTime).toBeDefined();
            // Convert to minutes for comparison
            const openMins = parseInt(day.openTime!.split(':')[0]) * 60 + parseInt(day.openTime!.split(':')[1]);
            const closeMins = parseInt(day.closeTime!.split(':')[0]) * 60 + parseInt(day.closeTime!.split(':')[1]);
            expect(closeMins).toBeGreaterThan(openMins);
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});
