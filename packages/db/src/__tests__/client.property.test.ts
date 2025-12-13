import { describe, it, expect } from 'vitest';
import fc from 'fast-check';

/**
 * **Feature: avabooking-architecture, Property 1: Singleton Client Identity**
 * **Validates: Requirements 1.1**
 *
 * For any number of imports of the database client module,
 * all imports SHALL return the same object reference.
 */
describe('Singleton Client Identity', () => {
  it('should return the same object reference for any number of imports', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate a random number of "imports" to simulate (1-20)
        fc.integer({ min: 1, max: 20 }),
        async (importCount) => {
          // Dynamically import the client module multiple times
          const imports: unknown[] = [];

          for (let i = 0; i < importCount; i++) {
            // Each dynamic import should return the same singleton
            const module = await import('../client');
            imports.push(module.prisma);
          }

          // All imports should reference the exact same object
          const firstImport = imports[0];
          return imports.every((imported) => imported === firstImport);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return the same reference when imported from different entry points', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random selection of entry points to import from
        fc.array(
          fc.constantFrom('client', 'index'),
          { minLength: 2, maxLength: 10 }
        ),
        async (entryPoints) => {
          const imports: unknown[] = [];

          for (const entry of entryPoints) {
            if (entry === 'client') {
              const module = await import('../client');
              imports.push(module.prisma);
            } else {
              const module = await import('../index');
              imports.push(module.prisma);
            }
          }

          // All imports should reference the exact same object
          const firstImport = imports[0];
          return imports.every((imported) => imported === firstImport);
        }
      ),
      { numRuns: 100 }
    );
  });
});
