// Vitest setup file for React testing
import { expect, afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';

// Extend Vitest's expect with jest-dom matchers
expect.extend(matchers);

// Mock window.open for OAuth flow tests
Object.defineProperty(window, 'open', {
  value: vi.fn(),
  writable: true,
});

// Cleanup after each test
afterEach(() => {
  cleanup();
});
