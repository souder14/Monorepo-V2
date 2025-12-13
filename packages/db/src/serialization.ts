/**
 * Serialization utilities for database entities.
 * 
 * Handles proper serialization and deserialization of Date objects
 * and BigInt values when converting to/from JSON.
 */

export interface SerializationOptions {
  /** Format for Date serialization: 'iso' (default) or 'timestamp' */
  dateFormat?: 'iso' | 'timestamp';
}

/** Marker used to identify serialized BigInt values */
const BIGINT_MARKER = '__bigint__';

/** Marker used to identify serialized Date values */
const DATE_MARKER = '__date__';

/**
 * Custom replacer function for JSON.stringify that handles
 * Date objects and BigInt values.
 * 
 * Note: JSON.stringify calls toJSON() on Date objects before the replacer,
 * so we need to use `this` to access the original value.
 */
function createReplacer(options: SerializationOptions = {}) {
  const { dateFormat = 'iso' } = options;

  return function replacer(this: unknown, key: string, value: unknown): unknown {
    // Access the original value from `this` context to check for Date instances
    // because JSON.stringify calls Date.toJSON() before the replacer sees it
    const originalValue = key ? (this as Record<string, unknown>)[key] : value;

    if (originalValue instanceof Date) {
      return {
        [DATE_MARKER]: dateFormat === 'timestamp' ? originalValue.getTime() : originalValue.toISOString(),
        __format__: dateFormat,
      };
    }

    if (typeof value === 'bigint') {
      return {
        [BIGINT_MARKER]: value.toString(),
      };
    }

    return value;
  };
}

/**
 * Custom reviver function for JSON.parse that restores
 * Date objects and BigInt values.
 */
function reviver(_key: string, value: unknown): unknown {
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>;

    if (DATE_MARKER in obj) {
      const dateValue = obj[DATE_MARKER];
      if (typeof dateValue === 'string') {
        return new Date(dateValue);
      }
      if (typeof dateValue === 'number') {
        return new Date(dateValue);
      }
    }

    if (BIGINT_MARKER in obj) {
      const bigintValue = obj[BIGINT_MARKER];
      if (typeof bigintValue === 'string') {
        return BigInt(bigintValue);
      }
    }
  }

  return value;
}


/**
 * Serializes a value to JSON string, properly handling Date objects
 * and BigInt values.
 * 
 * @param data - The data to serialize
 * @param options - Serialization options
 * @returns JSON string representation
 * 
 * @example
 * ```typescript
 * const booking = { id: '123', startTime: new Date(), price: BigInt(100) };
 * const json = serialize(booking);
 * ```
 */
export function serialize<T>(data: T, options?: SerializationOptions): string {
  return JSON.stringify(data, createReplacer(options));
}

/**
 * Deserializes a JSON string back to its original form, restoring
 * Date objects and BigInt values.
 * 
 * @param json - The JSON string to deserialize
 * @returns The deserialized data with restored types
 * 
 * @example
 * ```typescript
 * const json = '{"startTime":{"__date__":"2024-01-01T00:00:00.000Z"}}';
 * const data = deserialize<{ startTime: Date }>(json);
 * // data.startTime is a Date object
 * ```
 */
export function deserialize<T>(json: string): T {
  return JSON.parse(json, reviver) as T;
}
