/**
 * MessageSerializer Property-Based Tests
 *
 * Property-based tests for message serialization and deserialization,
 * ensuring round-trip consistency for all message types.
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { MessageSerializer } from '../MessageSerializer';
import type { Message, MessageType, MessageSender } from '../types';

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
 * Arbitrary for payload (various JSON-compatible structures)
 */
const payloadArb = fc.oneof(
  fc.constant(undefined),
  fc.string(),
  fc.integer(),
  fc.boolean(),
  fc.array(fc.string()),
  fc.record({
    type: fc.string(),
    data: fc.oneof(fc.string(), fc.integer(), fc.boolean())
  }),
  fc.record({
    schedule: fc.array(fc.record({
      dayOfWeek: fc.string(),
      isOpen: fc.boolean(),
      openTime: fc.string(),
      closeTime: fc.string()
    }))
  }),
  fc.record({
    services: fc.array(fc.record({
      name: fc.string(),
      price: fc.float({ min: 0, max: 10000 }),
      durationMinutes: fc.integer({ min: 1, max: 480 })
    }))
  })
);

/**
 * Arbitrary for valid Date (no NaN dates)
 * Filter out any invalid dates that might be generated during shrinking
 */
const validDateArb = fc.date({ min: new Date('2000-01-01'), max: new Date('2100-12-31') })
  .filter(d => !isNaN(d.getTime()));

/**
 * Arbitrary for Message
 */
const messageArb: fc.Arbitrary<Message> = fc.record({
  id: fc.uuid(),
  sender: messageSenderArb,
  type: messageTypeArb,
  content: fc.string(),
  payload: payloadArb,
  timestamp: validDateArb
});

/**
 * **Feature: chat-onboarding, Property 27: Message serialization round-trip**
 * **Validates: Requirements 10.3**
 *
 * For any message object, serializing then deserializing must produce an equivalent
 * message object with the same content, sender, timestamp, and metadata.
 */
describe('Message Serialization Round-Trip Property', () => {
  it('should round-trip any message correctly', () => {
    /**
     * Feature: chat-onboarding, Property 27: Message serialization round-trip
     * For any message object, serializing then deserializing must produce an equivalent
     * message object with the same content, sender, timestamp, and metadata.
     */
    fc.assert(
      fc.property(messageArb, (message) => {
        // Act: Serialize then deserialize
        const serialized = MessageSerializer.serialize(message);
        const deserialized = MessageSerializer.deserialize(serialized);

        // Assert: All fields should match
        expect(deserialized.id).toBe(message.id);
        expect(deserialized.sender).toBe(message.sender);
        expect(deserialized.type).toBe(message.type);
        expect(deserialized.content).toBe(message.content);
        expect(deserialized.timestamp.getTime()).toBe(message.timestamp.getTime());

        // Payload comparison (handle undefined vs missing)
        if (message.payload === undefined) {
          expect(deserialized.payload).toBeUndefined();
        } else {
          expect(deserialized.payload).toEqual(message.payload);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should handle messages with undefined payload', () => {
    /**
     * Feature: chat-onboarding, Property 27: Message serialization round-trip
     * Messages without payload should serialize to null and deserialize to undefined.
     */
    fc.assert(
      fc.property(
        fc.uuid(),
        messageSenderArb,
        messageTypeArb,
        fc.string(),
        validDateArb,
        (id, sender, type, content, timestamp) => {
          const message: Message = {
            id,
            sender,
            type,
            content,
            payload: undefined,
            timestamp
          };

          // Act
          const serialized = MessageSerializer.serialize(message);
          const deserialized = MessageSerializer.deserialize(serialized);

          // Assert
          expect(serialized.payload).toBeNull();
          expect(deserialized.payload).toBeUndefined();
          expect(deserialized.id).toBe(id);
          expect(deserialized.sender).toBe(sender);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle messages with complex nested payloads', () => {
    /**
     * Feature: chat-onboarding, Property 27: Message serialization round-trip
     * Complex nested payloads should be preserved through serialization.
     */
    const complexPayloadArb = fc.record({
      cardType: fc.constantFrom('schedule', 'service', 'integration'),
      data: fc.record({
        items: fc.array(fc.record({
          id: fc.uuid(),
          name: fc.string(),
          metadata: fc.record({
            created: validDateArb.map(d => d.toISOString()),
            tags: fc.array(fc.string())
          })
        }))
      }),
      options: fc.record({
        editable: fc.boolean(),
        confirmable: fc.boolean()
      })
    });

    fc.assert(
      fc.property(
        fc.uuid(),
        messageSenderArb,
        messageTypeArb,
        fc.string(),
        complexPayloadArb,
        validDateArb,
        (id, sender, type, content, payload, timestamp) => {
          const message: Message = {
            id,
            sender,
            type,
            content,
            payload,
            timestamp
          };

          // Act
          const serialized = MessageSerializer.serialize(message);
          const deserialized = MessageSerializer.deserialize(serialized);

          // Assert: Deep equality for complex payload
          expect(deserialized.payload).toEqual(payload);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve timestamp precision', () => {
    /**
     * Feature: chat-onboarding, Property 27: Message serialization round-trip
     * Timestamp should be preserved with millisecond precision.
     */
    fc.assert(
      fc.property(messageArb, (message) => {
        // Act
        const serialized = MessageSerializer.serialize(message);
        const deserialized = MessageSerializer.deserialize(serialized);

        // Assert: Timestamps should match exactly (millisecond precision)
        expect(deserialized.timestamp.getTime()).toBe(message.timestamp.getTime());
        expect(deserialized.timestamp.toISOString()).toBe(message.timestamp.toISOString());
      }),
      { numRuns: 100 }
    );
  });

  it('should handle array serialization and deserialization', () => {
    /**
     * Feature: chat-onboarding, Property 27: Message serialization round-trip
     * Arrays of messages should serialize and deserialize correctly.
     */
    fc.assert(
      fc.property(fc.array(messageArb, { minLength: 0, maxLength: 50 }), (messages) => {
        // Act
        const serialized = MessageSerializer.serializeArray(messages);
        const deserialized = MessageSerializer.deserializeArray(serialized);

        // Assert
        expect(deserialized).toHaveLength(messages.length);
        deserialized.forEach((msg, i) => {
          expect(msg.id).toBe(messages[i].id);
          expect(msg.sender).toBe(messages[i].sender);
          expect(msg.type).toBe(messages[i].type);
          expect(msg.content).toBe(messages[i].content);
          expect(msg.timestamp.getTime()).toBe(messages[i].timestamp.getTime());
          
          if (messages[i].payload === undefined) {
            expect(msg.payload).toBeUndefined();
          } else {
            expect(msg.payload).toEqual(messages[i].payload);
          }
        });
      }),
      { numRuns: 100 }
    );
  });

  it('should handle empty message arrays', () => {
    /**
     * Feature: chat-onboarding, Property 27: Message serialization round-trip
     * Empty arrays should serialize and deserialize correctly.
     */
    const messages: Message[] = [];
    
    const serialized = MessageSerializer.serializeArray(messages);
    const deserialized = MessageSerializer.deserializeArray(serialized);
    
    expect(serialized).toHaveLength(0);
    expect(deserialized).toHaveLength(0);
  });

  it('should handle special characters in content', () => {
    /**
     * Feature: chat-onboarding, Property 27: Message serialization round-trip
     * Special characters and unicode should be preserved.
     */
    const specialCharsArb = fc.string().filter(s => 
      s.includes('"') || s.includes('\\') || s.includes('\n') || s.includes('\t') || /[^\x00-\x7F]/.test(s)
    );

    fc.assert(
      fc.property(
        fc.uuid(),
        messageSenderArb,
        messageTypeArb,
        specialCharsArb,
        validDateArb,
        (id, sender, type, content, timestamp) => {
          const message: Message = {
            id,
            sender,
            type,
            content,
            timestamp
          };

          // Act
          const serialized = MessageSerializer.serialize(message);
          const deserialized = MessageSerializer.deserialize(serialized);

          // Assert: Special characters should be preserved
          expect(deserialized.content).toBe(content);
        }
      ),
      { numRuns: 100 }
    );
  });
});
