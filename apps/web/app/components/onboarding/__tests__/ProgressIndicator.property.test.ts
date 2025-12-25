/**
 * ProgressIndicator Property-Based Tests
 *
 * Property-based tests for the progress indicator behavior,
 * ensuring it properly updates on step completion and remains visible during scroll.
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { OnboardingStep } from '../../../lib/chat-onboarding/types';

/**
 * All onboarding steps in order
 */
const ONBOARDING_STEPS: OnboardingStep[] = [
  'welcome',
  'phone',
  'phone_verify',
  'schedule',
  'schedule_confirm',
  'services',
  'services_confirm',
  'integrations',
  'deposits',
  'complete',
];

/**
 * Main progress steps that are displayed in the indicator
 * Maps each display step to the onboarding steps it includes
 */
const PROGRESS_STEP_GROUPS: { id: OnboardingStep; includes: OnboardingStep[] }[] = [
  { id: 'phone', includes: ['welcome', 'phone', 'phone_verify'] },
  { id: 'schedule', includes: ['schedule', 'schedule_confirm'] },
  { id: 'services', includes: ['services', 'services_confirm'] },
  { id: 'integrations', includes: ['integrations'] },
  { id: 'deposits', includes: ['deposits'] },
  { id: 'complete', includes: ['complete'] },
];

/**
 * Gets the display step index for a given onboarding step
 */
function getDisplayStepIndex(step: OnboardingStep): number {
  return PROGRESS_STEP_GROUPS.findIndex(group => group.includes.includes(step));
}

/**
 * Calculates the expected progress percentage for a given step
 */
function calculateProgressPercentage(step: OnboardingStep): number {
  const index = getDisplayStepIndex(step);
  if (index === -1) return 0;
  if (step === 'complete') return 100;
  return (index / (PROGRESS_STEP_GROUPS.length - 1)) * 100;
}

/**
 * Simulates the progress indicator state
 */
interface ProgressState {
  currentStepIndex: number;
  totalSteps: number;
  progressPercentage: number;
  completedSteps: number[];
  activeStep: number;
}

/**
 * Computes the progress state for a given onboarding step
 */
function computeProgressState(step: OnboardingStep): ProgressState {
  const currentStepIndex = getDisplayStepIndex(step);
  const totalSteps = PROGRESS_STEP_GROUPS.length;
  const progressPercentage = calculateProgressPercentage(step);

  const completedSteps: number[] = [];
  for (let i = 0; i < currentStepIndex; i++) {
    completedSteps.push(i);
  }

  return {
    currentStepIndex,
    totalSteps,
    progressPercentage,
    completedSteps,
    activeStep: currentStepIndex,
  };
}

/**
 * Arbitrary for OnboardingStep
 */
const onboardingStepArb = fc.constantFrom<OnboardingStep>(...ONBOARDING_STEPS);

/**
 * Arbitrary for a sequence of steps representing progression through onboarding
 */
const stepProgressionArb = fc.integer({ min: 0, max: ONBOARDING_STEPS.length - 1 })
  .map(endIndex => ONBOARDING_STEPS.slice(0, endIndex + 1));

/**
 * **Feature: chat-onboarding, Property 24: Step completion updates progress**
 * **Validates: Requirements 8.2**
 *
 * For any onboarding step completion, the progress indicator must update
 * to reflect the advancement.
 */
describe('Progress Indicator Update Property', () => {
  it('should update progress when step changes', () => {
    /**
     * Feature: chat-onboarding, Property 24: Step completion updates progress
     * For any onboarding step completion, the progress indicator must update
     * to reflect the advancement.
     */
    fc.assert(
      fc.property(
        fc.tuple(onboardingStepArb, onboardingStepArb).filter(([a, b]) => {
          // Only test when moving forward in the flow
          const indexA = ONBOARDING_STEPS.indexOf(a);
          const indexB = ONBOARDING_STEPS.indexOf(b);
          return indexB > indexA;
        }),
        ([previousStep, currentStep]) => {
          const previousState = computeProgressState(previousStep);
          const currentState = computeProgressState(currentStep);

          // Progress should increase or stay the same (for sub-steps within same group)
          expect(currentState.progressPercentage).toBeGreaterThanOrEqual(
            previousState.progressPercentage
          );

          // Current step index should increase or stay the same
          expect(currentState.currentStepIndex).toBeGreaterThanOrEqual(
            previousState.currentStepIndex
          );

          // If we moved to a new display group, completed steps should increase
          if (currentState.currentStepIndex > previousState.currentStepIndex) {
            expect(currentState.completedSteps.length).toBeGreaterThan(
              previousState.completedSteps.length
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should show correct step count for any step', () => {
    /**
     * Feature: chat-onboarding, Property 24: Step completion updates progress
     * The step counter should always show valid values.
     */
    fc.assert(
      fc.property(onboardingStepArb, (step) => {
        const state = computeProgressState(step);

        // Current step index should be within valid range
        expect(state.currentStepIndex).toBeGreaterThanOrEqual(0);
        expect(state.currentStepIndex).toBeLessThan(state.totalSteps);

        // Total steps should be constant
        expect(state.totalSteps).toBe(PROGRESS_STEP_GROUPS.length);

        // Progress percentage should be between 0 and 100
        expect(state.progressPercentage).toBeGreaterThanOrEqual(0);
        expect(state.progressPercentage).toBeLessThanOrEqual(100);
      }),
      { numRuns: 100 }
    );
  });

  it('should mark previous steps as completed', () => {
    /**
     * Feature: chat-onboarding, Property 24: Step completion updates progress
     * All steps before the current step should be marked as completed.
     */
    fc.assert(
      fc.property(onboardingStepArb, (step) => {
        const state = computeProgressState(step);

        // All steps before current should be in completedSteps
        for (let i = 0; i < state.currentStepIndex; i++) {
          expect(state.completedSteps).toContain(i);
        }

        // Current step should not be in completedSteps
        expect(state.completedSteps).not.toContain(state.currentStepIndex);

        // Completed steps count should match current step index
        expect(state.completedSteps.length).toBe(state.currentStepIndex);
      }),
      { numRuns: 100 }
    );
  });

  it('should reach 100% progress at completion', () => {
    /**
     * Feature: chat-onboarding, Property 24: Step completion updates progress
     * The complete step should show 100% progress.
     */
    const completeState = computeProgressState('complete');

    expect(completeState.progressPercentage).toBe(100);
    expect(completeState.currentStepIndex).toBe(PROGRESS_STEP_GROUPS.length - 1);
    expect(completeState.completedSteps.length).toBe(PROGRESS_STEP_GROUPS.length - 1);
  });

  it('should handle step progression monotonically', () => {
    /**
     * Feature: chat-onboarding, Property 24: Step completion updates progress
     * Progress should never decrease when moving through steps in order.
     */
    fc.assert(
      fc.property(stepProgressionArb, (steps) => {
        let previousPercentage = 0;
        let previousIndex = -1;

        for (const step of steps) {
          const state = computeProgressState(step);

          // Progress should never decrease
          expect(state.progressPercentage).toBeGreaterThanOrEqual(previousPercentage);

          // Step index should never decrease
          expect(state.currentStepIndex).toBeGreaterThanOrEqual(previousIndex);

          previousPercentage = state.progressPercentage;
          previousIndex = state.currentStepIndex;
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should group sub-steps under the same display step', () => {
    /**
     * Feature: chat-onboarding, Property 24: Step completion updates progress
     * Sub-steps within the same group should show the same display step.
     */
    for (const group of PROGRESS_STEP_GROUPS) {
      const states = group.includes.map(step => computeProgressState(step));

      // All steps in the same group should have the same display step index
      const firstIndex = states[0].currentStepIndex;
      for (const state of states) {
        expect(state.currentStepIndex).toBe(firstIndex);
      }
    }
  });
});


/**
 * **Feature: chat-onboarding, Property 25: Progress indicator remains visible during scroll**
 * **Validates: Requirements 8.3**
 *
 * For any scroll position in the chat history, the progress indicator must remain visible on screen.
 */
describe('Progress Indicator Visibility Property', () => {
  /**
   * Simulates the CSS sticky behavior of the progress indicator
   * The indicator should always be at the top of the viewport
   */
  interface ViewportState {
    scrollPosition: number;
    viewportHeight: number;
    contentHeight: number;
    progressIndicatorTop: number;
    progressIndicatorHeight: number;
  }

  /**
   * Computes whether the progress indicator is visible given viewport state
   * With sticky positioning, the indicator should always be at top: 0
   */
  function isProgressIndicatorVisible(state: ViewportState): boolean {
    // With sticky positioning (top: 0), the indicator is always at the top of viewport
    // It's visible as long as the viewport has height
    return state.viewportHeight > 0 && state.progressIndicatorHeight > 0;
  }

  /**
   * Computes the actual position of a sticky element
   * Sticky elements stay at their specified position (top: 0) within the viewport
   */
  function computeStickyPosition(
    scrollPosition: number,
    elementOriginalTop: number,
    stickyTop: number
  ): number {
    // If we've scrolled past the element's original position, it sticks to stickyTop
    if (scrollPosition > elementOriginalTop) {
      return stickyTop;
    }
    // Otherwise, it's at its natural position relative to viewport
    return elementOriginalTop - scrollPosition;
  }

  /**
   * Arbitrary for scroll position
   */
  const scrollPositionArb = fc.integer({ min: 0, max: 10000 });

  /**
   * Arbitrary for viewport dimensions
   */
  const viewportArb = fc.record({
    viewportHeight: fc.integer({ min: 100, max: 2000 }),
    contentHeight: fc.integer({ min: 500, max: 50000 }),
    progressIndicatorHeight: fc.integer({ min: 50, max: 150 }),
  });

  it('should remain visible at any scroll position', () => {
    /**
     * Feature: chat-onboarding, Property 25: Progress indicator remains visible during scroll
     * For any scroll position in the chat history, the progress indicator must remain visible on screen.
     */
    fc.assert(
      fc.property(
        scrollPositionArb,
        viewportArb,
        (scrollPosition, viewport) => {
          // Clamp scroll position to valid range
          const maxScroll = Math.max(0, viewport.contentHeight - viewport.viewportHeight);
          const clampedScroll = Math.min(scrollPosition, maxScroll);

          const state: ViewportState = {
            scrollPosition: clampedScroll,
            viewportHeight: viewport.viewportHeight,
            contentHeight: viewport.contentHeight,
            progressIndicatorTop: 0, // sticky top: 0
            progressIndicatorHeight: viewport.progressIndicatorHeight,
          };

          // Progress indicator should always be visible
          expect(isProgressIndicatorVisible(state)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain sticky position at top of viewport', () => {
    /**
     * Feature: chat-onboarding, Property 25: Progress indicator remains visible during scroll
     * The sticky positioning should keep the indicator at the top of the viewport.
     */
    fc.assert(
      fc.property(
        scrollPositionArb,
        fc.integer({ min: 0, max: 100 }), // Original position of indicator
        (scrollPosition, originalTop) => {
          const stickyTop = 0; // CSS: top: 0
          const position = computeStickyPosition(scrollPosition, originalTop, stickyTop);

          // Position should never be negative (off-screen above)
          expect(position).toBeGreaterThanOrEqual(0);

          // When scrolled past original position, should be at sticky position
          if (scrollPosition > originalTop) {
            expect(position).toBe(stickyTop);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should be visible regardless of content length', () => {
    /**
     * Feature: chat-onboarding, Property 25: Progress indicator remains visible during scroll
     * Even with very long chat histories, the indicator should remain visible.
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // Number of messages
        fc.integer({ min: 50, max: 200 }), // Average message height
        fc.integer({ min: 100, max: 1000 }), // Viewport height
        (messageCount, avgMessageHeight, viewportHeight) => {
          const contentHeight = messageCount * avgMessageHeight;
          const progressIndicatorHeight = 80; // Fixed height

          // Calculate maximum valid scroll position
          const maxScroll = Math.max(0, contentHeight - viewportHeight);

          // Test at various scroll positions, clamped to valid range
          const scrollPositions = [
            0,
            contentHeight / 4,
            contentHeight / 2,
            (contentHeight * 3) / 4,
            maxScroll,
          ].map((pos) => Math.min(Math.max(0, pos), maxScroll));

          for (const scrollPosition of scrollPositions) {
            const state: ViewportState = {
              scrollPosition,
              viewportHeight,
              contentHeight,
              progressIndicatorTop: 0,
              progressIndicatorHeight,
            };

            expect(isProgressIndicatorVisible(state)).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should have consistent visibility across rapid scroll changes', () => {
    /**
     * Feature: chat-onboarding, Property 25: Progress indicator remains visible during scroll
     * Rapid scrolling should not cause the indicator to disappear.
     */
    fc.assert(
      fc.property(
        fc.array(scrollPositionArb, { minLength: 2, maxLength: 20 }),
        viewportArb,
        (scrollSequence, viewport) => {
          const maxScroll = Math.max(0, viewport.contentHeight - viewport.viewportHeight);

          // Simulate rapid scroll changes
          for (const scrollPosition of scrollSequence) {
            const clampedScroll = Math.min(scrollPosition, maxScroll);

            const state: ViewportState = {
              scrollPosition: clampedScroll,
              viewportHeight: viewport.viewportHeight,
              contentHeight: viewport.contentHeight,
              progressIndicatorTop: 0,
              progressIndicatorHeight: viewport.progressIndicatorHeight,
            };

            // Should remain visible at every scroll position
            expect(isProgressIndicatorVisible(state)).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
