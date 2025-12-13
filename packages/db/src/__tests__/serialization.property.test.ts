import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { serialize, deserialize } from '../serialization';

/**
 * **Feature: avabooking-architecture, Property 2: Serialization Round-Trip**
 * **Validates: Requirements 1.4, 1.5**
 *
 * For any valid database entity containing Date objects or BigInt values,
 * serializing then deserializing SHALL produce an equivalent object with restored types.
 */
describe('Serialization Round-Trip', () => {
  it('should round-trip Date objects correctly', () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date(0), max: new Date('2100-01-01') }),
        (date) => {
          const original = { timestamp: date };
          const serialized = serialize(original);
          const deserialized = deserialize<{ timestamp: Date }>(serialized);

          // Verify the deserialized value is a Date instance
          expect(deserialized.timestamp).toBeInstanceOf(Date);
          // Verify the time value is preserved
          return deserialized.timestamp.getTime() === date.getTime();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should round-trip BigInt values correctly', () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: BigInt(-Number.MAX_SAFE_INTEGER), max: BigInt(Number.MAX_SAFE_INTEGER) }),
        (bigintValue) => {
          const original = { amount: bigintValue };
          const serialized = serialize(original);
          const deserialized = deserialize<{ amount: bigint }>(serialized);

          // Verify the deserialized value is a BigInt
          expect(typeof deserialized.amount).toBe('bigint');
          // Verify the value is preserved
          return deserialized.amount === bigintValue;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should round-trip entities with mixed Date and BigInt fields', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.uuid(),
          createdAt: fc.date({ min: new Date(0), max: new Date('2100-01-01') }),
          updatedAt: fc.date({ min: new Date(0), max: new Date('2100-01-01') }),
          price: fc.bigInt({ min: BigInt(0), max: BigInt(Number.MAX_SAFE_INTEGER) }),
          quantity: fc.bigInt({ min: BigInt(0), max: BigInt(1000000) }),
        }),
        (entity) => {
          const serialized = serialize(entity);
          const deserialized = deserialize<typeof entity>(serialized);

          // Verify types are restored
          expect(deserialized.createdAt).toBeInstanceOf(Date);
          expect(deserialized.updatedAt).toBeInstanceOf(Date);
          expect(typeof deserialized.price).toBe('bigint');
          expect(typeof deserialized.quantity).toBe('bigint');

          // Verify values are preserved
          return (
            deserialized.id === entity.id &&
            deserialized.createdAt.getTime() === entity.createdAt.getTime() &&
            deserialized.updatedAt.getTime() === entity.updatedAt.getTime() &&
            deserialized.price === entity.price &&
            deserialized.quantity === entity.quantity
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should round-trip nested objects with Date and BigInt fields', () => {
    fc.assert(
      fc.property(
        fc.record({
          booking: fc.record({
            startTime: fc.date({ min: new Date(0), max: new Date('2100-01-01') }),
            endTime: fc.date({ min: new Date(0), max: new Date('2100-01-01') }),
            price: fc.bigInt({ min: BigInt(0), max: BigInt(Number.MAX_SAFE_INTEGER) }),
          }),
          metadata: fc.record({
            createdAt: fc.date({ min: new Date(0), max: new Date('2100-01-01') }),
          }),
        }),
        (entity) => {
          const serialized = serialize(entity);
          const deserialized = deserialize<typeof entity>(serialized);

          // Verify nested types are restored
          expect(deserialized.booking.startTime).toBeInstanceOf(Date);
          expect(deserialized.booking.endTime).toBeInstanceOf(Date);
          expect(typeof deserialized.booking.price).toBe('bigint');
          expect(deserialized.metadata.createdAt).toBeInstanceOf(Date);

          // Verify nested values are preserved
          return (
            deserialized.booking.startTime.getTime() === entity.booking.startTime.getTime() &&
            deserialized.booking.endTime.getTime() === entity.booking.endTime.getTime() &&
            deserialized.booking.price === entity.booking.price &&
            deserialized.metadata.createdAt.getTime() === entity.metadata.createdAt.getTime()
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should round-trip with timestamp date format option', () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date(0), max: new Date('2100-01-01') }),
        (date) => {
          const original = { timestamp: date };
          const serialized = serialize(original, { dateFormat: 'timestamp' });
          const deserialized = deserialize<{ timestamp: Date }>(serialized);

          // Verify the deserialized value is a Date instance
          expect(deserialized.timestamp).toBeInstanceOf(Date);
          // Verify the time value is preserved
          return deserialized.timestamp.getTime() === date.getTime();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve primitive values alongside Date and BigInt', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.uuid(),
          name: fc.string({ minLength: 0, maxLength: 100 }),
          isActive: fc.boolean(),
          count: fc.integer({ min: 0, max: 1000000 }),
          createdAt: fc.date({ min: new Date(0), max: new Date('2100-01-01') }),
          balance: fc.bigInt({ min: BigInt(0), max: BigInt(Number.MAX_SAFE_INTEGER) }),
        }),
        (entity) => {
          const serialized = serialize(entity);
          const deserialized = deserialize<typeof entity>(serialized);

          // Verify all types are correct
          expect(typeof deserialized.id).toBe('string');
          expect(typeof deserialized.name).toBe('string');
          expect(typeof deserialized.isActive).toBe('boolean');
          expect(typeof deserialized.count).toBe('number');
          expect(deserialized.createdAt).toBeInstanceOf(Date);
          expect(typeof deserialized.balance).toBe('bigint');

          // Verify all values are preserved
          return (
            deserialized.id === entity.id &&
            deserialized.name === entity.name &&
            deserialized.isActive === entity.isActive &&
            deserialized.count === entity.count &&
            deserialized.createdAt.getTime() === entity.createdAt.getTime() &&
            deserialized.balance === entity.balance
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});
