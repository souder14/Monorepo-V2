/**
 * ServiceEditor Default Values Tests
 *
 * Unit tests verifying that default service values pass validation.
 * These values are used when a user clicks "Add Service".
 *
 * Feature: chat-onboarding
 * Validates: Requirements 4.8
 */

import { describe, it, expect } from 'vitest';
import {
  validatePrice,
  validateDuration,
  validateService,
  DEFAULT_SERVICE_PRICE,
  DEFAULT_SERVICE_DURATION,
} from '../widgets/ServiceEditor';
import type { ServiceItem } from '../../../lib/chat-onboarding/types';

describe('ServiceEditor Default Values', () => {
  /**
   * **Feature: chat-onboarding, Requirement 4.8: Default service values pass validation**
   *
   * When a user clicks "Add Service", the default price and duration values must pass
   * validation without user modification. This ensures users only need to fill in the name.
   */
  it('should have valid default price', () => {
    expect(validatePrice(DEFAULT_SERVICE_PRICE)).toBe(true);
  });

  it('should have valid default duration', () => {
    expect(validateDuration(DEFAULT_SERVICE_DURATION)).toBe(true);
  });

  it('should create default service with no price or duration validation errors', () => {
    const defaultService: ServiceItem = {
      name: '',
      price: DEFAULT_SERVICE_PRICE,
      durationMinutes: DEFAULT_SERVICE_DURATION,
    };

    const errors = validateService(defaultService, 0);
    const priceErrors = errors.filter((e) => e.field === 'price');
    const durationErrors = errors.filter((e) => e.field === 'durationMinutes');

    expect(priceErrors).toHaveLength(0);
    expect(durationErrors).toHaveLength(0);
  });

  /**
   * Verify default values are reasonable for typical service businesses
   */
  it('should have reasonable default price for typical services', () => {
    // Price should be between $1 and $1000
    expect(DEFAULT_SERVICE_PRICE).toBeGreaterThanOrEqual(1);
    expect(DEFAULT_SERVICE_PRICE).toBeLessThanOrEqual(1000);
  });

  it('should have reasonable default duration for typical services', () => {
    // Duration should be between 5 minutes and 8 hours
    expect(DEFAULT_SERVICE_DURATION).toBeGreaterThanOrEqual(5);
    expect(DEFAULT_SERVICE_DURATION).toBeLessThanOrEqual(480);

    // Duration should be a multiple of 5 for easy scheduling
    expect(DEFAULT_SERVICE_DURATION % 5).toBe(0);
  });
});
