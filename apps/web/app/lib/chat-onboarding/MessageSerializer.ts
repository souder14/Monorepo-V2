/**
 * MessageSerializer utility for serializing and deserializing chat messages
 * 
 * This module provides methods to convert Message objects to JSON-compatible
 * SerializedMessage format for database persistence, and to restore them back
 * to their original Message structure.
 */

import type { Message, SerializedMessage } from './types';

export class MessageSerializer {
  /**
   * Serializes a Message object to a JSON-compatible SerializedMessage
   * 
   * Converts:
   * - timestamp (Date) → ISO 8601 string
   * - payload (unknown) → JSON string or null
   * 
   * @param message - Message object to serialize
   * @returns SerializedMessage with JSON-compatible fields
   */
  static serialize(message: Message): SerializedMessage {
    const isValidTimestamp = !isNaN(message.timestamp.getTime());
    if (!isValidTimestamp) {
      console.warn(`[MessageSerializer] Invalid timestamp for message ${message.id}, using current time fallback.`);
    }

    return {
      id: message.id,
      sender: message.sender,
      type: message.type,
      content: message.content,
      payload: MessageSerializer.serializePayload(message.payload),
      timestamp: isValidTimestamp ? message.timestamp.toISOString() : new Date().toISOString(),
    };
  }

  /**
   * Safely serializes the payload, handling circular references and BigInts.
   * BigInts are marked with a distinctive '__bigint__' prefix to prevent
   * false-positive restoration of legitimate string values like "100n".
   */
  private static serializePayload(payload: unknown): string | null {
    if (payload === undefined) {
      return null;
    }

    try {
      return JSON.stringify(payload);
    } catch (error) {
      try {
        const seen = new WeakSet();
        return JSON.stringify(payload, (_key, value) => {
          if (typeof value === 'bigint') {
            return `__bigint__${value}`;
          }
          if (typeof value === 'object' && value !== null) {
            if (seen.has(value)) {
              return '[Circular]';
            }
            seen.add(value);
          }
          return value;
        });
      } catch (retryError) {
        console.warn('[MessageSerializer] Failed to serialize payload', retryError);
        return null;
      }
    }
  }

  /**
   * Deserializes a SerializedMessage back to a Message object
   * 
   * Converts:
   * - timestamp (ISO 8601 string) → Date
   * - payload (JSON string or null) → parsed object or undefined
   * - BigInt markers (strings with '__bigint__' prefix) → BigInt
   * 
   * @param serialized - SerializedMessage to deserialize
   * @returns Message object with restored types
   * @throws Error if the timestamp is invalid
   */
  static deserialize(serialized: SerializedMessage): Message {
    let payload: unknown | undefined;
    
    if (serialized.payload !== null) {
      try {
        payload = JSON.parse(serialized.payload, (_key, value) => {
          // Restore BigInt from marked strings with distinctive prefix
          if (typeof value === 'string' && value.startsWith('__bigint__')) {
            return BigInt(value.slice(10)); // Remove '__bigint__' prefix (10 chars)
          }
          return value;
        });
      } catch (error) {
        console.warn(`[MessageSerializer] Failed to parse payload for message ${serialized.id}`, error);
        payload = undefined;
      }
    }

    const timestamp = new Date(serialized.timestamp);
    if (isNaN(timestamp.getTime())) {
      throw new Error(`[MessageSerializer] Invalid timestamp for message ${serialized.id}: ${serialized.timestamp}`);
    }

    return {
      id: serialized.id,
      sender: serialized.sender,
      type: serialized.type,
      content: serialized.content,
      payload,
      timestamp,
    };
  }

  /**
   * Serializes an array of Message objects
   * 
   * @param messages - Array of Message objects
   * @returns Array of SerializedMessage objects
   */
  static serializeArray(messages: Message[]): SerializedMessage[] {
    return messages.map((msg) => MessageSerializer.serialize(msg));
  }

  /**
   * Deserializes an array of SerializedMessage objects
   * 
   * @param serialized - Array of SerializedMessage objects
   * @returns Array of Message objects
   */
  static deserializeArray(serialized: SerializedMessage[]): Message[] {
    return serialized.map((msg) => MessageSerializer.deserialize(msg));
  }
}
