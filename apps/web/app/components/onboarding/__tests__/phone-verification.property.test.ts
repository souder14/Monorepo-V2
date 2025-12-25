/**
 * Phone Verification Property-Based Tests
 *
 * Property-based tests for the phone verification flow,
 * ensuring valid phone numbers trigger verification, incorrect codes allow retry,
 * and successful verification shows confirmation.
 */

import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import { renderHook, act } from '@testing-library/react';
import { useOnboardingStateMachine } from '../../../hooks/useOnboardingStateMachine';
import type { OnboardingStep, DaySchedule, ServiceItem } from '../../../lib/chat-onboarding/types';
import type { IntegrationProvider } from '../widgets/IntegrationCard';

/**
 * Simulates phone verification state
 */
interface PhoneVerificationState {
  phoneNumber: string | null;
  phoneVerified: boolean;
  verificationAttempts: number;
  maxAttempts: number;
  currentCode: string | null;
  isLocked: boolean;
}

/**
 * Simulates the phone verification flow
 */
class PhoneVerificationSimulator {
  private state: PhoneVerificationState;
  private readonly validCode: string = '1234'; // Simulated valid code

  constructor() {
    this.state = {
      phoneNumber: null,
      phoneVerified: false,
      verificationAttempts: 0,
      maxAttempts: 3,
      currentCode: null,
      isLocked: false,
    };
  }

  /**
   * Submit a phone number
   */
  submitPhoneNumber(phone: string): { success: boolean; message: string } {
    // Normalize phone number
    const normalized = this.normalizePhone(phone);

    // Validate phone number (10-15 digits)
    const digits = normalized.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      return {
        success: false,
        message: 'Please enter a valid phone number (10-15 digits).',
      };
    }

    this.state.phoneNumber = normalized;
    this.state.verificationAttempts = 0;
    this.state.isLocked = false;

    return {
      success: true,
      message: `Verification code sent to ${normalized}`,
    };
  }

  /**
   * Submit a verification code
   */
  submitVerificationCode(code: string): { success: boolean; message: string; verified: boolean } {
    // Check if locked
    if (this.state.isLocked) {
      return {
        success: false,
        message: 'Too many failed attempts. Please request a new code.',
        verified: false,
      };
    }

    // Check if phone number was submitted
    if (!this.state.phoneNumber) {
      return {
        success: false,
        message: 'Please submit your phone number first.',
        verified: false,
      };
    }

    // Validate code format (4 digits)
    if (!/^\d{4}$/.test(code)) {
      this.state.verificationAttempts++;
      if (this.state.verificationAttempts >= this.state.maxAttempts) {
        this.state.isLocked = true;
      }
      return {
        success: false,
        message: 'Invalid code format. Please enter a 4-digit code.',
        verified: false,
      };
    }

    // Check if code matches
    if (code === this.validCode) {
      this.state.phoneVerified = true;
      this.state.verificationAttempts = 0;
      this.state.isLocked = false;
      return {
        success: true,
        message: 'Phone verified! ✓',
        verified: true,
      };
    }

    // Incorrect code
    this.state.verificationAttempts++;
    const remainingAttempts = this.state.maxAttempts - this.state.verificationAttempts;

    if (this.state.verificationAttempts >= this.state.maxAttempts) {
      this.state.isLocked = true;
      return {
        success: false,
        message: 'Too many failed attempts. Please request a new code.',
        verified: false,
      };
    }

    return {
      success: false,
      message: `Incorrect code. ${remainingAttempts} attempts remaining.`,
      verified: false,
    };
  }

  /**
   * Reset verification state
   */
  reset(): void {
    this.state.phoneNumber = null;
    this.state.phoneVerified = false;
    this.state.verificationAttempts = 0;
    this.state.currentCode = null;
    this.state.isLocked = false;
  }

  /**
   * Get current state
   */
  getState(): PhoneVerificationState {
    return { ...this.state };
  }

  /**
   * Normalize phone number (remove non-numeric except leading +)
   */
  private normalizePhone(phone: string): string {
    const trimmed = phone.trim();
    const hasPlus = trimmed.startsWith('+');
    const digits = trimmed.replace(/\D/g, '');
    return hasPlus ? `+${digits}` : digits;
  }
}

/**
 * Arbitrary for valid phone numbers (10-15 digits)
 */
const validPhoneNumberArb = fc
  .array(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), {
    minLength: 10,
    maxLength: 15,
  })
  .map((chars) => chars.join(''));

/**
 * Arbitrary for formatted phone numbers (with spaces, dashes, etc.)
 */
const formattedPhoneArb = fc.tuple(
  validPhoneNumberArb,
  fc.boolean(),
  fc.array(fc.constantFrom(' ', '-', '(', ')', '.'), { minLength: 0, maxLength: 5 })
).map(([digits, hasPlus, formatters]) => {
  const prefix = hasPlus ? '+' : '';
  // Insert formatting characters at random positions
  let result = digits.split('');
  for (let i = 0; i < formatters.length && result.length > 0; i++) {
    const pos = Math.floor(Math.random() * (result.length + 1));
    result.splice(pos, 0, formatters[i]);
  }
  return prefix + result.join('');
});

/**
 * Arbitrary for invalid phone numbers
 */
const invalidPhoneArb = fc.oneof(
  fc
    .array(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 0, maxLength: 9 })
    .map((chars) => chars.join('')),
  fc
    .array(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), {
      minLength: 16,
      maxLength: 20,
    })
    .map((chars) => chars.join('')),
  fc.constant(''),
  fc.string({ minLength: 1, maxLength: 50 })
);

/**
 * Arbitrary for verification codes (4 digits)
 */
const verificationCodeArb = fc
  .array(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), {
    minLength: 4,
    maxLength: 4,
  })
  .map((chars) => chars.join(''));

/**
 * Arbitrary for invalid verification codes
 */
const invalidCodeArb = fc.oneof(
  fc
    .array(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 0, maxLength: 3 })
    .map((chars) => chars.join('')),
  fc
    .array(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 5, maxLength: 10 })
    .map((chars) => chars.join('')),
  fc.string({ maxLength: 10 }),
  fc.constant('')
);

/**
 * **Feature: chat-onboarding, Property 3: Valid phone triggers verification**
 * **Validates: Requirements 2.3**
 *
 * For any valid phone number submitted (10-15 digits, with or without formatting),
 * the system must trigger the verification code flow.
 */
describe('Phone Verification Trigger Property', () => {
  it('should trigger verification for valid phone numbers', () => {
    fc.assert(
      fc.property(formattedPhoneArb, (phoneNumber) => {
        const simulator = new PhoneVerificationSimulator();

        // Submit phone number
        const result = simulator.submitPhoneNumber(phoneNumber);

        // Should succeed
        expect(result.success).toBe(true);

        // Phone number should be stored
        const state = simulator.getState();
        expect(state.phoneNumber).toBeTruthy();

        // Should not be verified yet
        expect(state.phoneVerified).toBe(false);

        // Should not be locked
        expect(state.isLocked).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it('should reject invalid phone numbers', () => {
    fc.assert(
      fc.property(invalidPhoneArb, (phoneNumber) => {
        const simulator = new PhoneVerificationSimulator();

        // Submit phone number
        const result = simulator.submitPhoneNumber(phoneNumber);

        // Should fail
        expect(result.success).toBe(false);

        // Phone number should not be stored
        const state = simulator.getState();
        expect(state.phoneNumber).toBeNull();

        // Should not be verified
        expect(state.phoneVerified).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it('should normalize phone number format', () => {
    fc.assert(
      fc.property(
        validPhoneNumberArb,
        fc.boolean(),
        fc.array(fc.constantFrom(' ', '-', '(', ')', '.'), { minLength: 0, maxLength: 5 }),
        fc.boolean(),
        fc.array(fc.constantFrom(' ', '-', '(', ')', '.'), { minLength: 0, maxLength: 5 }),
        (digits, hasPlus1, formatters1, hasPlus2, formatters2) => {
          const simulator1 = new PhoneVerificationSimulator();
          const simulator2 = new PhoneVerificationSimulator();

          // Create two differently formatted versions of the same phone number
          const prefix1 = hasPlus1 ? '+' : '';
          let result1 = digits.split('');
          for (let i = 0; i < formatters1.length && result1.length > 0; i++) {
            const pos = Math.floor(Math.random() * (result1.length + 1));
            result1.splice(pos, 0, formatters1[i]);
          }
          const phone1 = prefix1 + result1.join('');

          const prefix2 = hasPlus2 ? '+' : '';
          let result2 = digits.split('');
          for (let i = 0; i < formatters2.length && result2.length > 0; i++) {
            const pos = Math.floor(Math.random() * (result2.length + 1));
            result2.splice(pos, 0, formatters2[i]);
          }
          const phone2 = prefix2 + result2.join('');

          // Submit both versions
          simulator1.submitPhoneNumber(phone1);
          simulator2.submitPhoneNumber(phone2);

          // Extract just the digits from both normalized numbers for comparison
          const normalized1 = simulator1.getState().phoneNumber!;
          const normalized2 = simulator2.getState().phoneNumber!;

          // Both should have the same digit sequence (ignoring + prefix)
          const digits1 = normalized1.replace(/\D/g, '');
          const digits2 = normalized2.replace(/\D/g, '');
          expect(digits1).toBe(digits2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve the phone number through verification flow', () => {
    fc.assert(
      fc.property(formattedPhoneArb, (phoneNumber) => {
        const simulator = new PhoneVerificationSimulator();

        // Submit phone number
        const submitResult = simulator.submitPhoneNumber(phoneNumber);
        expect(submitResult.success).toBe(true);

        const storedPhone = simulator.getState().phoneNumber!;

        // Submit incorrect code (should not change phone number)
        simulator.submitVerificationCode('0000');
        expect(simulator.getState().phoneNumber).toBe(storedPhone);

        // Submit correct code
        simulator.submitVerificationCode('1234');
        expect(simulator.getState().phoneNumber).toBe(storedPhone);
      }),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: chat-onboarding, Property 4: Incorrect verification codes allow retry**
 * **Validates: Requirements 2.5**
 *
 * For any incorrect verification code submitted, the system must display an error
 * and allow the user to retry, up to a maximum number of attempts.
 */
describe('Verification Code Retry Property', () => {
  it('should allow retry after incorrect code', () => {
    fc.assert(
      fc.property(
        formattedPhoneArb,
        invalidCodeArb,
        verificationCodeArb,
        (phoneNumber, incorrectCode, correctCode) => {
          // Skip if incorrect code happens to be '1234' (the valid code)
          if (incorrectCode === '1234') return;

          const simulator = new PhoneVerificationSimulator();

          // Submit phone number
          simulator.submitPhoneNumber(phoneNumber);
          expect(simulator.getState().phoneVerified).toBe(false);

          // Submit incorrect code
          const result = simulator.submitVerificationCode(incorrectCode);
          expect(result.success).toBe(false);
          expect(result.verified).toBe(false);

          // Should still allow retry (not locked unless max attempts reached)
          const state = simulator.getState();
          if (state.verificationAttempts < state.maxAttempts) {
            expect(state.isLocked).toBe(false);
            expect(state.phoneNumber).toBeTruthy(); // Phone still stored
          }

          // Should be able to submit correct code after incorrect attempt
          if (!state.isLocked) {
            const finalResult = simulator.submitVerificationCode('1234');
            expect(finalResult.success).toBe(true);
            expect(finalResult.verified).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should track verification attempts correctly', () => {
    fc.assert(
      fc.property(
        formattedPhoneArb,
        fc.array(invalidCodeArb, { minLength: 1, maxLength: 5 }),
        (phoneNumber, incorrectCodes) => {
          const simulator = new PhoneVerificationSimulator();

          // Submit phone number
          simulator.submitPhoneNumber(phoneNumber);

          let attempts = 0;
          for (const code of incorrectCodes) {
            if (simulator.getState().isLocked) break;
            if (code === '1234') continue; // Skip valid code

            simulator.submitVerificationCode(code);
            attempts++;

            // Attempts should increase
            expect(simulator.getState().verificationAttempts).toBe(attempts);

            // Should not be verified yet
            expect(simulator.getState().phoneVerified).toBe(false);
          }

          // Final attempts count should match
          expect(Math.min(attempts, simulator.getState().maxAttempts))
            .toBe(simulator.getState().verificationAttempts);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should lock after maximum failed attempts', () => {
    fc.assert(
      fc.property(formattedPhoneArb, (phoneNumber) => {
        const simulator = new PhoneVerificationSimulator();

        // Submit phone number
        simulator.submitPhoneNumber(phoneNumber);

        // Submit incorrect codes up to max attempts
        for (let i = 0; i < simulator.getState().maxAttempts; i++) {
          expect(simulator.getState().isLocked).toBe(false);
          simulator.submitVerificationCode('0000');
        }

        // Should now be locked
        expect(simulator.getState().isLocked).toBe(true);

        // Even correct code should not work when locked
        const result = simulator.submitVerificationCode('1234');
        expect(result.success).toBe(false);
        expect(result.verified).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it('should show remaining attempts in error message', () => {
    fc.assert(
      fc.property(
        formattedPhoneArb,
        fc.integer({ min: 1, max: 2 }), // Attempt number (1 or 2)
        (phoneNumber, attemptNumber) => {
          const simulator = new PhoneVerificationSimulator();

          // Submit phone number
          simulator.submitPhoneNumber(phoneNumber);

          // Submit incorrect codes up to attempt number
          for (let i = 0; i < attemptNumber; i++) {
            const result = simulator.submitVerificationCode('0000');

            if (!simulator.getState().isLocked) {
              // Message should contain remaining attempts
              const remainingAttempts = simulator.getState().maxAttempts - simulator.getState().verificationAttempts;
              expect(result.message).toContain(remainingAttempts.toString());
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reset attempt counter after successful verification', () => {
    fc.assert(
      fc.property(
        formattedPhoneArb,
        invalidCodeArb.filter(c => c !== '1234'),
        (phoneNumber, incorrectCode) => {
          const simulator = new PhoneVerificationSimulator();

          // Submit phone number
          simulator.submitPhoneNumber(phoneNumber);

          // Submit incorrect code
          simulator.submitVerificationCode(incorrectCode);
          const attemptsAfterError = simulator.getState().verificationAttempts;
          expect(attemptsAfterError).toBeGreaterThan(0);

          // Submit correct code
          simulator.submitVerificationCode('1234');

          // Attempts should be reset after successful verification
          expect(simulator.getState().verificationAttempts).toBe(0);
          expect(simulator.getState().phoneVerified).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: chat-onboarding, Property 5: Successful verification shows confirmation**
 * **Validates: Requirements 2.6**
 *
 * For any correct verification code submitted, the system must display a confirmation
 * message and mark the phone as verified.
 */
describe('Verification Success Property', () => {
  it('should verify phone with correct code', () => {
    fc.assert(
      fc.property(formattedPhoneArb, (phoneNumber) => {
        const simulator = new PhoneVerificationSimulator();

        // Submit phone number
        simulator.submitPhoneNumber(phoneNumber);
        expect(simulator.getState().phoneVerified).toBe(false);

        // Submit correct code
        const result = simulator.submitVerificationCode('1234');

        // Should succeed
        expect(result.success).toBe(true);
        expect(result.verified).toBe(true);

        // Should show confirmation message
        expect(result.message).toContain('verified');
        expect(result.message).toContain('✓');

        // State should be updated
        expect(simulator.getState().phoneVerified).toBe(true);
        expect(simulator.getState().isLocked).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it('should maintain verified status after successful verification', () => {
    fc.assert(
      fc.property(formattedPhoneArb, invalidCodeArb.filter(c => c !== '1234'), (phoneNumber, incorrectCode) => {
        const simulator = new PhoneVerificationSimulator();

        // Submit and verify
        simulator.submitPhoneNumber(phoneNumber);
        simulator.submitVerificationCode('1234');
        expect(simulator.getState().phoneVerified).toBe(true);

        // Submit incorrect code after verification (should fail gracefully)
        const result = simulator.submitVerificationCode(incorrectCode);

        // Verified status should be maintained
        expect(simulator.getState().phoneVerified).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('should handle verification flow end-to-end', () => {
    fc.assert(
      fc.property(
        formattedPhoneArb,
        fc.array(invalidCodeArb.filter(c => c !== '1234'), { minLength: 0, maxLength: 2 }),
        (phoneNumber, incorrectCodes) => {
          const simulator = new PhoneVerificationSimulator();

          // Step 1: Submit phone number
          const submitResult = simulator.submitPhoneNumber(phoneNumber);
          expect(submitResult.success).toBe(true);
          expect(simulator.getState().phoneVerified).toBe(false);

          // Step 2: Submit some incorrect codes
          for (const code of incorrectCodes) {
            if (simulator.getState().isLocked) break;
            const incorrectResult = simulator.submitVerificationCode(code);
            expect(incorrectResult.verified).toBe(false);
            expect(simulator.getState().phoneVerified).toBe(false);
          }

          // Step 3: Submit correct code (if not locked)
          if (!simulator.getState().isLocked) {
            const correctResult = simulator.submitVerificationCode('1234');
            expect(correctResult.success).toBe(true);
            expect(correctResult.verified).toBe(true);
            expect(correctResult.message).toContain('verified');
            expect(simulator.getState().phoneVerified).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should show success message only once per successful verification', () => {
    fc.assert(
      fc.property(formattedPhoneArb, (phoneNumber) => {
        const simulator = new PhoneVerificationSimulator();

        // Submit phone number
        simulator.submitPhoneNumber(phoneNumber);

        // Submit correct code
        const result1 = simulator.submitVerificationCode('1234');
        expect(result1.success).toBe(true);
        expect(result1.verified).toBe(true);

        // Submit same code again
        const result2 = simulator.submitVerificationCode('1234');

        // Should still be successful
        expect(result2.success).toBe(true);
        expect(result2.verified).toBe(true);
      }),
      { numRuns: 100 }
    );
  });
});


/**
 * Integration tests with useOnboardingStateMachine hook
 */
describe('Phone Verification Integration with State Machine', () => {
  it('should transition from phone to phone_verify step', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine(
        {
          onSendVerificationCode: vi.fn().mockResolvedValue({
            success: true,
            message: 'Code sent',
          }),
          onSaveSession: vi.fn().mockResolvedValue(undefined),
        },
        'phone' // Start at phone step
      )
    );

    // Submit phone number
    await act(async () => {
      await result.current.handleTextInput('+1234567890');
    });

    // Should have moved to phone_verify step
    expect(result.current.state.currentStep).toBe('phone_verify');
    expect(result.current.state.phoneNumber).toBe('+1234567890');
  });

  it('should transition from phone_verify to schedule after verification', async () => {
    const mockVerify = vi.fn()
      .mockResolvedValueOnce({ success: false, message: 'Incorrect code' })
      .mockResolvedValueOnce({ success: true, message: 'Verified!' });

    const { result } = renderHook(() =>
      useOnboardingStateMachine(
        {
          onSendVerificationCode: vi.fn().mockResolvedValue({ success: true, message: 'Code sent' }),
          onVerifyCode: mockVerify,
          onSaveSession: vi.fn().mockResolvedValue(undefined),
        },
        'phone' // Start at phone step
      )
    );

    // Submit phone number
    await act(async () => {
      await result.current.handleTextInput('+1234567890');
    });

    expect(result.current.state.currentStep).toBe('phone_verify');

    // Submit incorrect code
    await act(async () => {
      await result.current.handleVerificationSubmit('0000');
    });

    // Should still be at phone_verify
    expect(result.current.state.currentStep).toBe('phone_verify');
    expect(result.current.state.error).toBeTruthy();

    // Submit correct code
    await act(async () => {
      await result.current.handleVerificationSubmit('1234');
    });

    // Should advance to schedule
    expect(result.current.state.currentStep).toBe('schedule');
  });

  it('should preserve phone number through verification attempts', async () => {
    const mockVerify = vi.fn()
      .mockResolvedValueOnce({ success: false, message: 'Incorrect code' })
      .mockResolvedValueOnce({ success: true, message: 'Verified!' });

    const { result } = renderHook(() =>
      useOnboardingStateMachine(
        {
          onSendVerificationCode: vi.fn().mockResolvedValue({ success: true, message: 'Code sent' }),
          onVerifyCode: mockVerify,
          onSaveSession: vi.fn().mockResolvedValue(undefined),
        },
        'phone' // Start at phone step
      )
    );

    const testPhone = '+15551234567';

    // Submit phone number
    await act(async () => {
      await result.current.handleTextInput(testPhone);
    });

    const storedPhone = result.current.state.phoneNumber;
    expect(storedPhone).toBe(testPhone);

    // Submit incorrect code
    await act(async () => {
      await result.current.handleVerificationSubmit('0000');
    });

    // Phone should still be stored
    expect(result.current.state.phoneNumber).toBe(storedPhone);

    // Submit correct code
    await act(async () => {
      await result.current.handleVerificationSubmit('1234');
    });

    // Phone should still be stored
    expect(result.current.state.phoneNumber).toBe(storedPhone);
  });
});
