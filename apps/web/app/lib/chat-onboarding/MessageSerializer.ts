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
    return {
      id: message.id,
      sender: message.sender,
      type: message.type,
      content: message.content,
      payload: message.payload !== undefined ? JSON.stringify(message.payload) : null,
      timestamp: message.timestamp.toISOString(),
    };
  }

  /**
   * Deserializes a SerializedMessage back to a Message object
   * 
   * Converts:
   * - timestamp (ISO 8601 string) → Date
   * - payload (JSON string or null) → parsed object or undefined
   * 
   * @param serialized - SerializedMessage to deserialize
   * @returns Message object with restored types
   */
  static deserialize(serialized: SerializedMessage): Message {
    return {
      id: serialized.id,
      sender: serialized.sender,
      type: serialized.type,
      content: serialized.content,
      payload: serialized.payload !== null ? JSON.parse(serialized.payload) : undefined,
      timestamp: new Date(serialized.timestamp),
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
