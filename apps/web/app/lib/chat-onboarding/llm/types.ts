/**
 * LLM Provider types and interfaces
 * 
 * This module defines the abstraction layer for LLM providers,
 * allowing the system to work with multiple providers (Gemini, OpenRouter)
 * while maintaining a consistent interface.
 */

import type { DaySchedule, ServiceItem } from '../types';

/**
 * LLM Provider interface
 * All providers must implement these methods for schedule and service parsing
 */
export interface LLMProvider {
  /**
   * Parse natural language schedule description into structured DaySchedule array
   * @param input - Natural language description of working hours
   * @returns Promise resolving to array of DaySchedule objects
   * @throws Error if parsing fails or response is malformed
   */
  parseSchedule(input: string): Promise<DaySchedule[]>;

  /**
   * Parse natural language service description into structured ServiceItem array
   * @param input - Natural language description of services and prices
   * @returns Promise resolving to array of ServiceItem objects
   * @throws Error if parsing fails or response is malformed
   */
  parseServices(input: string): Promise<ServiceItem[]>;
}

/**
 * LLM Provider configuration
 */
export interface LLMProviderConfig {
  apiKey: string;
  model?: string;
  timeout?: number; // Request timeout in milliseconds
}

/**
 * Error thrown when LLM response is malformed or invalid
 */
export class LLMParseError extends Error {
  constructor(message: string, public readonly originalError?: unknown) {
    super(message);
    this.name = 'LLMParseError';
  }
}
