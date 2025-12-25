/**
 * ChatContainer Property-Based Tests
 *
 * Property-based tests for error handling in the ChatContainer,
 * ensuring friendly error messages are displayed for invalid inputs.
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { createFriendlyError, type ChatError, type ErrorType } from '../ChatContainer';
import type { OnboardingStep } from '../../../lib/chat-onboarding/types';

/**
 * Arbitrary for OnboardingStep
 */
const onboardingStepArb = fc.constantFrom<OnboardingStep>(
  'welcome',
  'phone',
  'phone_verify',
  'schedule',
  'schedule_confirm',
  'services',
  'services_confirm',
  'integrations',
  'deposits',
  'complete'
);

/**
 * Arbitrary for error types
 */
const errorTypeArb = fc.constantFrom<ErrorType>(
  'validation',
  'network',
  'parsing',
  'persistence',
  'unknown'
);

/**
 * Arbitrary for validation error messages
 */
const validationErrorArb = fc.constantFrom(
  'Invalid phone number format',
  'Required field is missing',
  'Invalid email format',
  'Validation failed',
  'Invalid input provided'
);

/**
 * Arbitrary for network error messages
 */
const networkErrorArb = fc.constantFrom(
  'Network connection failed',
  'Fetch request timed out',
  'Connection timeout',
  'Network error occurred',
  'Unable to reach server',
  'You are offline'
);

/**
 * Arbitrary for parsing error messages
 */
const parsingErrorArb = fc.constantFrom(
  'Could not parse schedule',
  'Failed to understand input',
  'Parsing failed',
  'Couldn\'t process your request'
);

/**
 * Arbitrary for persistence error messages
 */
const persistenceErrorArb = fc.constantFrom(
  'Failed to save data',
  'Database error occurred',
  'Could not persist changes',
  'Save operation failed'
);

/**
 * Arbitrary for generic error messages
 */
const genericErrorArb = fc.string({ minLength: 10, maxLength: 100 });

/**
 * Arbitrary for user input strings
 */
const userInputArb = fc.string({ minLength: 1, maxLength: 200 });

/**
 * Creates an Error object with a specific message
 */
function createError(message: string): Error {
  return new Error(message);
}

/**
 * **Feature: chat-onboarding, Property 19: Invalid input shows friendly error**
 * **Validates: Requirements 7.1**
 *
 * For any invalid user input, the system must display a friendly error message
 * that explains the specific issue.
 */
describe('ChatContainer Error Message Display Property', () => {
  it('should create friendly error messages for any error', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * For any error, the system must create a user-friendly error message.
     */
    fc.assert(
      fc.property(
        fc.oneof(
          validationErrorArb,
          networkErrorArb,
          parsingErrorArb,
          persistenceErrorArb,
          genericErrorArb
        ),
        onboardingStepArb,
        userInputArb,
        (errorMessage, step, input) => {
          const error = createError(errorMessage);
          const friendlyError = createFriendlyError(error, { step, input });

          // Must have a message
          expect(friendlyError.message).toBeDefined();
          expect(friendlyError.message.length).toBeGreaterThan(0);

          // Must have an error type
          expect(friendlyError.type).toBeDefined();
          expect(['validation', 'network', 'parsing', 'persistence', 'unknown']).toContain(
            friendlyError.type
          );

          // Must indicate if it's a network error
          expect(typeof friendlyError.isNetworkError).toBe('boolean');

          // Must indicate if retry is possible
          expect(typeof friendlyError.canRetry).toBe('boolean');

          // Must preserve the failed step
          expect(friendlyError.failedStep).toBe(step);

          // Must preserve the original input
          expect(friendlyError.originalInput).toBe(input);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should categorize validation errors correctly', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * Validation errors should be categorized as 'validation' type.
     */
    fc.assert(
      fc.property(validationErrorArb, onboardingStepArb, (errorMessage, step) => {
        const error = createError(errorMessage);
        const friendlyError = createFriendlyError(error, { step });

        // Should be categorized as validation error
        expect(friendlyError.type).toBe('validation');
        expect(friendlyError.isNetworkError).toBe(false);
        expect(friendlyError.canRetry).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('should categorize network errors correctly', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * Network errors should be categorized as 'network' type and marked as network errors.
     */
    fc.assert(
      fc.property(networkErrorArb, onboardingStepArb, (errorMessage, step) => {
        const error = createError(errorMessage);
        const friendlyError = createFriendlyError(error, { step });

        // Should be categorized as network error
        expect(friendlyError.type).toBe('network');
        expect(friendlyError.isNetworkError).toBe(true);
        expect(friendlyError.canRetry).toBe(true);

        // Should have a user-friendly message about connection
        expect(friendlyError.message.toLowerCase()).toMatch(/connection|internet|try again/);
      }),
      { numRuns: 100 }
    );
  });

  it('should categorize parsing errors correctly', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * Parsing errors should be categorized as 'parsing' type.
     */
    fc.assert(
      fc.property(parsingErrorArb, onboardingStepArb, (errorMessage, step) => {
        const error = createError(errorMessage);
        const friendlyError = createFriendlyError(error, { step });

        // Should be categorized as parsing error
        expect(friendlyError.type).toBe('parsing');
        expect(friendlyError.isNetworkError).toBe(false);
        expect(friendlyError.canRetry).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('should categorize persistence errors correctly', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * Persistence errors should be categorized as 'persistence' type.
     */
    fc.assert(
      fc.property(persistenceErrorArb, onboardingStepArb, (errorMessage, step) => {
        const error = createError(errorMessage);
        const friendlyError = createFriendlyError(error, { step });

        // Should be categorized as persistence error
        expect(friendlyError.type).toBe('persistence');
        expect(friendlyError.isNetworkError).toBe(false);
        expect(friendlyError.canRetry).toBe(true);

        // Should have a user-friendly message about saving
        expect(friendlyError.message.toLowerCase()).toMatch(/save|data|try again/);
      }),
      { numRuns: 100 }
    );
  });

  it('should provide format guidance for phone step validation errors', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * Validation errors on phone step should include format guidance.
     */
    fc.assert(
      fc.property(validationErrorArb, (errorMessage) => {
        const error = createError(errorMessage);
        const friendlyError = createFriendlyError(error, { step: 'phone' });

        // Should provide format guidance for phone numbers
        expect(friendlyError.formatGuidance).toBeDefined();
        expect(friendlyError.formatGuidance).toContain('phone number');
        expect(friendlyError.formatGuidance).toMatch(/\+1.*234.*567.*8900/);
      }),
      { numRuns: 100 }
    );
  });

  it('should provide format guidance for schedule step parsing errors', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * Parsing errors on schedule step should include format guidance.
     */
    fc.assert(
      fc.property(parsingErrorArb, (errorMessage) => {
        const error = createError(errorMessage);
        const friendlyError = createFriendlyError(error, { step: 'schedule' });

        // Should provide format guidance for schedules
        expect(friendlyError.formatGuidance).toBeDefined();
        expect(friendlyError.formatGuidance?.toLowerCase()).toMatch(/schedule|monday|friday/);
      }),
      { numRuns: 100 }
    );
  });

  it('should provide format guidance for services step parsing errors', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * Parsing errors on services step should include format guidance.
     */
    fc.assert(
      fc.property(parsingErrorArb, (errorMessage) => {
        const error = createError(errorMessage);
        const friendlyError = createFriendlyError(error, { step: 'services' });

        // Should provide format guidance for services
        expect(friendlyError.formatGuidance).toBeDefined();
        expect(friendlyError.formatGuidance?.toLowerCase()).toMatch(/service|haircut|color/);
      }),
      { numRuns: 100 }
    );
  });

  it('should preserve original input for all error types', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * All errors should preserve the original user input.
     */
    fc.assert(
      fc.property(
        fc.oneof(
          validationErrorArb,
          networkErrorArb,
          parsingErrorArb,
          persistenceErrorArb
        ),
        onboardingStepArb,
        userInputArb,
        (errorMessage, step, input) => {
          const error = createError(errorMessage);
          const friendlyError = createFriendlyError(error, { step, input });

          // Original input must be preserved
          expect(friendlyError.originalInput).toBe(input);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow retry for all error types', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * All errors should allow the user to retry.
     */
    fc.assert(
      fc.property(
        fc.oneof(
          validationErrorArb,
          networkErrorArb,
          parsingErrorArb,
          persistenceErrorArb,
          genericErrorArb
        ),
        onboardingStepArb,
        (errorMessage, step) => {
          const error = createError(errorMessage);
          const friendlyError = createFriendlyError(error, { step });

          // All errors should allow retry
          expect(friendlyError.canRetry).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle non-Error objects gracefully', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * System should handle non-Error objects and still create friendly messages.
     */
    fc.assert(
      fc.property(
        fc.oneof(
          fc.string(),
          fc.integer(),
          fc.constant(null),
          fc.constant(undefined),
          fc.object()
        ),
        onboardingStepArb,
        (errorValue, step) => {
          const friendlyError = createFriendlyError(errorValue, { step });

          // Should still create a valid error object
          expect(friendlyError.message).toBeDefined();
          expect(friendlyError.message.length).toBeGreaterThan(0);
          expect(friendlyError.type).toBeDefined();
          expect(friendlyError.canRetry).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should use default message when no specific error message is available', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * When no specific error message is available, use a default friendly message.
     */
    fc.assert(
      fc.property(onboardingStepArb, fc.string({ minLength: 1, maxLength: 50 }), (step, defaultMsg) => {
        const error = createError('');
        const friendlyError = createFriendlyError(error, { step, defaultMessage: defaultMsg });

        // Should use the default message
        expect(friendlyError.message).toBe(defaultMsg);
      }),
      { numRuns: 100 }
    );
  });

  it('should create consistent error objects for the same input', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * Same error input should produce consistent error objects.
     */
    fc.assert(
      fc.property(
        fc.oneof(validationErrorArb, networkErrorArb, parsingErrorArb),
        onboardingStepArb,
        userInputArb,
        (errorMessage, step, input) => {
          const error1 = createError(errorMessage);
          const error2 = createError(errorMessage);

          const friendlyError1 = createFriendlyError(error1, { step, input });
          const friendlyError2 = createFriendlyError(error2, { step, input });

          // Should produce consistent results
          expect(friendlyError1.type).toBe(friendlyError2.type);
          expect(friendlyError1.isNetworkError).toBe(friendlyError2.isNetworkError);
          expect(friendlyError1.canRetry).toBe(friendlyError2.canRetry);
          expect(friendlyError1.message).toBe(friendlyError2.message);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle very long error messages gracefully', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * Very long error messages should be handled appropriately.
     */
    fc.assert(
      fc.property(
        fc.string({ minLength: 201, maxLength: 500 }),
        onboardingStepArb,
        (longErrorMessage, step) => {
          const error = createError(longErrorMessage);
          const friendlyError = createFriendlyError(error, { step });

          // Should create a valid error (may use default message for very long errors)
          expect(friendlyError.message).toBeDefined();
          expect(friendlyError.message.length).toBeGreaterThan(0);
          expect(friendlyError.type).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve failed step for error recovery', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * Failed step must be preserved to enable proper error recovery.
     */
    fc.assert(
      fc.property(
        fc.oneof(validationErrorArb, networkErrorArb, parsingErrorArb),
        onboardingStepArb,
        (errorMessage, step) => {
          const error = createError(errorMessage);
          const friendlyError = createFriendlyError(error, { step });

          // Failed step must be preserved
          expect(friendlyError.failedStep).toBe(step);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should provide context-appropriate guidance based on step', () => {
    /**
     * Feature: chat-onboarding, Property 19: Invalid input shows friendly error
     * Format guidance should be appropriate for the current step.
     */
    fc.assert(
      fc.property(validationErrorArb, (errorMessage) => {
        const error = createError(errorMessage);

        // Phone step should have phone guidance
        const phoneError = createFriendlyError(error, { step: 'phone' });
        if (phoneError.formatGuidance) {
          expect(phoneError.formatGuidance.toLowerCase()).toContain('phone');
        }

        // Schedule step should have schedule guidance
        const scheduleError = createFriendlyError(error, { step: 'schedule' });
        if (scheduleError.formatGuidance) {
          expect(scheduleError.formatGuidance.toLowerCase()).toMatch(/schedule|monday|friday/);
        }

        // Services step should have services guidance
        const servicesError = createFriendlyError(error, { step: 'services' });
        if (servicesError.formatGuidance) {
          expect(servicesError.formatGuidance.toLowerCase()).toMatch(/service|haircut|color/);
        }
      }),
      { numRuns: 100 }
    );
  });
});
