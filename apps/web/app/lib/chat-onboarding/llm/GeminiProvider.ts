/**
 * Gemini LLM Provider
 * 
 * Implements the LLMProvider interface using Google's Gemini API
 * with structured output via responseSchema.
 */

import type { DaySchedule, ServiceItem } from '../types';
import type { LLMProvider, LLMProviderConfig } from './types';
import { LLMParseError } from './types';
import { validateDayScheduleArray, validateServiceItemArray, safeJsonParse } from './validation';
import { SCHEDULE_EXAMPLES, SERVICE_EXAMPLES } from './prompts';

/**
 * Gemini response schema for DaySchedule array
 */
const DAY_SCHEDULE_RESPONSE_SCHEMA = {
  type: 'array' as const,
  items: {
    type: 'object' as const,
    properties: {
      dayOfWeek: { 
        type: 'string' as const,
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
      },
      isOpen: { type: 'boolean' as const },
      openTime: { type: 'string' as const },
      closeTime: { type: 'string' as const }
    },
    required: ['dayOfWeek', 'isOpen'] as const
  }
};

/**
 * Gemini response schema for ServiceItem array
 */
const SERVICE_ITEM_RESPONSE_SCHEMA = {
  type: 'array' as const,
  items: {
    type: 'object' as const,
    properties: {
      name: { type: 'string' as const },
      price: { type: 'number' as const },
      durationMinutes: { type: 'number' as const }
    },
    required: ['name', 'price', 'durationMinutes'] as const
  }
};

export class GeminiProvider implements LLMProvider {
  private apiKey: string;
  private model: string;

  constructor(config: LLMProviderConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model ?? 'gemini-2.0-flash-exp';
  }

  /**
   * Parse natural language schedule description into structured DaySchedule array
   */
  async parseSchedule(input: string): Promise<DaySchedule[]> {
    const prompt = `Parse the following business hours description into a JSON array of day schedules.
Use 24-hour time format (HH:MM). Include all 7 days of the week.
If a day is closed, set isOpen to false.

${SCHEDULE_EXAMPLES}

User input: "${input}"`;

    try {
      const response = await this.callGeminiAPI(prompt, DAY_SCHEDULE_RESPONSE_SCHEMA);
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
    const prompt = `Parse the following service description into a JSON array of services.
Extract service name, price (number in dollars), and duration (in minutes).

${SERVICE_EXAMPLES}

User input: "${input}"`;

    try {
      const response = await this.callGeminiAPI(prompt, SERVICE_ITEM_RESPONSE_SCHEMA);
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
   * Call the Gemini API with structured output
   */
  private async callGeminiAPI(prompt: string, responseSchema: unknown): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;

    const requestBody = {
      contents: [
        {
          parts: [{ text: prompt }]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema
      }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new LLMParseError(`Gemini API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json() as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new LLMParseError('Empty response from Gemini API');
    }

    return text;
  }
}
