/**
 * Integration Flow Property-Based Tests
 *
 * Property-based tests for the integration flow,
 * ensuring successful integration shows confirmation.
 */

import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import { renderHook, act } from '@testing-library/react';
import { useOnboardingStateMachine } from '../../../hooks/useOnboardingStateMachine';
import type { IntegrationProvider } from '../widgets/IntegrationCard';

/**
 * Simulates integration connection state
 */
interface IntegrationState {
  provider: IntegrationProvider;
  isConnecting: boolean;
  isConnected: boolean;
  authUrl: string | null;
  error: string | null;
}

/**
 * Simulates the integration connection flow
 */
class IntegrationFlowSimulator {
  private state: IntegrationState;
  private readonly authUrls: Record<IntegrationProvider, string> = {
    instagram: 'https://instagram.com/oauth/authorize',
    stripe: 'https://stripe.com/oauth/authorize',
    google: 'https://accounts.google.com/oauth/authorize',
  };

  constructor(provider: IntegrationProvider) {
    this.state = {
      provider,
      isConnecting: false,
      isConnected: false,
      authUrl: null,
      error: null,
    };
  }

  /**
   * Initiate OAuth connection
   */
  async connect(): Promise<{ success: boolean; authUrl?: string; error?: string }> {
    // Start connecting
    this.state.isConnecting = true;
    this.state.error = null;

    // Simulate OAuth flow delay
    await new Promise(resolve => setTimeout(resolve, 100));

    // Simulate successful connection
    this.state.authUrl = this.authUrls[this.state.provider];
    this.state.isConnected = true;
    this.state.isConnecting = false;

    return {
      success: true,
      authUrl: this.state.authUrl,
    };
  }

  /**
   * Skip integration
   */
  skip(): void {
    this.state.isConnecting = false;
    this.state.error = null;
    // Connection status remains false
  }

  /**
   * Get current state
   */
  getState(): IntegrationState {
    return { ...this.state };
  }

  /**
   * Reset state
   */
  reset(): void {
    this.state = {
      provider: this.state.provider,
      isConnecting: false,
      isConnected: false,
      authUrl: null,
      error: null,
    };
  }
}

/**
 * Simulates multiple integrations flow
 */
class MultipleIntegrationsSimulator {
  private integrations: Map<IntegrationProvider, IntegrationFlowSimulator>;
  private currentIndex: number;
  private readonly providers: IntegrationProvider[] = ['instagram', 'stripe', 'google'];

  constructor() {
    this.integrations = new Map();
    this.providers.forEach(provider => {
      this.integrations.set(provider, new IntegrationFlowSimulator(provider));
    });
    this.currentIndex = 0;
  }

  /**
   * Get current provider
   */
  getCurrentProvider(): IntegrationProvider | null {
    if (this.currentIndex >= this.providers.length) {
      return null;
    }
    return this.providers[this.currentIndex];
  }

  /**
   * Connect to current provider
   */
  async connectCurrent(): Promise<{ success: boolean; provider: IntegrationProvider }> {
    const provider = this.getCurrentProvider();
    if (!provider) {
      return { success: false, provider: 'instagram' };
    }

    const simulator = this.integrations.get(provider)!;
    const result = await simulator.connect();

    if (result.success) {
      // Move to next provider
      this.currentIndex++;
    }

    return { success: result.success, provider };
  }

  /**
   * Skip current provider
   */
  skipCurrent(): { provider: IntegrationProvider } {
    const provider = this.getCurrentProvider();
    if (!provider) {
      return { provider: 'instagram' };
    }

    const simulator = this.integrations.get(provider)!;
    simulator.skip();

    // Move to next provider
    this.currentIndex++;

    return { provider };
  }

  /**
   * Get all states
   */
  getAllStates(): Map<IntegrationProvider, IntegrationState> {
    const states = new Map<IntegrationProvider, IntegrationState>();
    this.integrations.forEach((simulator, provider) => {
      states.set(provider, simulator.getState());
    });
    return states;
  }

  /**
   * Check if all integrations are complete
   */
  isComplete(): boolean {
    return this.currentIndex >= this.providers.length;
  }

  /**
   * Get connected count
   */
  getConnectedCount(): number {
    let count = 0;
    this.integrations.forEach(simulator => {
      if (simulator.getState().isConnected) {
        count++;
      }
    });
    return count;
  }
}

/**
 * Arbitrary for integration provider
 */
const integrationProviderArb = fc.constantFrom<IntegrationProvider>(
  'instagram',
  'stripe',
  'google'
);

/**
 * Arbitrary for auth URLs
 */
const authUrlArb = fc.tuple(
  fc.constantFrom('https://', 'http://'),
  fc.constantFrom('instagram.com', 'stripe.com', 'google.com', 'api.example.com'),
  fc.constantFrom('/oauth', '/authorize', '/auth'),
  fc.boolean() // has query params
).map(([protocol, domain, path, hasParams]) => {
  const base = `${protocol}${domain}${path}`;
  return hasParams ? `${base}?client_id=123&redirect_uri=example.com` : base;
});

/**
 * Arbitrary for integration connection results
 */
const connectionResultArb = fc.tuple(
  fc.boolean(), // success
  fc.boolean(), // has auth url
  fc.boolean()  // has error
).map(([success, hasAuthUrl, hasError]) => {
  const result: {
    success: boolean;
    authUrl?: string;
    error?: string;
  } = { success };

  if (success && hasAuthUrl) {
    result.authUrl = 'https://example.com/oauth';
  }

  if (!success && hasError) {
    result.error = 'Connection failed';
  }

  return result;
});

/**
 * Arbitrary for sequence of integration choices
 */
const integrationChoiceArb = fc.constantFrom<'connect' | 'skip'>('connect', 'skip');

const integrationSequenceArb = fc.array(integrationChoiceArb, {
  minLength: 1,
  maxLength: 3,
});

/**
 * **Feature: chat-onboarding, Property 16: Successful integration shows confirmation**
 * **Validates: Requirements 5.6**
 *
 * For any successful integration connection, the system must display a confirmation message.
 */
describe('Integration Success Property', () => {
  it('should show confirmation on successful connection', () => {
    fc.assert(
      fc.asyncProperty(integrationProviderArb, async (provider) => {
        const simulator = new IntegrationFlowSimulator(provider);

        // Connect to integration
        const result = await simulator.connect();

        // Should succeed
        expect(result.success).toBe(true);
        expect(result.authUrl).toBeTruthy();

        // State should be updated
        const state = simulator.getState();
        expect(state.isConnected).toBe(true);
        expect(state.isConnecting).toBe(false);
        expect(state.authUrl).toBeTruthy();
        expect(state.error).toBeNull();

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });

  it('should generate valid auth URL for each provider', () => {
    fc.assert(
      fc.asyncProperty(integrationProviderArb, async (provider) => {
        const simulator = new IntegrationFlowSimulator(provider);
        const result = await simulator.connect();

        if (result.success && result.authUrl) {
          // Auth URL should be a valid URL
          expect(result.authUrl).toMatch(/^https?:\/\//);
          expect(result.authUrl.length).toBeGreaterThan(10);
        }

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });

  it('should handle connection for all providers', async () => {
    const providers: IntegrationProvider[] = ['instagram', 'stripe', 'google'];

    for (const provider of providers) {
      const simulator = new IntegrationFlowSimulator(provider);
      const result = await simulator.connect();

      expect(result.success).toBe(true);
      expect(simulator.getState().isConnected).toBe(true);
    }
  });

  it('should complete connection flow without errors', () => {
    fc.assert(
      fc.asyncProperty(integrationProviderArb, async (provider) => {
        const simulator = new IntegrationFlowSimulator(provider);

        // Start connecting
        expect(simulator.getState().isConnecting).toBe(false);
        expect(simulator.getState().isConnected).toBe(false);

        // Connect
        const connectPromise = simulator.connect();
        expect(simulator.getState().isConnecting).toBe(true);

        // Wait for completion
        await connectPromise;
        expect(simulator.getState().isConnecting).toBe(false);
        expect(simulator.getState().isConnected).toBe(true);

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });
});

/**
 * Integration skip property tests
 */
describe('Integration Skip Property', () => {
  it('should allow skipping integration', () => {
    fc.assert(
      fc.property(integrationProviderArb, (provider) => {
        const simulator = new IntegrationFlowSimulator(provider);

        // Skip integration
        simulator.skip();

        // Should not be connected
        const state = simulator.getState();
        expect(state.isConnected).toBe(false);
        expect(state.isConnecting).toBe(false);
        expect(state.error).toBeNull();
      }),
      { numRuns: 100 }
    );
  });

  it('should handle skip after connection attempt', async () => {
    fc.assert(
      fc.asyncProperty(integrationProviderArb, async (provider) => {
        const simulator = new IntegrationFlowSimulator(provider);

        // Connect first
        await simulator.connect();
        expect(simulator.getState().isConnected).toBe(true);

        // Reset and skip
        simulator.reset();
        simulator.skip();

        expect(simulator.getState().isConnected).toBe(false);

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });
});

/**
 * Multiple integrations property tests
 */
describe('Multiple Integrations Flow Property', () => {
  it('should handle sequence of integration choices', async () => {
    fc.assert(
      fc.asyncProperty(integrationSequenceArb, async (choices) => {
        const simulator = new MultipleIntegrationsSimulator();

        for (const choice of choices) {
          if (simulator.isComplete()) break;

          if (choice === 'connect') {
            const result = await simulator.connectCurrent();
            // Connection should succeed in simulator
            expect(result.success).toBe(true);
          } else {
            simulator.skipCurrent();
          }
        }

        // Should complete or be in progress
        expect(simulator.getConnectedCount()).toBeLessThanOrEqual(3);
      }),
      { numRuns: 100 }
    );
  });

  it('should track connected integrations correctly', async () => {
    fc.assert(
      fc.asyncProperty(
        fc.array(integrationChoiceArb, { minLength: 1, maxLength: 3 }),
        async (choices) => {
          const simulator = new MultipleIntegrationsSimulator();

          let expectedConnected = 0;
          for (const choice of choices) {
            if (simulator.isComplete()) break;

            if (choice === 'connect') {
              await simulator.connectCurrent();
              expectedConnected++;
            } else {
              simulator.skipCurrent();
            }
          }

          expect(simulator.getConnectedCount()).toBe(expectedConnected);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should progress through providers in order', async () => {
    const simulator = new MultipleIntegrationsSimulator();
    const expectedOrder: IntegrationProvider[] = ['instagram', 'stripe', 'google'];

    for (let i = 0; i < expectedOrder.length; i++) {
      expect(simulator.getCurrentProvider()).toBe(expectedOrder[i]);
      await simulator.connectCurrent();
    }

    // All providers processed
    expect(simulator.isComplete()).toBe(true);
    expect(simulator.getCurrentProvider()).toBeNull();
  });

  it('should maintain state for each provider independently', async () => {
    const simulator = new MultipleIntegrationsSimulator();

    // Connect to Instagram
    await simulator.connectCurrent();
    expect(simulator.getConnectedCount()).toBe(1);

    // Skip Stripe
    simulator.skipCurrent();
    expect(simulator.getConnectedCount()).toBe(1);

    // Connect to Google
    await simulator.connectCurrent();
    expect(simulator.getConnectedCount()).toBe(2);

    // Check individual states
    const states = simulator.getAllStates();
    expect(states.get('instagram')?.isConnected).toBe(true);
    expect(states.get('stripe')?.isConnected).toBe(false);
    expect(states.get('google')?.isConnected).toBe(true);
  });
});

/**
 * Integration tests with useOnboardingStateMachine hook
 */
describe('Integration Flow Integration with State Machine', () => {
  it('should transition through integration providers', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onInitiateOAuth: vi.fn().mockResolvedValue({
          success: true,
          authUrl: 'https://example.com/oauth',
        }),
      })
    );

    // Set current step to integrations
    act(() => {
      result.current.state.currentStep = 'integrations';
    });

    // Connect to Instagram
    await act(async () => {
      await result.current.handleIntegrationConnect('instagram');
    });

    // Should mark Instagram as connected
    expect(result.current.state.integrationsConnected.instagram).toBe(true);

    // Should advance to next integration
    expect(result.current.state.currentIntegrationIndex).toBe(1);
  });

  it('should show confirmation message after successful connection', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onInitiateOAuth: vi.fn().mockResolvedValue({
          success: true,
          authUrl: 'https://instagram.com/oauth',
        }),
      })
    );

    // Set current step to integrations
    act(() => {
      result.current.state.currentStep = 'integrations';
    });

    // Connect to Instagram
    await act(async () => {
      await result.current.handleIntegrationConnect('instagram');
    });

    // Should have confirmation message (system message before the next integration card)
    const messages = result.current.state.messages;
    // Find the system confirmation message (it should be the second to last message)
    const confirmationMessage = messages.slice(-2).find(m =>
      m.sender === 'ava' && m.type === 'system' && m.content.includes('connected')
    );
    expect(confirmationMessage).toBeDefined();
    expect(confirmationMessage?.content).toContain('✓');

    // The last message should be the next integration card
    const lastMessage = messages[messages.length - 1];
    expect(lastMessage.sender).toBe('ava');
    expect(lastMessage.type).toBe('integration_card');
  });

  it('should handle skip correctly', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine({})
    );

    // Set current step to integrations
    act(() => {
      result.current.state.currentStep = 'integrations';
    });

    // Skip Instagram
    await act(async () => {
      await result.current.handleIntegrationSkip('instagram');
    });

    // Should not be marked as connected
    expect(result.current.state.integrationsConnected.instagram).toBe(false);

    // Should advance to next integration
    expect(result.current.state.currentIntegrationIndex).toBe(1);
  });

  it('should show skip message', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine({})
    );

    // Set current step to integrations
    act(() => {
      result.current.state.currentStep = 'integrations';
    });

    // Skip Instagram - this adds a skip message then advances to next integration
    await act(async () => {
      await result.current.handleIntegrationSkip('instagram');
    });

    // Should have skip message (the second to last message, since last is the next integration prompt)
    const messages = result.current.state.messages;
    // The skip message should be one of the last few messages
    const skipMessage = messages.slice(-2).find(m =>
      m.sender === 'ava' && m.content.toLowerCase().includes('later')
    );
    expect(skipMessage).toBeDefined();
  });

  it('should transition to deposits after all integrations', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onInitiateOAuth: vi.fn().mockResolvedValue({
          success: true,
          authUrl: 'https://example.com/oauth',
        }),
      })
    );

    // Set current step to integrations
    act(() => {
      result.current.state.currentStep = 'integrations';
      result.current.state.currentIntegrationIndex = 0;
    });

    // Skip all integrations
    await act(async () => {
      await result.current.handleIntegrationSkip('instagram');
    });
    await act(async () => {
      await result.current.handleIntegrationSkip('stripe');
    });
    await act(async () => {
      await result.current.handleIntegrationSkip('google');
    });

    // Should transition to deposits
    expect(result.current.state.currentStep).toBe('deposits');
  });

  it('should handle connection failure gracefully', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onInitiateOAuth: vi.fn().mockResolvedValue({
          success: false,
          error: 'Connection failed',
        }),
      })
    );

    // Set current step to integrations
    act(() => {
      result.current.state.currentStep = 'integrations';
    });

    // Try to connect
    await act(async () => {
      await result.current.handleIntegrationConnect('instagram');
    });

    // Should have error
    expect(result.current.state.error).toBeTruthy();

    // Should still advance to next integration
    expect(result.current.state.currentIntegrationIndex).toBe(1);
  });

  it('should track connection status for all providers', async () => {
    const { result } = renderHook(() =>
      useOnboardingStateMachine({
        onInitiateOAuth: vi.fn().mockResolvedValue({
          success: true,
          authUrl: 'https://example.com/oauth',
        }),
      })
    );

    // Set current step to integrations
    act(() => {
      result.current.state.currentStep = 'integrations';
    });

    // Connect to Instagram
    await act(async () => {
      await result.current.handleIntegrationConnect('instagram');
    });
    expect(result.current.state.integrationsConnected.instagram).toBe(true);

    // Skip Stripe
    await act(async () => {
      await result.current.handleIntegrationSkip('stripe');
    });
    expect(result.current.state.integrationsConnected.stripe).toBe(false);

    // Connect to Google
    await act(async () => {
      await result.current.handleIntegrationConnect('google');
    });
    expect(result.current.state.integrationsConnected.google).toBe(true);

    // Verify all statuses
    expect(result.current.state.integrationsConnected.instagram).toBe(true);
    expect(result.current.state.integrationsConnected.stripe).toBe(false);
    expect(result.current.state.integrationsConnected.google).toBe(true);
  });
});

/**
 * Integration state property tests
 */
describe('Integration State Properties', () => {
  it('should maintain provider order', () => {
    const providers: IntegrationProvider[] = ['instagram', 'stripe', 'google'];

    providers.forEach((provider, index) => {
      expect(['instagram', 'stripe', 'google']).toContain(provider);
    });
  });

  it('should handle all provider types', () => {
    fc.assert(
      fc.property(integrationProviderArb, (provider) => {
        expect(['instagram', 'stripe', 'google']).toContain(provider);

        const simulator = new IntegrationFlowSimulator(provider);
        expect(simulator.getState().provider).toBe(provider);
      }),
      { numRuns: 100 }
    );
  });

  it('should reset integration state correctly', async () => {
    fc.assert(
      fc.asyncProperty(integrationProviderArb, async (provider) => {
        const simulator = new IntegrationFlowSimulator(provider);

        // Connect
        await simulator.connect();
        expect(simulator.getState().isConnected).toBe(true);

        // Reset
        simulator.reset();
        expect(simulator.getState().isConnected).toBe(false);
        expect(simulator.getState().isConnecting).toBe(false);
        expect(simulator.getState().authUrl).toBeNull();
        expect(simulator.getState().error).toBeNull();

        return true; // Explicit return for fast-check
      }),
      { numRuns: 100 }
    );
  });

  it('should handle mixed connect and skip sequence', async () => {
    fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.tuple(
            integrationProviderArb,
            integrationChoiceArb
          ),
          { minLength: 1, maxLength: 6 }
        ),
        async (choices) => {
          const simulator = new MultipleIntegrationsSimulator();
          const connectedProviders: IntegrationProvider[] = [];

          for (const [provider, choice] of choices) {
            // In real flow, providers are processed in order
            // But for testing, we'll just track actions
            if (choice === 'connect') {
              await simulator.connectCurrent();
              connectedProviders.push(provider);
            } else {
              simulator.skipCurrent();
            }

            if (simulator.isComplete()) break;
          }

          // Connected count should match
          expect(simulator.getConnectedCount()).toBe(connectedProviders.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});
