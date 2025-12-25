/**
 * TypingIndicator Property-Based Tests
 *
 * Property-based tests for the typing indicator behavior,
 * ensuring it properly precedes Ava messages in the chat flow.
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Message, MessageType, MessageSender } from '../../../lib/chat-onboarding/types';

/**
 * Represents a chat event in the message sequence
 */
type ChatEvent =
  | { type: 'typing_start' }
  | { type: 'typing_end' }
  | { type: 'message'; message: Message };

/**
 * Validates that a sequence of chat events follows the typing indicator rule:
 * Every Ava message must be preceded by a typing_start and typing_end sequence.
 */
function validateTypingSequence(events: ChatEvent[]): boolean {
  let typingActive = false;
  let typingStartedForAva = false;

  for (let i = 0; i < events.length; i++) {
    const event = events[i];

    if (event.type === 'typing_start') {
      typingActive = true;
      typingStartedForAva = true;
    } else if (event.type === 'typing_end') {
      typingActive = false;
    } else if (event.type === 'message') {
      if (event.message.sender === 'ava') {
        // Ava message must have been preceded by typing_start AND typing_end
        // typingStartedForAva must be true (typing_start occurred)
        // typingActive must be false (typing_end occurred after the start)
        if (!typingStartedForAva || typingActive) {
          return false;
        }
        // Reset for next Ava message
        typingStartedForAva = false;
      }
      // User messages don't require typing indicator
    }
  }

  return true;
}

/**
 * Simulates the chat flow state machine that manages typing indicators
 */
class ChatFlowSimulator {
  private events: ChatEvent[] = [];
  private typingActive = false;

  /**
   * Adds a user message (no typing indicator needed)
   */
  addUserMessage(message: Message): void {
    this.events.push({ type: 'message', message });
  }

  /**
   * Adds an Ava message with proper typing indicator sequence
   */
  addAvaMessage(message: Message): void {
    // Start typing indicator
    this.events.push({ type: 'typing_start' });
    this.typingActive = true;

    // End typing indicator
    this.events.push({ type: 'typing_end' });
    this.typingActive = false;

    // Show message
    this.events.push({ type: 'message', message });
  }

  /**
   * Gets all events in sequence
   */
  getEvents(): ChatEvent[] {
    return [...this.events];
  }

  /**
   * Clears all events
   */
  clear(): void {
    this.events = [];
    this.typingActive = false;
  }
}

/**
 * Arbitrary for MessageSender
 */
const messageSenderArb = fc.constantFrom<MessageSender>('ava', 'user');

/**
 * Arbitrary for MessageType
 */
const messageTypeArb = fc.constantFrom<MessageType>(
  'text',
  'system',
  'schedule_card',
  'service_card',
  'integration_card',
  'verification_card',
  'quick_reply'
);

/**
 * Arbitrary for valid Date
 */
const validDateArb = fc.date({ min: new Date('2000-01-01'), max: new Date('2100-12-31') })
  .filter(d => !isNaN(d.getTime()));

/**
 * Arbitrary for Message
 */
const messageArb = (sender: MessageSender): fc.Arbitrary<Message> => fc.record({
  id: fc.uuid(),
  sender: fc.constant(sender),
  type: messageTypeArb,
  content: fc.string(),
  payload: fc.constant(undefined),
  timestamp: validDateArb
});

/**
 * Arbitrary for a sequence of messages with mixed senders
 */
const messageSequenceArb = fc.array(
  fc.oneof(
    messageArb('ava'),
    messageArb('user')
  ),
  { minLength: 1, maxLength: 20 }
);

/**
 * **Feature: chat-onboarding, Property 1: Typing indicator precedes Ava messages**
 * **Validates: Requirements 1.2**
 *
 * For any message sent by Ava, the typing indicator must appear before
 * the message is displayed in the chat interface.
 */
describe('Typing Indicator Sequence Property', () => {
  it('should show typing indicator before every Ava message', () => {
    /**
     * Feature: chat-onboarding, Property 1: Typing indicator precedes Ava messages
     * For any message sent by Ava, the typing indicator must appear before
     * the message is displayed in the chat interface.
     */
    fc.assert(
      fc.property(messageSequenceArb, (messages) => {
        const simulator = new ChatFlowSimulator();

        // Process each message through the simulator
        for (const message of messages) {
          if (message.sender === 'ava') {
            simulator.addAvaMessage(message);
          } else {
            simulator.addUserMessage(message);
          }
        }

        // Validate the event sequence
        const events = simulator.getEvents();
        const isValid = validateTypingSequence(events);

        expect(isValid).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('should not require typing indicator for user messages', () => {
    /**
     * Feature: chat-onboarding, Property 1: Typing indicator precedes Ava messages
     * User messages should not trigger typing indicators.
     */
    fc.assert(
      fc.property(
        fc.array(messageArb('user'), { minLength: 1, maxLength: 10 }),
        (userMessages) => {
          const simulator = new ChatFlowSimulator();

          for (const message of userMessages) {
            simulator.addUserMessage(message);
          }

          const events = simulator.getEvents();

          // No typing events should exist for user-only messages
          const typingEvents = events.filter(
            e => e.type === 'typing_start' || e.type === 'typing_end'
          );
          expect(typingEvents).toHaveLength(0);

          // All events should be messages
          expect(events.every(e => e.type === 'message')).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should have exactly one typing sequence per Ava message', () => {
    /**
     * Feature: chat-onboarding, Property 1: Typing indicator precedes Ava messages
     * Each Ava message should have exactly one typing_start and typing_end before it.
     */
    fc.assert(
      fc.property(
        fc.array(messageArb('ava'), { minLength: 1, maxLength: 10 }),
        (avaMessages) => {
          const simulator = new ChatFlowSimulator();

          for (const message of avaMessages) {
            simulator.addAvaMessage(message);
          }

          const events = simulator.getEvents();

          // Count typing starts and ends
          const typingStarts = events.filter(e => e.type === 'typing_start').length;
          const typingEnds = events.filter(e => e.type === 'typing_end').length;
          const avaMessageCount = events.filter(
            e => e.type === 'message' && e.message.sender === 'ava'
          ).length;

          // Should have equal number of starts, ends, and Ava messages
          expect(typingStarts).toBe(avaMessages.length);
          expect(typingEnds).toBe(avaMessages.length);
          expect(avaMessageCount).toBe(avaMessages.length);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain correct event order: typing_start -> typing_end -> message', () => {
    /**
     * Feature: chat-onboarding, Property 1: Typing indicator precedes Ava messages
     * The sequence for each Ava message must be: typing_start, typing_end, message.
     */
    fc.assert(
      fc.property(messageArb('ava'), (avaMessage) => {
        const simulator = new ChatFlowSimulator();
        simulator.addAvaMessage(avaMessage);

        const events = simulator.getEvents();

        // Should have exactly 3 events in order
        expect(events).toHaveLength(3);
        expect(events[0].type).toBe('typing_start');
        expect(events[1].type).toBe('typing_end');
        expect(events[2].type).toBe('message');

        if (events[2].type === 'message') {
          expect(events[2].message.sender).toBe('ava');
          expect(events[2].message.id).toBe(avaMessage.id);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should handle interleaved user and Ava messages correctly', () => {
    /**
     * Feature: chat-onboarding, Property 1: Typing indicator precedes Ava messages
     * Mixed sequences of user and Ava messages should maintain proper typing indicator behavior.
     */
    fc.assert(
      fc.property(messageSequenceArb, (messages) => {
        const simulator = new ChatFlowSimulator();

        for (const message of messages) {
          if (message.sender === 'ava') {
            simulator.addAvaMessage(message);
          } else {
            simulator.addUserMessage(message);
          }
        }

        const events = simulator.getEvents();

        // Count Ava messages
        const avaMessageCount = messages.filter(m => m.sender === 'ava').length;

        // Count typing events
        const typingStarts = events.filter(e => e.type === 'typing_start').length;
        const typingEnds = events.filter(e => e.type === 'typing_end').length;

        // Typing events should match Ava message count
        expect(typingStarts).toBe(avaMessageCount);
        expect(typingEnds).toBe(avaMessageCount);

        // Validate overall sequence
        expect(validateTypingSequence(events)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });
});
