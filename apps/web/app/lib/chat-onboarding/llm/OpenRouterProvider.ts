/**
 * OpenRouter LLM Provider
 * 
 * Implements the LLMProvider interface using OpenRouter's OpenAI-compatible API
 * with JSON mode for structured output.
 */

import type { DaySchedule, ServiceItem } from '../types';
import type { LLMProvider, LLMProviderConfig } from './types';
import { LLMParseError } from './types';
import { validateDayScheduleArray, validateServiceItemArray, safeJsonParse } from './validation';
import { SCHEDULE_SYSTEM_PROMPT, SERVICE_SYSTEM_PROMPT } from './prompts';

export class OpenRouterProvider implements LLMProvider {
  private apiKey: string;
  private model: string;
  private baseUrl: string;
  private timeout: number;

  constructor(config: LLMProviderConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model ?? 'google/gemini-2.0-flash-exp:free';
    this.timeout = config.timeout ?? 10000; // Default 10s
    this.baseUrl = 'https://openrouter.ai/api/v1';
  }

  /**
   * Parse natural language schedule description into structured DaySchedule array
   */
  async parseSchedule(input: string): Promise<DaySchedule[]> {
    try {
      const response = await this.callOpenRouterAPI(
        SCHEDULE_SYSTEM_PROMPT,
        input
      );
      const parsed = safeJsonParse(response);
      return validateDayScheduleArray(parsed);
    } catch (error) {
      if (error instanceof LLMParseError) {
        throw error;
      }
      throw new LLMParseError(
        'Failed to parse schedule. Please try describing your hours differently.',
        error
      );
    }
  }

  /**
   * Parse natural language service description into structured ServiceItem array
   */
  async parseServices(input: string): Promise<ServiceItem[]> {
    try {
      const response = await this.callOpenRouterAPI(
        SERVICE_SYSTEM_PROMPT,
        input
      );
      const parsed = safeJsonParse(response);
      return validateServiceItemArray(parsed);
    } catch (error) {
      if (error instanceof LLMParseError) {
        throw error;
      }
      throw new LLMParseError(
        'Failed to parse services. Please try describing your services differently.',
        error
      );
    }
  }

  /**
   * Call the OpenRouter API with JSON mode
   */
  private async callOpenRouterAPI(systemPrompt: string, userInput: string): Promise<string> {
    const url = `${this.baseUrl}/chat/completions`;

    const requestBody = {
      model: this.model,
      messages: [
        {
          role: 'system',
          content: systemPrompt
        },
        {
          role: 'user',
          content: userInput
        }
      ],
      response_format: { type: 'json_object' }
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
          'HTTP-Referer': 'https://avabooking.com',
          'X-Title': 'AvaBooking Onboarding'
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new LLMParseError(`OpenRouter API error: ${response.status} - ${errorText}`);
      }

      const data = await response.json() as {
        choices?: Array<{
          message?: {
            content?: string;
          };
        }>;
      };

      const text = data.choices?.[0]?.message?.content;
      if (!text) {
        throw new LLMParseError('Empty response from OpenRouter API');
      }

      return text;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof Error && error.name === 'AbortError') {
        throw new LLMParseError(`Request timed out after ${this.timeout / 1000} seconds. Please try again.`);
      }
      throw error;
    }
  }
}
