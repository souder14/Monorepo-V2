/**
 * Validation utilities for LLM responses
 * 
 * Provides type-safe validation for DaySchedule and ServiceItem arrays
 * returned from LLM providers.
 */

import type { DaySchedule, ServiceItem } from '../types';
import { LLMParseError } from './types';

const VALID_DAYS = [
  'Monday',
  'Tuesday', 
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday'
] as const;

const TIME_REGEX = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;

/**
 * Validates that a value is a valid DaySchedule object
 */
function isValidDaySchedule(value: unknown): value is DaySchedule {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const obj = value as Record<string, unknown>;

  // Required fields
  if (typeof obj.dayOfWeek !== 'string' || !VALID_DAYS.includes(obj.dayOfWeek as typeof VALID_DAYS[number])) {
    return false;
  }

  if (typeof obj.isOpen !== 'boolean') {
    return false;
  }

  // Optional time fields (required if isOpen is true)
  if (obj.isOpen) {
    if (typeof obj.openTime !== 'string' || !TIME_REGEX.test(obj.openTime)) {
      return false;
    }
    if (typeof obj.closeTime !== 'string' || !TIME_REGEX.test(obj.closeTime)) {
      return false;
    }
  }

  return true;
}

/**
 * Validates that a value is a valid ServiceItem object
 */
function isValidServiceItem(value: unknown): value is ServiceItem {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const obj = value as Record<string, unknown>;

  if (typeof obj.name !== 'string' || obj.name.trim() === '') {
    return false;
  }

  if (typeof obj.price !== 'number' || obj.price < 0 || !Number.isFinite(obj.price)) {
    return false;
  }

  if (typeof obj.durationMinutes !== 'number' || obj.durationMinutes < 1 || !Number.isInteger(obj.durationMinutes)) {
    return false;
  }

  return true;
}

/**
 * Validates and parses a DaySchedule array from unknown data
 * @throws LLMParseError if validation fails
 */
export function validateDayScheduleArray(data: unknown): DaySchedule[] {
  if (!Array.isArray(data)) {
    throw new LLMParseError('Expected an array of day schedules');
  }

  const result: DaySchedule[] = [];
  const seenDays = new Set<string>();

  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    
    if (!isValidDaySchedule(item)) {
      throw new LLMParseError(
        `Invalid day schedule at index ${i}: expected object with dayOfWeek, isOpen, and optional openTime/closeTime`
      );
    }

    if (seenDays.has(item.dayOfWeek)) {
      throw new LLMParseError(`Duplicate day found: ${item.dayOfWeek}`);
    }
    seenDays.add(item.dayOfWeek);

    if (item.isOpen) {
      result.push({
        dayOfWeek: item.dayOfWeek,
        isOpen: true,
        openTime: item.openTime,
        closeTime: item.closeTime
      });
    } else {
      result.push({
        dayOfWeek: item.dayOfWeek,
        isOpen: false
      });
    }
  }

  return result;
}

/**
 * Validates and parses a ServiceItem array from unknown data
 * @throws LLMParseError if validation fails
 */
export function validateServiceItemArray(data: unknown): ServiceItem[] {
  if (!Array.isArray(data)) {
    throw new LLMParseError('Expected an array of service items');
  }

  if (data.length === 0) {
    throw new LLMParseError('Expected at least one service item');
  }

  const result: ServiceItem[] = [];

  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    
    if (!isValidServiceItem(item)) {
      throw new LLMParseError(
        `Invalid service item at index ${i}: expected object with name (string), price (number >= 0), and durationMinutes (integer >= 1)`
      );
    }

    result.push({
      name: item.name.trim(),
      price: item.price,
      durationMinutes: item.durationMinutes
    });
  }

  return result;
}

/**
 * Helper to extract the first JSON array from text using bracket counting
 */
function extractJsonArray(text: string): string | null {
  let startIndex = -1;
  let bracketCount = 0;
  let inString = false;
  let isEscaped = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (isEscaped) {
      isEscaped = false;
      continue;
    }

    if (char === '\\') {
      isEscaped = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (!inString) {
      if (char === '[') {
        if (bracketCount === 0) {
          startIndex = i;
        }
        bracketCount++;
      } else if (char === ']') {
        if (bracketCount > 0) {
          bracketCount--;
          if (bracketCount === 0 && startIndex !== -1) {
            return text.substring(startIndex, i + 1);
          }
        }
      }
    }
  }

  return null;
}

/**
 * Safely parses JSON and returns the parsed value or throws LLMParseError
 */
export function safeJsonParse(text: string): unknown {
  try {
    // First try parsing the trimmed text directly
    return JSON.parse(text.trim());
  } catch {
    // If that fails, try extracting the first JSON array
    const extracted = extractJsonArray(text);
    if (extracted) {
      try {
        return JSON.parse(extracted);
      } catch (error) {
        throw new LLMParseError(
          'Failed to parse extracted JSON from LLM response.',
          error
        );
      }
    }
    
    throw new LLMParseError(
      'Failed to parse LLM response as JSON. Please try rephrasing your input.'
    );
  }
}
