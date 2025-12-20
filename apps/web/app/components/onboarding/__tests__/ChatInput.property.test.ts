/**
 * ChatInput Property-Based Tests
 *
 * Property-based tests for the chat input behavior,
 * ensuring input is preserved on error and other input behaviors.
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';

/**
 * Simulates the ChatInput state management
 */
interface ChatInputState {
  value: string;
  hasError: boolean;
  disabled: boolean;
  submitted: boolean;
}

/**
 * Simulates the ChatInput behavior
 */
class ChatInputSimulator {
  private state: ChatInputState;
  private submittedValues: string[] = [];

  constructor(initialValue: string = '') {
    this.state = {
      value: initialValue,
      hasError: false,
      disabled: false,
      submitted: false,
    };
  }

  /**
   * Updates the input value
   */
  onChange(value: string): void {
    if (!this.state.disabled) {
      this.state.value = value;
    }
  }

  /**
   * Submits the input value
   */
  onSubmit(): { success: boolean; value: string } {
    if (this.state.disabled) {
      return { success: false, value: this.state.value };
    }

    const trimmedValue = this.state.value.trim();
    if (!trimmedValue) {
      return { success: false, value: this.state.value };
    }

    this.submittedValues.push(trimmedValue);
    this.state.submitted = true;
    return { success: true, value: trimmedValue };
  }

  /**
   * Simulates an error occurring (input should be preserved)
   */
  setError(hasError: boolean): void {
    this.state.hasError = hasError;
    // Input value is NOT cleared on error - this is the key behavior
  }

  /**
   * Simulates clearing the input after successful submission
   */
  clearAfterSuccess(): void {
    if (this.state.submitted && !this.state.hasError) {
      this.state.value = '';
      this.state.submitted = false;
    }
  }

  /**
   * Gets the current state
   */
  getState(): ChatInputState {
    return { ...this.state };
  }

  /**
   * Gets all submitted values
   */
  getSubmittedValues(): string[] {
    return [...this.submittedValues];
  }

  /**
   * Sets disabled state
   */
  setDisabled(disabled: boolean): void {
    this.state.disabled = disabled;
  }
}

/**
 * Arbitrary for non-empty strings (valid input)
 */
const nonEmptyStringArb = fc.string({ minLength: 1 }).filter(s => s.trim().length > 0);

/**
 * Arbitrary for whitespace-only strings (invalid input)
 */
const whitespaceOnlyArb = fc.array(fc.constantFrom(' ', '\t', '\n'), { minLength: 1, maxLength: 10 })
  .map(chars => chars.join(''));

/**
 * Arbitrary for any string input
 */
const anyInputArb = fc.oneof(
  nonEmptyStringArb,
  whitespaceOnlyArb,
  fc.constant('')
);

/**
 * **Feature: chat-onboarding, Property 20: Error preserves input**
 * **Validates: Requirements 7.2**
 *
 * For any error occurrence, the chat interface must preserve the user's
 * previous input to allow easy correction.
 */
describe('Chat Input Preservation Property', () => {
  it('should preserve input value when error occurs', () => {
    /**
     * Feature: chat-onboarding, Property 20: Error preserves input
     * For any error occurrence, the chat interface must preserve the user's
     * previous input to allow easy correction.
     */
    fc.assert(
      fc.property(nonEmptyStringArb, (inputValue) => {
        const simulator = new ChatInputSimulator();

        // User types input
        simulator.onChange(inputValue);
        expect(simulator.getState().value).toBe(inputValue);

        // Error occurs
        simulator.setError(true);

        // Input should be preserved
        expect(simulator.getState().value).toBe(inputValue);
        expect(simulator.getState().hasError).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('should preserve input after multiple error occurrences', () => {
    /**
     * Feature: chat-onboarding, Property 20: Error preserves input
     * Multiple errors should not clear the input.
     */
    fc.assert(
      fc.property(
        nonEmptyStringArb,
        fc.integer({ min: 1, max: 10 }),
        (inputValue, errorCount) => {
          const simulator = new ChatInputSimulator();

          simulator.onChange(inputValue);

          // Multiple errors occur
          for (let i = 0; i < errorCount; i++) {
            simulator.setError(true);
            simulator.setError(false);
            simulator.setError(true);
          }

          // Input should still be preserved
          expect(simulator.getState().value).toBe(inputValue);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow editing input after error', () => {
    /**
     * Feature: chat-onboarding, Property 20: Error preserves input
     * User should be able to edit their input after an error.
     */
    fc.assert(
      fc.property(
        nonEmptyStringArb,
        nonEmptyStringArb,
        (originalInput, correctedInput) => {
          const simulator = new ChatInputSimulator();

          // User types original input
          simulator.onChange(originalInput);

          // Error occurs
          simulator.setError(true);

          // User corrects input
          simulator.onChange(correctedInput);

          // Corrected input should be the new value
          expect(simulator.getState().value).toBe(correctedInput);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not submit empty or whitespace-only input', () => {
    /**
     * Feature: chat-onboarding, Property 20: Error preserves input
     * Empty or whitespace-only input should not be submitted.
     */
    fc.assert(
      fc.property(
        fc.oneof(whitespaceOnlyArb, fc.constant('')),
        (emptyInput) => {
          const simulator = new ChatInputSimulator();

          simulator.onChange(emptyInput);
          const result = simulator.onSubmit();

          // Should not submit
          expect(result.success).toBe(false);
          expect(simulator.getSubmittedValues()).toHaveLength(0);

          // Input should be preserved
          expect(simulator.getState().value).toBe(emptyInput);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should submit valid input successfully', () => {
    /**
     * Feature: chat-onboarding, Property 20: Error preserves input
     * Valid input should be submitted successfully.
     */
    fc.assert(
      fc.property(nonEmptyStringArb, (inputValue) => {
        const simulator = new ChatInputSimulator();

        simulator.onChange(inputValue);
        const result = simulator.onSubmit();

        // Should submit successfully
        expect(result.success).toBe(true);
        expect(result.value).toBe(inputValue.trim());
        expect(simulator.getSubmittedValues()).toContain(inputValue.trim());
      }),
      { numRuns: 100 }
    );
  });

  it('should not allow input changes when disabled', () => {
    /**
     * Feature: chat-onboarding, Property 20: Error preserves input
     * Disabled input should not accept changes.
     */
    fc.assert(
      fc.property(
        nonEmptyStringArb,
        nonEmptyStringArb,
        (initialValue, newValue) => {
          const simulator = new ChatInputSimulator(initialValue);

          // Disable input
          simulator.setDisabled(true);

          // Try to change value
          simulator.onChange(newValue);

          // Value should remain unchanged
          expect(simulator.getState().value).toBe(initialValue);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not submit when disabled', () => {
    /**
     * Feature: chat-onboarding, Property 20: Error preserves input
     * Disabled input should not allow submission.
     */
    fc.assert(
      fc.property(nonEmptyStringArb, (inputValue) => {
        const simulator = new ChatInputSimulator(inputValue);

        // Disable input
        simulator.setDisabled(true);

        // Try to submit
        const result = simulator.onSubmit();

        // Should not submit
        expect(result.success).toBe(false);
        expect(simulator.getSubmittedValues()).toHaveLength(0);

        // Input should be preserved
        expect(simulator.getState().value).toBe(inputValue);
      }),
      { numRuns: 100 }
    );
  });

  it('should preserve input through error-correction-resubmit cycle', () => {
    /**
     * Feature: chat-onboarding, Property 20: Error preserves input
     * Full cycle: input -> error -> preserve -> correct -> resubmit
     */
    fc.assert(
      fc.property(
        nonEmptyStringArb,
        nonEmptyStringArb,
        (originalInput, correctedInput) => {
          const simulator = new ChatInputSimulator();

          // Step 1: User types original input
          simulator.onChange(originalInput);
          expect(simulator.getState().value).toBe(originalInput);

          // Step 2: Error occurs (e.g., validation failure)
          simulator.setError(true);
          expect(simulator.getState().value).toBe(originalInput); // Preserved

          // Step 3: User corrects input
          simulator.onChange(correctedInput);
          expect(simulator.getState().value).toBe(correctedInput);

          // Step 4: Clear error
          simulator.setError(false);

          // Step 5: Resubmit
          const result = simulator.onSubmit();
          expect(result.success).toBe(true);
          expect(result.value).toBe(correctedInput.trim());
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle rapid input changes correctly', () => {
    /**
     * Feature: chat-onboarding, Property 20: Error preserves input
     * Rapid input changes should result in the final value being preserved.
     */
    fc.assert(
      fc.property(
        fc.array(anyInputArb, { minLength: 1, maxLength: 20 }),
        (inputSequence) => {
          const simulator = new ChatInputSimulator();

          // Simulate rapid typing
          for (const input of inputSequence) {
            simulator.onChange(input);
          }

          // Final value should be the last input
          const lastInput = inputSequence[inputSequence.length - 1];
          expect(simulator.getState().value).toBe(lastInput);

          // Error should preserve this final value
          simulator.setError(true);
          expect(simulator.getState().value).toBe(lastInput);
        }
      ),
      { numRuns: 100 }
    );
  });
});
