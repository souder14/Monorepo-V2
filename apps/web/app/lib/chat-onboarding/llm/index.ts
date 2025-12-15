/**
 * LLM Module Exports
 * 
 * This module provides LLM integration for natural language parsing
 * of schedules and services during the chat-based onboarding flow.
 */

// Main service
export { LLMService, createLLMService, isLLMConfigured } from './LLMService';
export type { LLMServiceConfig } from './LLMService';

// Provider implementations
export { GeminiProvider } from './GeminiProvider';
export { OpenRouterProvider } from './OpenRouterProvider';

// Types
export type { LLMProvider, LLMProviderConfig } from './types';
export { LLMParseError } from './types';

// Validation utilities
export { 
  validateDayScheduleArray, 
  validateServiceItemArray, 
  safeJsonParse 
} from './validation';

// Prompts (for testing)
export {
  SCHEDULE_SYSTEM_PROMPT,
  SERVICE_SYSTEM_PROMPT,
  SCHEDULE_EXAMPLES,
  SERVICE_EXAMPLES,
  DAY_SCHEDULE_SCHEMA,
  SERVICE_ITEM_SCHEMA
} from './prompts';
