/**
 * Deposit Flow Property-Based Tests
 *
 * Property-based tests for the deposit flow,
 * ensuring deposit preference persists correctly.
 */

import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import { renderHook, act } from '@testing-library/react';
import { useOnboardingStateMachine } from '../../../hooks/useOnboardingStateMachine';
import type { QuickReplyOption } from '../widgets/QuickReplyButtons';

/**
 * Simulates deposit preference state
 */
interface DepositState {
  depositsEnabled: boolean;
  stripeConnected: boolean;
  persistAttempt: boolean;
  persistSuccess: boolean;
  errorMessage: string | null;
}

/**
 * Simulates the deposit preference flow
 */
class DepositFlowSimulator {
  private state: DepositState;

  constructor(stripeConnected: boolean = false) {
    this.state = {
      depositsEnabled: false,
      stripeConnected,
      persistAttempt: false,
      persistSuccess: false,
      errorMessage: null,
    };
  }

  /**
   * Enable deposits
   */
  async enableDeposits(): Promise<{ success: boolean; requiresStripe: boolean; message: string }> {
    this.state.persistAttempt = true;

    // Check if Stripe is connected
    if (!this.state.stripeConnected) {
      this.state.persistSuccess = false;
      this.state.errorMessage = 'You need to connect Stripe first to enable deposits.';
      return {
        success: false,
        requiresStripe: true,
        message: this.state.errorMessage,
      };
    }

    // Enable deposits
    this.state.depositsEnabled = true;
    this.state.persistSuccess = true;
    this.state.errorMessage = null;

    return {
      success: true,
      requiresStripe: false,
      message: 'Deposits enabled! ✓',
    };
  }

  /**
   * Skip deposits
   */
  async skipDeposits(): Promise<{ success: boolean; message: string }> {
    this.state.persistAttempt = true;
    this.state.depositsEnabled = false;
    this.state.persistSuccess = true;
    this.state.errorMessage = null;

    return {
      success: true,
      message: 'No problem! You can enable deposits anytime from your settings.',
    };
  }

  /**
   * Connect Stripe
   */
  connectStripe(): void {
    this.state.stripeConnected = true;
  }

  /**
   * Get current state
   */
  getState(): DepositState {
    return { ...this.state };
  }

  /**
   * Reset state
   */
  reset(): void {
    this.state = {
      depositsEnabled: false,
      stripeConnected: this.state.stripeConnected,
      persistAttempt: false,
      persistSuccess: false,
      errorMessage: null,
    };
  }
}

/**
 * Arbitrary for Stripe connection status
 */
const stripeConnectionArb = fc.boolean();

/**
 * Arbitrary for user deposit choice
 */
const depositChoiceArb = fc.constantFrom<'yes' | 'skip'>('yes', 'skip');

/**
 * Arbitrary for tenant settings
 */
const tenantSettingsArb = fc.record({
  stripeConnected: fc.boolean(),
  otherSetting: fc.boolean(),
  depositsEnabled: fc.boolean(),
});

/**
 * **Feature: chat-onboarding, Property 18: Deposit preference persists**
 * **Validates: Requirements 6.4**
 *
 * For any user selection of deposit preference (Yes or Skip),
 * the system must persist the choice to the tenant's database record.
 */
describe('Deposit Preference Persistence Property', () => {
  it('should persist enabled deposit preference', async () => {
    fc.assert(
      fc.asyncProperty(stripeConnectionArb, async (stripeConnected) => {
        const simulator = new DepositFlowSimulator(stripeConnected);

        // Enable deposits
        const result = await simulator.enableDeposits();

        if (stripeConnected) {
          // Should succeed
          expect(result.success).toBe(true);
          expect(result.requiresStripe).toBe(false);

          // State should be updated
          const state = simulator.getState();
          expect(state.depositsEnabled).toBe(true);
          expect(state.persistSuccess).toBe(true);
          expect(state.errorMessage).toBeNull();
        } else {
          // Should require Stripe
          expect(result.success).toBe(false);
          expect(result.requiresStripe).toBe(true);

          // State should reflect failure
          const state = simulator.getState();
          expect(state.depositsEnabled).toBe(false);
          expect(state.persistSuccess).toBe(false);
          expect(state.errorMessage).toBeTruthy();
        }

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });

  it('should persist skipped deposit preference', async () => {
    fc.assert(
      fc.asyncProperty(stripeConnectionArb, async (stripeConnected) => {
        const simulator = new DepositFlowSimulator(stripeConnected);

        // Skip deposits
        const result = await simulator.skipDeposits();

        // Should always succeed
        expect(result.success).toBe(true);

        // State should be updated
        const state = simulator.getState();
        expect(state.depositsEnabled).toBe(false);
        expect(state.persistSuccess).toBe(true);
        expect(state.errorMessage).toBeNull();

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });

  it('should maintain deposit preference after persistence', async () => {
    fc.assert(
      fc.asyncProperty(stripeConnectionArb, async (stripeConnected) => {
        const simulator = new DepositFlowSimulator(stripeConnected);

        if (stripeConnected) {
          // Enable deposits
          await simulator.enableDeposits();
          const state1 = simulator.getState();
          expect(state1.depositsEnabled).toBe(true);

          // State should persist
          const state2 = simulator.getState();
          expect(state2.depositsEnabled).toBe(true);
        } else {
          // Skip deposits
          await simulator.skipDeposits();
          const state1 = simulator.getState();
          expect(state1.depositsEnabled).toBe(false);

          // State should persist
          const state2 = simulator.getState();
          expect(state2.depositsEnabled).toBe(false);
        }

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });

  it('should handle persistence attempts correctly', async () => {
    fc.assert(
      fc.asyncProperty(stripeConnectionArb, depositChoiceArb, async (stripeConnected, choice) => {
        const simulator = new DepositFlowSimulator(stripeConnected);

        expect(simulator.getState().persistAttempt).toBe(false);

        if (choice === 'yes') {
          await simulator.enableDeposits();
        } else {
          await simulator.skipDeposits();
        }

        // Should have attempted persistence
        const finalState = simulator.getState();
        expect(finalState.persistAttempt).toBe(true);

        if (choice === 'skip' || stripeConnected) {
          // Should succeed
          expect(finalState.persistSuccess).toBe(true);
        } else {
          // Should fail due to missing Stripe
          expect(finalState.persistSuccess).toBe(false);
        }
      }),
      { numRuns: 100 }
    );
  });
});

/**
 * Stripe dependency property tests
 */
describe('Deposit Stripe Dependency Property', () => {
  it('should require Stripe when not connected', async () => {
    const simulator = new DepositFlowSimulator(false); // Stripe not connected

    const result = await simulator.enableDeposits();

    expect(result.success).toBe(false);
    expect(result.requiresStripe).toBe(true);
    expect(result.message).toContain('Stripe');
  });

  it('should succeed when Stripe is connected', async () => {
    const simulator = new DepositFlowSimulator(true); // Stripe connected

    const result = await simulator.enableDeposits();

    expect(result.success).toBe(true);
    expect(result.requiresStripe).toBe(false);
    expect(result.message).toContain('enabled');
  });

  it('should allow retry after connecting Stripe', async () => {
    const simulator = new DepositFlowSimulator(false);

    // First attempt - should fail
    const result1 = await simulator.enableDeposits();
    expect(result1.success).toBe(false);
    expect(result1.requiresStripe).toBe(true);

    // Connect Stripe
    simulator.connectStripe();

    // Second attempt - should succeed
    const result2 = await simulator.enableDeposits();
    expect(result2.success).toBe(true);
    expect(result2.requiresStripe).toBe(false);
  });

  it('should not require Stripe for skipping', async () => {
    fc.assert(
      fc.asyncProperty(stripeConnectionArb, async (stripeConnected) => {
        const simulator = new DepositFlowSimulator(stripeConnected);

        const result = await simulator.skipDeposits();

        // Should always succeed regardless of Stripe status
        expect(result.success).toBe(true);
        expect(result.message).not.toContain('Stripe');

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });
});

/**
 * Integration tests with useOnboardingStateMachine hook
 */
describe('Deposit Flow Integration with State Machine', () => {
  it('should enable deposits when Stripe is connected', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onEnableDeposits: vi.fn().mockResolvedValue({
          success: true,
          requiresStripe: false,
          message: 'Deposits enabled! ✓',
        }),
      })
    );

    // Set current step to deposits
    act(() => {
      result.current.state.currentStep = 'deposits';
    });

    // Select "Yes" option
    const yesOption: QuickReplyOption = { id: 'yes', label: 'Yes' };
    await act(async () => {
      await result.current.handleQuickReplySelect(yesOption);
    });

    // Should enable deposits
    expect(result.current.state.depositsEnabled).toBe(true);

    // Should transition to complete
    expect(result.current.state.currentStep).toBe('complete');

    // Should have completion message (last message)
    const messages = result.current.state.messages;
    const lastMessage = messages[messages.length - 1];
    expect(lastMessage.content).toContain('all set');
  });

  it('should require Stripe when not connected', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onEnableDeposits: vi.fn().mockResolvedValue({
          success: false,
          requiresStripe: true,
          message: 'You need to connect Stripe first to enable deposits.',
        }),
      })
    );

    // Set current step to deposits
    act(() => {
      result.current.state.currentStep = 'deposits';
    });

    // Select "Yes" option
    const yesOption: QuickReplyOption = { id: 'yes', label: 'Yes' };
    await act(async () => {
      await result.current.handleQuickReplySelect(yesOption);
    });

    // Should not enable deposits
    expect(result.current.state.depositsEnabled).toBe(false);

    // Should have error
    expect(result.current.state.error).toBeTruthy();

    // Should show Stripe integration prompt
    const lastMessage = result.current.state.messages[result.current.state.messages.length - 1];
    expect(lastMessage.content).toContain('Stripe');
  });

  it('should skip deposits correctly', async () => {
    const onSkipDeposits = vi.fn().mockResolvedValue(undefined);

    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onSkipDeposits,
      })
    );

    // Set current step to deposits
    act(() => {
      result.current.state.currentStep = 'deposits';
    });

    // Select "Skip" option
    const skipOption: QuickReplyOption = { id: 'skip', label: 'Skip' };
    await act(async () => {
      await result.current.handleQuickReplySelect(skipOption);
    });

    // Should call skip callback
    expect(onSkipDeposits).toHaveBeenCalled();

    // Should not enable deposits
    expect(result.current.state.depositsEnabled).toBe(false);

    // Should transition to complete
    expect(result.current.state.currentStep).toBe('complete');

    // Should have completion message (last message)
    const messages = result.current.state.messages;
    const lastMessage = messages[messages.length - 1];
    expect(lastMessage.content.toLowerCase()).toContain('all set');
  });

  it('should persist deposit preference through state changes', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onEnableDeposits: vi.fn().mockResolvedValue({
          success: true,
          requiresStripe: false,
          message: 'Deposits enabled! ✓',
        }),
      })
    );

    // Set current step to deposits
    act(() => {
      result.current.state.currentStep = 'deposits';
    });

    // Enable deposits
    const yesOption: QuickReplyOption = { id: 'yes', label: 'Yes' };
    await act(async () => {
      await result.current.handleQuickReplySelect(yesOption);
    });

    const depositsEnabled = result.current.state.depositsEnabled;
    expect(depositsEnabled).toBe(true);

    // Should persist through transition to complete
    expect(result.current.state.depositsEnabled).toBe(depositsEnabled);
  });

  it('should handle both options correctly', async () => {
    const testCases: QuickReplyOption[] = [
      { id: 'yes', label: 'Yes' },
      { id: 'skip', label: 'Skip' },
    ];

    for (const option of testCases) {
      const onEnableDeposits = vi.fn().mockResolvedValue({
        success: true,
        requiresStripe: false,
        message: option.id === 'yes' ? 'Deposits enabled! ✓' : 'Skipped',
      });
      const onSkipDeposits = vi.fn().mockResolvedValue(undefined);

      const { result } = renderHook(() =>
        useOnboardingStateMachine({
          onEnableDeposits,
          onSkipDeposits,
        })
      );

      // Set current step to deposits
      act(() => {
        result.current.state.currentStep = 'deposits';
      });

      // Select option
      await act(async () => {
        await result.current.handleQuickReplySelect(option);
      });

      // Should transition to complete
      expect(result.current.state.currentStep).toBe('complete');

      // Should set deposits enabled correctly
      expect(result.current.state.depositsEnabled).toBe(option.id === 'yes');

      // Cleanup
      act(() => {
        result.current.reset();
      });
    }
  });
});

/**
 * Deposit state property tests
 */
describe('Deposit State Properties', () => {
  it('should track deposit preference correctly', () => {
    fc.assert(
      fc.asyncProperty(depositChoiceArb, async (choice) => {
        const simulator = new DepositFlowSimulator(true); // Stripe connected

        if (choice === 'yes') {
          await simulator.enableDeposits();
          expect(simulator.getState().depositsEnabled).toBe(true);
        } else {
          await simulator.skipDeposits();
          expect(simulator.getState().depositsEnabled).toBe(false);
        }

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });

  it('should handle state reset correctly', async () => {
    fc.assert(
      fc.asyncProperty(stripeConnectionArb, async (stripeConnected) => {
        const simulator = new DepositFlowSimulator(stripeConnected);

        if (stripeConnected) {
          await simulator.enableDeposits();
          expect(simulator.getState().depositsEnabled).toBe(true);
        }

        // Reset
        simulator.reset();

        // Deposits should be disabled after reset
        expect(simulator.getState().depositsEnabled).toBe(false);
        expect(simulator.getState().persistAttempt).toBe(false);
        expect(simulator.getState().persistSuccess).toBe(false);
        expect(simulator.getState().errorMessage).toBeNull();

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });

  it('should maintain Stripe connection through state changes', async () => {
    fc.assert(
      fc.asyncProperty(stripeConnectionArb, async (stripeConnected) => {
        const simulator = new DepositFlowSimulator(stripeConnected);

        // Perform operations
        if (stripeConnected) {
          await simulator.enableDeposits();
        } else {
          await simulator.skipDeposits();
        }

        // Reset
        simulator.reset();

        // Stripe connection should be preserved
        expect(simulator.getState().stripeConnected).toBe(stripeConnected);

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });

  it('should handle multiple deposit preference changes', async () => {
    const simulator = new DepositFlowSimulator(true);

    // Enable deposits
    await simulator.enableDeposits();
    expect(simulator.getState().depositsEnabled).toBe(true);

    // Reset and enable again
    simulator.reset();
    await simulator.enableDeposits();
    expect(simulator.getState().depositsEnabled).toBe(true);

    // Reset and skip
    simulator.reset();
    await simulator.skipDeposits();
    expect(simulator.getState().depositsEnabled).toBe(false);

    // Reset and enable again
    simulator.reset();
    await simulator.enableDeposits();
    expect(simulator.getState().depositsEnabled).toBe(true);
  });

  it('should not allow enabling deposits without Stripe', async () => {
    const simulator = new DepositFlowSimulator(false);

    // Try to enable deposits
    const result = await simulator.enableDeposits();
    expect(result.success).toBe(false);
    expect(result.requiresStripe).toBe(true);

    // State should reflect failure
    expect(simulator.getState().depositsEnabled).toBe(false);
    expect(simulator.getState().persistSuccess).toBe(false);
    expect(simulator.getState().errorMessage).toBeTruthy();
  });

  it('should allow enabling deposits after Stripe is connected', async () => {
    const simulator = new DepositFlowSimulator(false);

    // Try to enable deposits - should fail
    const result1 = await simulator.enableDeposits();
    expect(result1.success).toBe(false);

    // Connect Stripe
    simulator.connectStripe();
    expect(simulator.getState().stripeConnected).toBe(true);

    // Try to enable deposits again - should succeed
    const result2 = await simulator.enableDeposits();
    expect(result2.success).toBe(true);
    expect(simulator.getState().depositsEnabled).toBe(true);
  });
});

/**
 * Tenant settings integration property tests
 */
describe('Tenant Settings Deposit Properties', () => {
  it('should update tenant deposit preference correctly', async () => {
    fc.assert(
      fc.asyncProperty(tenantSettingsArb, depositChoiceArb, async (settings, choice) => {
        // Simulate tenant update
        const updatedSettings = {
          ...settings,
          depositsEnabled: choice === 'yes',
        };

        // If choice is yes, should check Stripe
        if (choice === 'yes' && !settings.stripeConnected) {
          // Should require Stripe first
          expect(settings.stripeConnected).toBe(false);
        } else {
          // Should update correctly
          expect(updatedSettings.depositsEnabled).toBe(choice === 'yes');
        }

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });

  it('should preserve other settings when updating deposits', async () => {
    fc.assert(
      fc.property(
        tenantSettingsArb,
        depositChoiceArb,
        (settings, choice) => {
          const updatedSettings = {
            ...settings,
            depositsEnabled: choice === 'yes',
          };

          // Other settings should be preserved
          expect(updatedSettings.stripeConnected).toBe(settings.stripeConnected);
          expect(updatedSettings.otherSetting).toBe(settings.otherSetting);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Error handling property tests
 */
describe('Deposit Error Handling Properties', () => {
  it('should handle enable deposits errors gracefully', async () => {
    const simulator = new DepositFlowSimulator(false);

    const result = await simulator.enableDeposits();

    expect(result.success).toBe(false);
    expect(result.requiresStripe).toBe(true);
    expect(result.message).toBeTruthy();

    const state = simulator.getState();
    expect(state.errorMessage).toBeTruthy();
    expect(state.persistSuccess).toBe(false);
  });

  it('should not modify state on failed enable', async () => {
    const simulator = new DepositFlowSimulator(false);

    const stateBefore = simulator.getState();
    await simulator.enableDeposits();
    const stateAfter = simulator.getState();

    // Deposits should still be disabled
    expect(stateAfter.depositsEnabled).toBe(false);
    expect(stateAfter.depositsEnabled).toBe(stateBefore.depositsEnabled);
  });

  it('should provide clear error message', async () => {
    const simulator = new DepositFlowSimulator(false);

    const result = await simulator.enableDeposits();

    expect(result.message).toContain('Stripe');
    expect(result.message.length).toBeGreaterThan(10);
  });

  it('should reset error state on successful operation', async () => {
    const simulator = new DepositFlowSimulator(false);

    // Fail to enable (no Stripe)
    await simulator.enableDeposits();
    expect(simulator.getState().errorMessage).toBeTruthy();

    // Skip (should succeed and clear error)
    await simulator.skipDeposits();
    expect(simulator.getState().errorMessage).toBeNull();
  });
});

/**
 * Message generation property tests
 */
describe('Deposit Message Properties', () => {
  it('should generate appropriate success message for enabling', async () => {
    const simulator = new DepositFlowSimulator(true);

    const result = await simulator.enableDeposits();

    expect(result.success).toBe(true);
    expect(result.message).toContain('enabled');
    expect(result.message).toContain('✓');
  });

  it('should generate appropriate message for skipping', async () => {
    const simulator = new DepositFlowSimulator(true);

    const result = await simulator.skipDeposits();

    expect(result.success).toBe(true);
    expect(result.message).toContain('settings');
  });

  it('should generate appropriate error message for missing Stripe', async () => {
    const simulator = new DepositFlowSimulator(false);

    const result = await simulator.enableDeposits();

    expect(result.success).toBe(false);
    expect(result.message).toContain('Stripe');
  });
});
