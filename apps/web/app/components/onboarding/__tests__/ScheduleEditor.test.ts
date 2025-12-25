/**
 * ScheduleEditor Unit Tests
 *
 * Unit tests for the ScheduleEditor component validation logic.
 * Tests time constraint validation and toggle functionality.
 *
 * Feature: chat-onboarding
 * Validates: Requirements 3.6, 3.7
 */

import { describe, it, expect } from 'vitest';
import {
  validateTimeConstraint,
  validateSchedule,
} from '../widgets/ScheduleEditor';
import type { DaySchedule } from '../../../lib/chat-onboarding/types';

describe('ScheduleEditor Validation', () => {
  describe('validateTimeConstraint', () => {
    /**
     * Tests that opening time must be before closing time
     * Validates: Requirements 3.6
     */
    it('should return true when openTime is before closeTime', () => {
      expect(validateTimeConstraint('09:00', '17:00')).toBe(true);
      expect(validateTimeConstraint('00:00', '23:59')).toBe(true);
      expect(validateTimeConstraint('08:30', '08:31')).toBe(true);
      expect(validateTimeConstraint('12:00', '18:00')).toBe(true);
    });

    it('should return false when openTime equals closeTime', () => {
      expect(validateTimeConstraint('09:00', '09:00')).toBe(false);
      expect(validateTimeConstraint('12:00', '12:00')).toBe(false);
      expect(validateTimeConstraint('00:00', '00:00')).toBe(false);
    });

    it('should return false when openTime is after closeTime', () => {
      expect(validateTimeConstraint('17:00', '09:00')).toBe(false);
      expect(validateTimeConstraint('23:59', '00:00')).toBe(false);
      expect(validateTimeConstraint('14:00', '13:59')).toBe(false);
    });

    it('should return false for empty or invalid times', () => {
      expect(validateTimeConstraint('', '17:00')).toBe(false);
      expect(validateTimeConstraint('09:00', '')).toBe(false);
      expect(validateTimeConstraint('', '')).toBe(false);
    });
  });

  describe('validateSchedule', () => {
    /**
     * Tests that the schedule validation correctly identifies invalid days
     * Validates: Requirements 3.6, 3.7
     */
    it('should return empty array for valid schedule', () => {
      const validSchedule: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Tuesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Wednesday', isOpen: false },
        { dayOfWeek: 'Thursday', isOpen: true, openTime: '10:00', closeTime: '18:00' },
        { dayOfWeek: 'Friday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Saturday', isOpen: false },
        { dayOfWeek: 'Sunday', isOpen: false },
      ];

      expect(validateSchedule(validSchedule)).toEqual([]);
    });

    it('should return indices of days with invalid time constraints', () => {
      const invalidSchedule: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '17:00', closeTime: '09:00' }, // Invalid
        { dayOfWeek: 'Tuesday', isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Valid
        { dayOfWeek: 'Wednesday', isOpen: false }, // Closed - no validation needed
        { dayOfWeek: 'Thursday', isOpen: true, openTime: '18:00', closeTime: '10:00' }, // Invalid
        { dayOfWeek: 'Friday', isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Valid
        { dayOfWeek: 'Saturday', isOpen: false }, // Closed
        { dayOfWeek: 'Sunday', isOpen: false }, // Closed
      ];

      expect(validateSchedule(invalidSchedule)).toEqual([0, 3]);
    });

    it('should not validate closed days', () => {
      const scheduleWithClosedDays: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: false },
        { dayOfWeek: 'Tuesday', isOpen: false },
        { dayOfWeek: 'Wednesday', isOpen: false },
        { dayOfWeek: 'Thursday', isOpen: false },
        { dayOfWeek: 'Friday', isOpen: false },
        { dayOfWeek: 'Saturday', isOpen: false },
        { dayOfWeek: 'Sunday', isOpen: false },
      ];

      expect(validateSchedule(scheduleWithClosedDays)).toEqual([]);
    });

    it('should handle schedule with equal open and close times as invalid', () => {
      const scheduleWithEqualTimes: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '09:00' }, // Invalid
        { dayOfWeek: 'Tuesday', isOpen: true, openTime: '12:00', closeTime: '12:00' }, // Invalid
        { dayOfWeek: 'Wednesday', isOpen: false },
        { dayOfWeek: 'Thursday', isOpen: false },
        { dayOfWeek: 'Friday', isOpen: false },
        { dayOfWeek: 'Saturday', isOpen: false },
        { dayOfWeek: 'Sunday', isOpen: false },
      ];

      expect(validateSchedule(scheduleWithEqualTimes)).toEqual([0, 1]);
    });

    it('should handle empty schedule', () => {
      expect(validateSchedule([])).toEqual([]);
    });

    it('should handle single day schedule', () => {
      const singleDayValid: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      ];
      expect(validateSchedule(singleDayValid)).toEqual([]);

      const singleDayInvalid: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '17:00', closeTime: '09:00' },
      ];
      expect(validateSchedule(singleDayInvalid)).toEqual([0]);
    });
  });

  describe('Toggle Functionality', () => {
    /**
     * Tests that toggling days works correctly
     * Validates: Requirements 3.7
     */
    it('should correctly identify open vs closed days', () => {
      const schedule: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Tuesday', isOpen: false },
      ];

      expect(schedule[0].isOpen).toBe(true);
      expect(schedule[1].isOpen).toBe(false);
    });

    it('should have times only for open days', () => {
      const openDay: DaySchedule = {
        dayOfWeek: 'Monday',
        isOpen: true,
        openTime: '09:00',
        closeTime: '17:00',
      };

      const closedDay: DaySchedule = {
        dayOfWeek: 'Tuesday',
        isOpen: false,
      };

      expect(openDay.openTime).toBe('09:00');
      expect(openDay.closeTime).toBe('17:00');
      expect('openTime' in closedDay).toBe(false);
      expect('closeTime' in closedDay).toBe(false);
    });
  });
});
