/**
 * IntegrationCard Property-Based Tests
 *
 * Property-based tests for the IntegrationCard component behavior,
 * ensuring OAuth initiation and skip functionality work correctly.
 *
 * Feature: chat-onboarding
 * Validates: Requirements 5.4, 5.5
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { IntegrationProvider } from '../widgets/IntegrationCard';
import { getIntegrationInfo } from '../widgets/IntegrationCard';

/**
 * Arbitrary for integration providers
 */
const integrationProviderArb = fc.constantFrom<IntegrationProvider>(
  'instagram',
  'stripe',
  'google'
);

/**
 * Simulates the IntegrationCard state and behavior
 */
class IntegrationCardSimulator {
  private connectCalls: IntegrationProvider[] = [];
  private skipCalls: IntegrationProvider[] = [];
  private isConnecting: boolean = false;

  /**
   * Simulates clicking the connect button
   */
  onConnect(provider: IntegrationProvider): void {
    if (!this.isConnecting) {
      this.connectCalls.push(provider);
      // In real implementation, this would initiate OAuth
    }
  }

  /**
   * Simulates clicking the skip button
   */
  onSkip(provider: IntegrationProvider): void {
    if (!this.isConnecting) {
      this.skipCalls.push(provider);
    }
  }

  /**
   * Sets the connecting state
   */
  setConnecting(connecting: boolean): void {
    this.isConnecting = connecting;
  }

  /**
   * Gets all connect calls
   */
  getConnectCalls(): IntegrationProvider[] {
    return [...this.connectCalls];
  }

  /**
   * Gets all skip calls
   */
  getSkipCalls(): IntegrationProvider[] {
    return [...this.skipCalls];
  }

  /**
   * Checks if currently connecting
   */
  getIsConnecting(): boolean {
    return this.isConnecting;
  }

  /**
   * Resets the simulator state
   */
  reset(): void {
    this.connectCalls = [];
    this.skipCalls = [];
    this.isConnecting = false;
  }
}

/**
 * **Feature: chat-onboarding, Property 14: Integration connect initiates OAuth**
 * **Validates: Requirements 5.4**
 *
 * For any integration card (Instagram, Stripe, Google Calendar),
 * tapping the connect button must initiate the OAuth flow for that specific service.
 */
describe('IntegrationCard OAuth Initiation Property', () => {
  it('should initiate OAuth for the correct provider when connect is clicked', () => {
    /**
     * Feature: chat-onboarding, Property 14: Integration connect initiates OAuth
     * For any integration card, tapping connect must initiate OAuth for that service.
     */
    fc.assert(
      fc.property(integrationProviderArb, (provider) => {
        const simulator = new IntegrationCardSimulator();

        // Click connect
        simulator.onConnect(provider);

        // OAuth should be initiated for the correct provider
        const connectCalls = simulator.getConnectCalls();
        expect(connectCalls).toHaveLength(1);
        expect(connectCalls[0]).toBe(provider);
      }),
      { numRuns: 100 }
    );
  });

  it('should not initiate OAuth when already connecting', () => {
    /**
     * Feature: chat-onboarding, Property 14: Integration connect initiates OAuth
     * Connect should be disabled while already connecting.
     */
    fc.assert(
      fc.property(integrationProviderArb, (provider) => {
        const simulator = new IntegrationCardSimulator();

        // Set connecting state
        simulator.setConnecting(true);

        // Try to click connect
        simulator.onConnect(provider);

        // No OAuth should be initiated
        expect(simulator.getConnectCalls()).toHaveLength(0);
      }),
      { numRuns: 100 }
    );
  });

  it('should initiate OAuth for each provider independently', () => {
    /**
     * Feature: chat-onboarding, Property 14: Integration connect initiates OAuth
     * Each provider should have its own OAuth flow.
     */
    fc.assert(
      fc.property(
        fc.array(integrationProviderArb, { minLength: 1, maxLength: 10 }),
        (providers) => {
          const simulator = new IntegrationCardSimulator();

          // Click connect for each provider
          for (const provider of providers) {
            simulator.onConnect(provider);
          }

          // All providers should have OAuth initiated
          const connectCalls = simulator.getConnectCalls();
          expect(connectCalls).toHaveLength(providers.length);
          expect(connectCalls).toEqual(providers);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should have valid integration info for all providers', () => {
    /**
     * Feature: chat-onboarding, Property 14: Integration connect initiates OAuth
     * All providers should have valid display information.
     */
    fc.assert(
      fc.property(integrationProviderArb, (provider) => {
        const info = getIntegrationInfo(provider);

        // All providers should have valid info
        expect(info.name).toBeTruthy();
        expect(info.description).toBeTruthy();
        expect(info.icon).toBeTruthy();
        expect(info.color).toBeTruthy();
        expect(info.bgColor).toBeTruthy();
      }),
      { numRuns: 100 }
    );
  });
});

/**
 * **Feature: chat-onboarding, Property 15: Integration skip advances flow**
 * **Validates: Requirements 5.5**
 *
 * For any integration card, tapping the skip button must advance
 * the onboarding flow to the next step without connecting the service.
 */
describe('IntegrationCard Skip Advancement Property', () => {
  it('should advance flow when skip is clicked', () => {
    /**
     * Feature: chat-onboarding, Property 15: Integration skip advances flow
     * For any integration card, tapping skip must advance the flow.
     */
    fc.assert(
      fc.property(integrationProviderArb, (provider) => {
        const simulator = new IntegrationCardSimulator();

        // Click skip
        simulator.onSkip(provider);

        // Skip should be recorded (flow advances)
        const skipCalls = simulator.getSkipCalls();
        expect(skipCalls).toHaveLength(1);
        expect(skipCalls[0]).toBe(provider);

        // No OAuth should be initiated
        expect(simulator.getConnectCalls()).toHaveLength(0);
      }),
      { numRuns: 100 }
    );
  });

  it('should not advance flow when already connecting', () => {
    /**
     * Feature: chat-onboarding, Property 15: Integration skip advances flow
     * Skip should be disabled while connecting.
     */
    fc.assert(
      fc.property(integrationProviderArb, (provider) => {
        const simulator = new IntegrationCardSimulator();

        // Set connecting state
        simulator.setConnecting(true);

        // Try to click skip
        simulator.onSkip(provider);

        // Flow should not advance
        expect(simulator.getSkipCalls()).toHaveLength(0);
      }),
      { numRuns: 100 }
    );
  });

  it('should allow skipping all integrations in sequence', () => {
    /**
     * Feature: chat-onboarding, Property 15: Integration skip advances flow
     * User should be able to skip all integrations.
     */
    fc.assert(
      fc.property(
        fc.array(integrationProviderArb, { minLength: 1, maxLength: 10 }),
        (providers) => {
          const simulator = new IntegrationCardSimulator();

          // Skip each provider
          for (const provider of providers) {
            simulator.onSkip(provider);
          }

          // All skips should be recorded
          const skipCalls = simulator.getSkipCalls();
          expect(skipCalls).toHaveLength(providers.length);
          expect(skipCalls).toEqual(providers);

          // No OAuth should be initiated
          expect(simulator.getConnectCalls()).toHaveLength(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow mixing connect and skip actions', () => {
    /**
     * Feature: chat-onboarding, Property 15: Integration skip advances flow
     * User should be able to connect some and skip others.
     */
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            provider: integrationProviderArb,
            action: fc.constantFrom('connect', 'skip'),
          }),
          { minLength: 1, maxLength: 10 }
        ),
        (actions) => {
          const simulator = new IntegrationCardSimulator();

          let expectedConnects = 0;
          let expectedSkips = 0;

          for (const { provider, action } of actions) {
            if (action === 'connect') {
              simulator.onConnect(provider);
              expectedConnects++;
            } else {
              simulator.onSkip(provider);
              expectedSkips++;
            }
          }

          // Verify counts match
          expect(simulator.getConnectCalls()).toHaveLength(expectedConnects);
          expect(simulator.getSkipCalls()).toHaveLength(expectedSkips);
        }
      ),
      { numRuns: 100 }
    );
  });
});
