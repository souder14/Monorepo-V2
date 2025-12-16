/**
 * PrettyPrinter Property-Based Tests
 *
 * Property-based tests for schedule and service formatting,
 * ensuring consistent and parseable output.
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { PrettyPrinter } from '../PrettyPrinter';
import type { DaySchedule, ServiceItem } from '../types';

const timeArbitrary = fc
  .tuple(fc.integer({ min: 0, max: 23 }), fc.integer({ min: 0, max: 59 }))
  .map(([hours, minutes]) => 
    hours.toString().padStart(2, '0') + ':' + minutes.toString().padStart(2, '0')
  );

const dayScheduleArbitrary: fc.Arbitrary<DaySchedule> = fc.oneof(
  fc.record({
    dayOfWeek: fc.constantFrom('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'),
    isOpen: fc.constant(true as const),
    openTime: timeArbitrary,
    closeTime: timeArbitrary,
  }).filter((day) => {
    const [oh, om] = day.openTime.split(':').map(Number);
    const [ch, cm] = day.closeTime.split(':').map(Number);
    return oh * 60 + om < ch * 60 + cm;
  }),
  fc.record({
    dayOfWeek: fc.constantFrom('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'),
    isOpen: fc.constant(false as const),
  })
);

const weekScheduleArbitrary: fc.Arbitrary<DaySchedule[]> = fc
  .tuple(
    dayScheduleArbitrary,
    dayScheduleArbitrary,
    dayScheduleArbitrary,
    dayScheduleArbitrary,
    dayScheduleArbitrary,
    dayScheduleArbitrary,
    dayScheduleArbitrary
  )
  .map(([mon, tue, wed, thu, fri, sat, sun]) => [
    { ...mon, dayOfWeek: 'Monday' },
    { ...tue, dayOfWeek: 'Tuesday' },
    { ...wed, dayOfWeek: 'Wednesday' },
    { ...thu, dayOfWeek: 'Thursday' },
    { ...fri, dayOfWeek: 'Friday' },
    { ...sat, dayOfWeek: 'Saturday' },
    { ...sun, dayOfWeek: 'Sunday' },
  ]);

describe('PrettyPrinter', () => {
  describe('formatSchedule', () => {
    it('should format empty schedule', () => {
      expect(PrettyPrinter.formatSchedule([])).toBe('No schedule provided');
    });

    it('should format a single open day', () => {
      const schedule: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      ];
      expect(PrettyPrinter.formatSchedule(schedule)).toBe('Monday 9:00 AM - 5:00 PM');
    });

    it('should format a single closed day', () => {
      const schedule: DaySchedule[] = [{ dayOfWeek: 'Sunday', isOpen: false }];
      expect(PrettyPrinter.formatSchedule(schedule)).toBe('Sunday closed');
    });

    it('should group consecutive days with same schedule', () => {
      const schedule: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Tuesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Wednesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Thursday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Friday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Saturday', isOpen: false },
        { dayOfWeek: 'Sunday', isOpen: false },
      ];
      // Note: 2 consecutive days use "X and Y" format
      expect(PrettyPrinter.formatSchedule(schedule)).toBe(
        'Monday-Friday 9:00 AM - 5:00 PM, Saturday and Sunday closed'
      );
    });

    it('should NOT group non-consecutive days with same schedule', () => {
      const schedule: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Wednesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Friday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      ];
      expect(PrettyPrinter.formatSchedule(schedule)).toBe(
        'Monday 9:00 AM - 5:00 PM, Wednesday 9:00 AM - 5:00 PM, Friday 9:00 AM - 5:00 PM'
      );
    });
  });

  describe('formatServices', () => {
    it('should format empty services', () => {
      expect(PrettyPrinter.formatServices([])).toBe('No services provided');
    });

    it('should format a single service', () => {
      const services: ServiceItem[] = [
        { name: 'Haircut', price: 50, durationMinutes: 60 }
      ];
      // Note: Implementation includes $ sign
      expect(PrettyPrinter.formatServices(services)).toContain('Haircut');
      expect(PrettyPrinter.formatServices(services)).toContain('50.00');
      expect(PrettyPrinter.formatServices(services)).toContain('60 min');
    });

    it('should format multiple services', () => {
      const services: ServiceItem[] = [
        { name: 'Haircut', price: 50, durationMinutes: 60 },
        { name: 'Color Treatment', price: 120, durationMinutes: 90 },
      ];
      const result = PrettyPrinter.formatServices(services);
      expect(result).toContain('Haircut');
      expect(result).toContain('Color Treatment');
      expect(result).toContain('50.00');
      expect(result).toContain('120.00');
    });
  });

  describe('Schedule format-parse round-trip', () => {
    /**
     * Feature: chat-onboarding, Property 31: Schedule format-parse round-trip
     * For any valid DaySchedule array, formatting it to human-readable text
     * then parsing that text back must produce an equivalent schedule structure.
     * Validates: Requirements 12.3
     */
    it('should round-trip schedules correctly', () => {
      fc.assert(
        fc.property(weekScheduleArbitrary, (schedule) => {
          const formatted = PrettyPrinter.formatSchedule(schedule);
          const parsed = PrettyPrinter.parseFormattedSchedule(formatted);

          expect(parsed.length).toBe(schedule.length);

          for (let i = 0; i < schedule.length; i++) {
            const original = schedule[i];
            const result = parsed[i];

            expect(result.dayOfWeek).toBe(original.dayOfWeek);
            expect(result.isOpen).toBe(original.isOpen);

            if (original.isOpen && result.isOpen) {
              expect(result.openTime).toBe(original.openTime);
              expect(result.closeTime).toBe(original.closeTime);
            }
          }
        }),
        { numRuns: 100 }
      );
    });

    it('should round-trip empty schedule', () => {
      const formatted = PrettyPrinter.formatSchedule([]);
      const parsed = PrettyPrinter.parseFormattedSchedule(formatted);
      expect(parsed).toEqual([]);
    });

    it('should round-trip single day schedule', () => {
      const schedule: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      ];
      const formatted = PrettyPrinter.formatSchedule(schedule);
      const parsed = PrettyPrinter.parseFormattedSchedule(formatted);
      expect(parsed).toEqual(schedule);
    });

    it('should round-trip mixed open/closed schedule', () => {
      const schedule: DaySchedule[] = [
        { dayOfWeek: 'Monday', isOpen: true, openTime: '08:00', closeTime: '18:00' },
        { dayOfWeek: 'Tuesday', isOpen: false },
        { dayOfWeek: 'Wednesday', isOpen: true, openTime: '10:00', closeTime: '16:00' },
        { dayOfWeek: 'Thursday', isOpen: false },
        { dayOfWeek: 'Friday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 'Saturday', isOpen: false },
        { dayOfWeek: 'Sunday', isOpen: false },
      ];
      const formatted = PrettyPrinter.formatSchedule(schedule);
      const parsed = PrettyPrinter.parseFormattedSchedule(formatted);
      expect(parsed).toEqual(schedule);
    });
  });

  describe('Service format-parse round-trip', () => {
    const serviceItemArbitrary: fc.Arbitrary<ServiceItem> = fc.record({
      name: fc.string({ minLength: 1, maxLength: 50 })
        .filter(s => !s.includes('(') && !s.includes(')') && s.trim().length > 0)
        .map(s => s.trim()), // Normalize by trimming since the format cannot preserve leading/trailing spaces
      price: fc.float({ min: Math.fround(0.01), max: Math.fround(10000), noNaN: true }).map(p => Math.round(p * 100) / 100),
      durationMinutes: fc.integer({ min: 1, max: 480 }),
    });

    const serviceListArbitrary: fc.Arbitrary<ServiceItem[]> = fc.array(serviceItemArbitrary, { minLength: 0, maxLength: 20 });

    /**
     * Feature: chat-onboarding, Property 32: Service format-parse round-trip
     * For any valid ServiceItem array, formatting it to human-readable text
     * then parsing that text back must produce an equivalent service list structure.
     * Validates: Requirements 12.4
     */
    it('should round-trip services correctly', () => {
      fc.assert(
        fc.property(serviceListArbitrary, (services) => {
          const formatted = PrettyPrinter.formatServices(services);
          const parsed = PrettyPrinter.parseFormattedServices(formatted);

          expect(parsed.length).toBe(services.length);

          for (let i = 0; i < services.length; i++) {
            const original = services[i];
            const result = parsed[i];

            expect(result.name).toBe(original.name);
            expect(result.price).toBeCloseTo(original.price, 2);
            expect(result.durationMinutes).toBe(original.durationMinutes);
          }
        }),
        { numRuns: 100 }
      );
    });

    it('should round-trip empty services', () => {
      const formatted = PrettyPrinter.formatServices([]);
      const parsed = PrettyPrinter.parseFormattedServices(formatted);
      expect(parsed).toEqual([]);
    });

    it('should round-trip single service', () => {
      const services: ServiceItem[] = [
        { name: 'Haircut', price: 50, durationMinutes: 60 }
      ];
      const formatted = PrettyPrinter.formatServices(services);
      const parsed = PrettyPrinter.parseFormattedServices(formatted);
      expect(parsed).toEqual(services);
    });

    it('should round-trip multiple services', () => {
      const services: ServiceItem[] = [
        { name: 'Haircut', price: 50, durationMinutes: 60 },
        { name: 'Color Treatment', price: 120.50, durationMinutes: 90 },
        { name: 'Blowout', price: 35, durationMinutes: 30 },
      ];
      const formatted = PrettyPrinter.formatServices(services);
      const parsed = PrettyPrinter.parseFormattedServices(formatted);
      
      expect(parsed.length).toBe(services.length);
      for (let i = 0; i < services.length; i++) {
        expect(parsed[i].name).toBe(services[i].name);
        expect(parsed[i].price).toBeCloseTo(services[i].price, 2);
        expect(parsed[i].durationMinutes).toBe(services[i].durationMinutes);
      }
    });
  });
});
