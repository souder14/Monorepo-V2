/**
 * LLM Service
 * 
 * Main service class that provides LLM functionality with automatic
 * provider selection based on available API keys.
 * 
 * Provider priority:
 * 1. OpenRouter (if OPENROUTER_API_KEY is set)
 * 2. Gemini (if GOOGLE_GENAI_API_KEY is set)
 * 
 * This follows Requirements 11.1: "WHEN the system initializes THEN it SHALL 
 * check for OPENROUTER_API_KEY first, then fall back to GOOGLE_GENAI_API_KEY"
 */

import type { DaySchedule, ServiceItem } from '../types';
import type { LLMProvider } from './types';
import { LLMParseError } from './types';
import { GeminiProvider } from './GeminiProvider';
import { OpenRouterProvider } from './OpenRouterProvider';

export interface LLMServiceConfig {
  openRouterApiKey?: string;
  googleGenaiApiKey?: string;
}

export class LLMService implements LLMProvider {
  private provider: LLMProvider;
  private providerName: 'openrouter' | 'gemini';

  constructor(config?: LLMServiceConfig) {
    const openRouterKey = config?.openRouterApiKey ?? process.env.OPENROUTER_API_KEY;
    const geminiKey = config?.googleGenaiApiKey ?? process.env.GOOGLE_GENAI_API_KEY;

    // Check OPENROUTER_API_KEY first, then fall back to GOOGLE_GENAI_API_KEY
    if (openRouterKey) {
      this.provider = new OpenRouterProvider({ apiKey: openRouterKey });
      this.providerName = 'openrouter';
    } else if (geminiKey) {
      this.provider = new GeminiProvider({ apiKey: geminiKey });
      this.providerName = 'gemini';
    } else {
      throw new LLMParseError(
        'No LLM provider configured. Please set OPENROUTER_API_KEY or GOOGLE_GENAI_API_KEY environment variable.'
      );
    }
  }

  /**
   * Get the name of the active provider
   */
  getProviderName(): 'openrouter' | 'gemini' {
    return this.providerName;
  }

  /**
   * Parse natural language schedule description into structured DaySchedule array
   * @param input - Natural language description of working hours
   * @returns Promise resolving to array of DaySchedule objects
   * @throws LLMParseError if parsing fails or response is malformed
   */
  async parseSchedule(input: string): Promise<DaySchedule[]> {
    if (!input || input.trim() === '') {
      throw new LLMParseError('Please provide a description of your working hours.');
    }
    return this.provider.parseSchedule(input);
  }

  /**
   * Parse natural language service description into structured ServiceItem array
   * @param input - Natural language description of services and prices
   * @returns Promise resolving to array of ServiceItem objects
   * @throws LLMParseError if parsing fails or response is malformed
   */
  async parseServices(input: string): Promise<ServiceItem[]> {
    if (!input || input.trim() === '') {
      throw new LLMParseError('Please provide a description of your services.');
    }
    return this.provider.parseServices(input);
  }
}

/**
 * Create an LLMService instance with default configuration
 * Uses environment variables for API keys
 */
export function createLLMService(): LLMService {
  return new LLMService();
}

/**
 * Check if an LLM provider is configured
 */
export function isLLMConfigured(): boolean {
  return !!(process.env.OPENROUTER_API_KEY || process.env.GOOGLE_GENAI_API_KEY);
}
