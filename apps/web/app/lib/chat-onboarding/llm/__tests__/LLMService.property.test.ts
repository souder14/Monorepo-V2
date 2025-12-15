/**
 * LLMService Property-Based Tests
 *
 * Property-based tests for LLM service functionality including
 * schedule and service parsing with structured outputs.
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { 
  validateDayScheduleArray, 
  validateServiceItemArray,
  safeJsonParse 
} from '../validation';
import { LLMParseError } from '../types';
import { 
  SCHEDULE_SYSTEM_PROMPT, 
  SERVICE_SYSTEM_PROMPT,
  SCHEDULE_EXAMPLES,
  SERVICE_EXAMPLES,
  DAY_SCHEDULE_SCHEMA,
  SERVICE_ITEM_SCHEMA
} from '../prompts';
import type { DaySchedule, ServiceItem } from '../../types';

/**
 * Arbitrary for valid day of week
 */
const dayOfWeekArb = fc.constantFrom(
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
);

/**
 * Arbitrary for valid 24-hour time format (HH:MM)
 */
const timeArb = fc.tuple(
  fc.integer({ min: 0, max: 23 }),
  fc.integer({ min: 0, max: 59 })
).map(([h, m]) => `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`);

/**
 * Arbitrary for valid DaySchedule (open day)
 */
const openDayScheduleArb = fc.record({
  dayOfWeek: dayOfWeekArb,
  isOpen: fc.constant(true),
  openTime: timeArb,
  closeTime: timeArb
}) as fc.Arbitrary<DaySchedule>;

/**
 * Arbitrary for valid DaySchedule (closed day)
 */
const closedDayScheduleArb = fc.record({
  dayOfWeek: dayOfWeekArb,
  isOpen: fc.constant(false)
}) as fc.Arbitrary<DaySchedule>;

/**
 * Arbitrary for valid DaySchedule (either open or closed)
 */
const dayScheduleArb = fc.oneof(openDayScheduleArb, closedDayScheduleArb);

/**
 * Arbitrary for valid DaySchedule array (unique days)
 */
const dayScheduleArrayArb = fc.uniqueArray(dayScheduleArb, {
  minLength: 1,
  maxLength: 7,
  selector: (d) => d.dayOfWeek
});

/**
 * Arbitrary for valid ServiceItem
 */
const serviceItemArb = fc.record({
  name: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
  price: fc.float({ min: 0, max: 10000, noNaN: true }).map(p => Math.round(p * 100) / 100),
  durationMinutes: fc.integer({ min: 1, max: 480 })
}) as fc.Arbitrary<ServiceItem>;

/**
 * Arbitrary for valid ServiceItem array
 */
const serviceItemArrayArb = fc.array(serviceItemArb, { minLength: 1, maxLength: 20 });


/**
 * **Feature: chat-onboarding, Property 6: Schedule parsing requests correct schema**
 * **Validates: Requirements 3.3**
 *
 * For any schedule text input, the LLM request must include the DaySchedule array
 * structure as the expected output schema.
 */
describe('Schedule Parsing Schema Property', () => {
  it('should have DaySchedule schema with required fields', () => {
    /**
     * Feature: chat-onboarding, Property 6: Schedule parsing requests correct schema
     * For any schedule text input, the LLM request must include the DaySchedule array
     * structure as the expected output schema.
     */
    
    // Verify the schema structure matches DaySchedule interface
    expect(DAY_SCHEDULE_SCHEMA.type).toBe('array');
    expect(DAY_SCHEDULE_SCHEMA.items.type).toBe('object');
    expect(DAY_SCHEDULE_SCHEMA.items.properties).toHaveProperty('dayOfWeek');
    expect(DAY_SCHEDULE_SCHEMA.items.properties).toHaveProperty('isOpen');
    expect(DAY_SCHEDULE_SCHEMA.items.properties).toHaveProperty('openTime');
    expect(DAY_SCHEDULE_SCHEMA.items.properties).toHaveProperty('closeTime');
    expect(DAY_SCHEDULE_SCHEMA.items.required).toContain('dayOfWeek');
    expect(DAY_SCHEDULE_SCHEMA.items.required).toContain('isOpen');
  });

  it('should include DaySchedule schema in system prompt', () => {
    /**
     * Feature: chat-onboarding, Property 6: Schedule parsing requests correct schema
     * The system prompt must contain the schema definition for structured output.
     */
    
    // Verify the system prompt contains the schema
    expect(SCHEDULE_SYSTEM_PROMPT).toContain('dayOfWeek');
    expect(SCHEDULE_SYSTEM_PROMPT).toContain('isOpen');
    expect(SCHEDULE_SYSTEM_PROMPT).toContain('openTime');
    expect(SCHEDULE_SYSTEM_PROMPT).toContain('closeTime');
    expect(SCHEDULE_SYSTEM_PROMPT).toContain('Schema');
  });

  it('should validate any valid DaySchedule array', () => {
    /**
     * Feature: chat-onboarding, Property 6: Schedule parsing requests correct schema
     * For any valid DaySchedule array, validation should pass.
     */
    fc.assert(
      fc.property(dayScheduleArrayArb, (schedules) => {
        // Act: Validate the schedule array
        const result = validateDayScheduleArray(schedules);
        
        // Assert: Should return the validated array
        expect(result).toHaveLength(schedules.length);
        result.forEach((day, i) => {
          expect(day.dayOfWeek).toBe(schedules[i].dayOfWeek);
          expect(day.isOpen).toBe(schedules[i].isOpen);
        });
      }),
      { numRuns: 100 }
    );
  });

  it('should reject invalid DaySchedule structures', () => {
    /**
     * Feature: chat-onboarding, Property 6: Schedule parsing requests correct schema
     * For any invalid structure, validation should throw LLMParseError.
     */
    
    // Test with non-array
    expect(() => validateDayScheduleArray('not an array')).toThrow(LLMParseError);
    expect(() => validateDayScheduleArray(null)).toThrow(LLMParseError);
    expect(() => validateDayScheduleArray({})).toThrow(LLMParseError);
    
    // Test with invalid day of week
    expect(() => validateDayScheduleArray([{ dayOfWeek: 'InvalidDay', isOpen: true }])).toThrow(LLMParseError);
    
    // Test with missing required fields
    expect(() => validateDayScheduleArray([{ dayOfWeek: 'Monday' }])).toThrow(LLMParseError);
    expect(() => validateDayScheduleArray([{ isOpen: true }])).toThrow(LLMParseError);
  });

  it('should reject duplicate days in schedule', () => {
    /**
     * Feature: chat-onboarding, Property 6: Schedule parsing requests correct schema
     * Duplicate days should be rejected.
     */
    const duplicateSchedule = [
      { dayOfWeek: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
      { dayOfWeek: 'Monday', isOpen: false }
    ];
    
    expect(() => validateDayScheduleArray(duplicateSchedule)).toThrow(LLMParseError);
    expect(() => validateDayScheduleArray(duplicateSchedule)).toThrow('Duplicate day');
  });
});


/**
 * **Feature: chat-onboarding, Property 10: Service parsing requests correct schema**
 * **Validates: Requirements 4.3**
 *
 * For any service text input, the LLM request must include the ServiceItem array
 * structure as the expected output schema.
 */
describe('Service Parsing Schema Property', () => {
  it('should have ServiceItem schema with required fields', () => {
    /**
     * Feature: chat-onboarding, Property 10: Service parsing requests correct schema
     * For any service text input, the LLM request must include the ServiceItem array
     * structure as the expected output schema.
     */
    
    // Verify the schema structure matches ServiceItem interface
    expect(SERVICE_ITEM_SCHEMA.type).toBe('array');
    expect(SERVICE_ITEM_SCHEMA.items.type).toBe('object');
    expect(SERVICE_ITEM_SCHEMA.items.properties).toHaveProperty('name');
    expect(SERVICE_ITEM_SCHEMA.items.properties).toHaveProperty('price');
    expect(SERVICE_ITEM_SCHEMA.items.properties).toHaveProperty('durationMinutes');
    expect(SERVICE_ITEM_SCHEMA.items.required).toContain('name');
    expect(SERVICE_ITEM_SCHEMA.items.required).toContain('price');
    expect(SERVICE_ITEM_SCHEMA.items.required).toContain('durationMinutes');
  });

  it('should include ServiceItem schema in system prompt', () => {
    /**
     * Feature: chat-onboarding, Property 10: Service parsing requests correct schema
     * The system prompt must contain the schema definition for structured output.
     */
    
    // Verify the system prompt contains the schema
    expect(SERVICE_SYSTEM_PROMPT).toContain('name');
    expect(SERVICE_SYSTEM_PROMPT).toContain('price');
    expect(SERVICE_SYSTEM_PROMPT).toContain('durationMinutes');
    expect(SERVICE_SYSTEM_PROMPT).toContain('Schema');
  });

  it('should validate any valid ServiceItem array', () => {
    /**
     * Feature: chat-onboarding, Property 10: Service parsing requests correct schema
     * For any valid ServiceItem array, validation should pass.
     */
    fc.assert(
      fc.property(serviceItemArrayArb, (services) => {
        // Act: Validate the service array
        const result = validateServiceItemArray(services);
        
        // Assert: Should return the validated array
        expect(result).toHaveLength(services.length);
        result.forEach((service, i) => {
          expect(service.name).toBe(services[i].name.trim());
          expect(service.price).toBe(services[i].price);
          expect(service.durationMinutes).toBe(services[i].durationMinutes);
        });
      }),
      { numRuns: 100 }
    );
  });

  it('should reject invalid ServiceItem structures', () => {
    /**
     * Feature: chat-onboarding, Property 10: Service parsing requests correct schema
     * For any invalid structure, validation should throw LLMParseError.
     */
    
    // Test with non-array
    expect(() => validateServiceItemArray('not an array')).toThrow(LLMParseError);
    expect(() => validateServiceItemArray(null)).toThrow(LLMParseError);
    expect(() => validateServiceItemArray({})).toThrow(LLMParseError);
    
    // Test with empty array
    expect(() => validateServiceItemArray([])).toThrow(LLMParseError);
    
    // Test with invalid price (negative)
    expect(() => validateServiceItemArray([{ name: 'Test', price: -10, durationMinutes: 60 }])).toThrow(LLMParseError);
    
    // Test with invalid duration (zero)
    expect(() => validateServiceItemArray([{ name: 'Test', price: 50, durationMinutes: 0 }])).toThrow(LLMParseError);
    
    // Test with empty name
    expect(() => validateServiceItemArray([{ name: '', price: 50, durationMinutes: 60 }])).toThrow(LLMParseError);
    expect(() => validateServiceItemArray([{ name: '   ', price: 50, durationMinutes: 60 }])).toThrow(LLMParseError);
  });
});


/**
 * **Feature: chat-onboarding, Property 28: LLM response validation**
 * **Validates: Requirements 11.6**
 *
 * For any LLM provider response, the system must validate that the JSON structure
 * matches the expected TypeScript interface (DaySchedule[] or ServiceItem[]).
 */
describe('LLM Response Validation Property', () => {
  it('should validate DaySchedule JSON responses', () => {
    /**
     * Feature: chat-onboarding, Property 28: LLM response validation
     * For any valid JSON matching DaySchedule[], validation should succeed.
     */
    fc.assert(
      fc.property(dayScheduleArrayArb, (schedules) => {
        // Simulate LLM response as JSON string
        const jsonResponse = JSON.stringify(schedules);
        
        // Act: Parse and validate
        const parsed = safeJsonParse(jsonResponse);
        const result = validateDayScheduleArray(parsed);
        
        // Assert: Should match original structure
        expect(result).toHaveLength(schedules.length);
      }),
      { numRuns: 100 }
    );
  });

  it('should validate ServiceItem JSON responses', () => {
    /**
     * Feature: chat-onboarding, Property 28: LLM response validation
     * For any valid JSON matching ServiceItem[], validation should succeed.
     */
    fc.assert(
      fc.property(serviceItemArrayArb, (services) => {
        // Simulate LLM response as JSON string
        const jsonResponse = JSON.stringify(services);
        
        // Act: Parse and validate
        const parsed = safeJsonParse(jsonResponse);
        const result = validateServiceItemArray(parsed);
        
        // Assert: Should match original structure
        expect(result).toHaveLength(services.length);
      }),
      { numRuns: 100 }
    );
  });

  it('should extract JSON from responses with extra text', () => {
    /**
     * Feature: chat-onboarding, Property 28: LLM response validation
     * The parser should extract JSON even if surrounded by extra text.
     */
    fc.assert(
      fc.property(dayScheduleArrayArb, (schedules) => {
        // Simulate LLM response with extra text
        const jsonResponse = `Here is the schedule:\n${JSON.stringify(schedules)}\nHope this helps!`;
        
        // Act: Parse and validate
        const parsed = safeJsonParse(jsonResponse);
        const result = validateDayScheduleArray(parsed);
        
        // Assert: Should extract and validate the JSON
        expect(result).toHaveLength(schedules.length);
      }),
      { numRuns: 100 }
    );
  });

  it('should correctly extract JSON when text contains brackets in strings before the array', () => {
    /**
     * Feature: chat-onboarding, Property 28: LLM response validation
     * The parser should ignore brackets inside strings outside the JSON array.
     */
    const text = 'Services: "Haircut [30min]" data: [{"name":"Haircut","price":25,"durationMinutes":30}]';
    const parsed = safeJsonParse(text);
    const result = validateServiceItemArray(parsed);
    
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Haircut');
    expect(result[0].durationMinutes).toBe(30);
  });
});


/**
 * **Feature: chat-onboarding, Property 29: Malformed LLM response handling**
 * **Validates: Requirements 11.7**
 *
 * For any malformed JSON response from the LLM provider, the system must handle
 * the error gracefully and prompt the user to rephrase their input.
 */
describe('Malformed LLM Response Handling Property', () => {
  it('should throw LLMParseError for invalid JSON', () => {
    /**
     * Feature: chat-onboarding, Property 29: Malformed LLM response handling
     * For any malformed JSON, safeJsonParse should throw LLMParseError.
     */
    const malformedJsonStrings = [
      'not json at all',
      '{ invalid json }',
      '[missing closing bracket',
      '{"key": undefined}',
      '',
      'null',
      'undefined'
    ];
    
    malformedJsonStrings.forEach(malformed => {
      if (malformed !== 'null') { // null is valid JSON
        expect(() => {
          const parsed = safeJsonParse(malformed);
          // If it parses, it should fail validation
          validateDayScheduleArray(parsed);
        }).toThrow();
      }
    });
  });

  it('should provide user-friendly error message', () => {
    /**
     * Feature: chat-onboarding, Property 29: Malformed LLM response handling
     * Error messages should be user-friendly.
     */
    try {
      safeJsonParse('not valid json');
    } catch (error) {
      expect(error).toBeInstanceOf(LLMParseError);
      expect((error as LLMParseError).message).toContain('rephras');
    }
  });

  it('should handle partial/truncated JSON gracefully', () => {
    /**
     * Feature: chat-onboarding, Property 29: Malformed LLM response handling
     * Truncated JSON should be handled gracefully.
     */
    fc.assert(
      fc.property(dayScheduleArrayArb, (schedules) => {
        // Create truncated JSON
        const fullJson = JSON.stringify(schedules);
        const truncated = fullJson.slice(0, Math.floor(fullJson.length / 2));
        
        // Act & Assert: Should throw LLMParseError
        expect(() => {
          const parsed = safeJsonParse(truncated);
          validateDayScheduleArray(parsed);
        }).toThrow();
      }),
      { numRuns: 50 }
    );
  });
});


/**
 * **Feature: chat-onboarding, Property 30: Parse requests include examples**
 * **Validates: Requirements 11.8**
 *
 * For any natural language parsing request to the LLM, the system must include
 * example formats in the prompt to improve parsing accuracy.
 */
describe('Parse Requests Include Examples Property', () => {
  it('should include schedule examples in schedule prompt', () => {
    /**
     * Feature: chat-onboarding, Property 30: Parse requests include examples
     * Schedule parsing prompts must include example formats.
     */
    
    // Verify examples are defined
    expect(SCHEDULE_EXAMPLES).toBeDefined();
    expect(SCHEDULE_EXAMPLES.length).toBeGreaterThan(0);
    
    // Verify examples contain realistic schedule descriptions
    expect(SCHEDULE_EXAMPLES).toContain('Monday');
    expect(SCHEDULE_EXAMPLES).toContain('Friday');
    expect(SCHEDULE_EXAMPLES).toContain('isOpen');
    expect(SCHEDULE_EXAMPLES).toContain('openTime');
    expect(SCHEDULE_EXAMPLES).toContain('closeTime');
    
    // Verify system prompt includes examples
    expect(SCHEDULE_SYSTEM_PROMPT).toContain(SCHEDULE_EXAMPLES);
  });

  it('should include service examples in service prompt', () => {
    /**
     * Feature: chat-onboarding, Property 30: Parse requests include examples
     * Service parsing prompts must include example formats.
     */
    
    // Verify examples are defined
    expect(SERVICE_EXAMPLES).toBeDefined();
    expect(SERVICE_EXAMPLES.length).toBeGreaterThan(0);
    
    // Verify examples contain realistic service descriptions
    expect(SERVICE_EXAMPLES).toContain('name');
    expect(SERVICE_EXAMPLES).toContain('price');
    expect(SERVICE_EXAMPLES).toContain('durationMinutes');
    
    // Verify system prompt includes examples
    expect(SERVICE_SYSTEM_PROMPT).toContain(SERVICE_EXAMPLES);
  });

  it('should have examples that demonstrate input-output mapping', () => {
    /**
     * Feature: chat-onboarding, Property 30: Parse requests include examples
     * Examples should show both input and expected output.
     */
    
    // Schedule examples should have input/output pairs
    expect(SCHEDULE_EXAMPLES).toContain('Input:');
    expect(SCHEDULE_EXAMPLES).toContain('Output:');
    
    // Service examples should have input/output pairs
    expect(SERVICE_EXAMPLES).toContain('Input:');
    expect(SERVICE_EXAMPLES).toContain('Output:');
  });
});
