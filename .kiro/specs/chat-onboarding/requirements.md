# Requirements Document

## Introduction

This document specifies the requirements for a fully chat-based onboarding UI that replaces the existing multi-step onboarding flow. The new experience frames the onboarding as a conversation with Ava, the AI assistant, who guides users through setup using natural language interactions and interactive cards. The system collects business information, validates inputs, and configures the tenant through a conversational interface rather than traditional forms.

## Glossary

- **Ava**: The AI assistant persona that guides users through onboarding via chat
- **Chat_Interface**: The conversational UI component where users interact with Ava
- **Interactive_Card**: A rich UI component embedded in the chat that allows structured data input (e.g., schedule editor, service list)
- **Message_Bubble**: A single message unit in the chat, either from Ava or the user
- **Onboarding_Session**: The complete flow from initial greeting to dashboard redirect
- **Input_Sanitization**: The process of validating and cleaning user-provided data before processing
- **Typing_Indicator**: Visual feedback showing Ava is "thinking" or preparing a response
- **Quick_Reply**: Pre-defined response buttons that users can tap instead of typing
- **Gemini_API**: Google's Gemini 2.5 Flash model accessed via @google/genai SDK for natural language parsing
- **OpenRouter**: A unified API gateway that provides access to multiple LLM providers through OpenAI-compatible endpoints
- **LLM_Provider**: The configured AI service (Gemini or OpenRouter) used for natural language parsing
- **Structured_Output**: JSON responses from the LLM using either Gemini's responseSchema or OpenAI's JSON mode for type-safe parsing

## Data Structures

The following TypeScript interfaces define the data structures used for structured outputs and throughout the onboarding flow:

```typescript
/**
 * Represents a single day's schedule.
 * Used as the responseSchema for structured output parsing.
 */
interface DaySchedule {
  dayOfWeek: string;      // "Monday", "Tuesday", etc.
  isOpen: boolean;        // Whether the business is open on this day
  openTime?: string;      // Opening time in "HH:MM" 24-hour format (optional if closed)
  closeTime?: string;     // Closing time in "HH:MM" 24-hour format (optional if closed)
}

/**
 * Represents a service offered by the business.
 * Used as the responseSchema for structured output parsing.
 */
interface ServiceItem {
  name: string;           // Service name (e.g., "Haircut", "Color Treatment")
  price: number;          // Price in dollars (e.g., 50.00)
  durationMinutes: number; // Duration in minutes (e.g., 60)
}
```

These interfaces are referenced in Requirements 3, 4, 10, and 11 for structured outputs and data persistence.

## Requirements

> **Note:** Business name, email, and password are collected during the signup flow (Identity step) before the chat onboarding begins. The user is already authenticated when they reach this chat interface.

### Requirement 1

**User Story:** As a new user, I want to be greeted by Ava in a chat interface, so that I feel welcomed and understand the onboarding process.

#### Acceptance Criteria

1. WHEN a user navigates to the onboarding page THEN the Chat_Interface SHALL display Ava's avatar and a welcome message within 500ms
2. WHEN Ava sends a message THEN the Chat_Interface SHALL display a Typing_Indicator before revealing the message
3. WHEN the welcome message is displayed THEN the Chat_Interface SHALL explain what information will be collected during onboarding
4. WHEN the Chat_Interface loads THEN the system SHALL auto-focus the input field for immediate user interaction

### Requirement 2

**User Story:** As a new user, I want to verify my phone number through chat, so that Ava can send me urgent updates.

#### Acceptance Criteria

1. WHEN Ava asks for phone number THEN the Chat_Interface SHALL accept numeric input with optional formatting
2. WHEN a user submits a phone number THEN the system SHALL normalize the format by removing non-numeric characters except leading plus
3. WHEN a valid phone number is submitted THEN the system SHALL trigger a verification code flow
4. WHEN verification is required THEN the Chat_Interface SHALL display an Interactive_Card with a 4-digit code input
5. WHEN a user enters an incorrect verification code THEN the system SHALL display an error and allow retry
6. WHEN a user successfully verifies their phone THEN the Chat_Interface SHALL display a confirmation message

### Requirement 3

**User Story:** As a new user, I want to describe my working hours in natural language, so that I can set up my schedule without using complex forms.

#### Acceptance Criteria

1. WHEN Ava asks for working hours THEN the Chat_Interface SHALL accept natural language input describing the schedule
2. WHEN a user submits schedule text THEN the system SHALL call the configured LLM_Provider to parse the natural language
3. WHEN calling the LLM_Provider for schedule parsing THEN the system SHALL request structured output matching the DaySchedule TypeScript interface
4. WHEN schedule parsing succeeds THEN the Chat_Interface SHALL display an Interactive_Card showing the interpreted schedule
5. WHEN schedule parsing fails THEN the system SHALL ask the user to rephrase with example formats
6. WHEN the schedule Interactive_Card is displayed THEN the user SHALL be able to toggle days open or closed
7. WHEN the schedule Interactive_Card is displayed THEN the user SHALL be able to edit opening and closing times
8. WHEN the user confirms the schedule THEN the system SHALL persist the availability data to the tenant

### Requirement 4

**User Story:** As a new user, I want to describe my services and prices in natural language, so that I can set up my service menu conversationally.

#### Acceptance Criteria

1. WHEN Ava asks for services THEN the Chat_Interface SHALL accept natural language input listing services and prices
2. WHEN a user submits service text THEN the system SHALL call the configured LLM_Provider to parse the natural language
3. WHEN calling the LLM_Provider for service parsing THEN the system SHALL request structured output matching the ServiceItem TypeScript interface
4. WHEN service parsing succeeds THEN the Chat_Interface SHALL display an Interactive_Card showing the interpreted services
5. WHEN service parsing fails THEN the system SHALL ask the user to rephrase with example formats
6. WHEN the service Interactive_Card is displayed THEN the user SHALL be able to edit service names, prices, and durations
7. WHEN the service Interactive_Card is displayed THEN the user SHALL be able to add or remove services
8. WHEN a user adds a new service THEN the system SHALL provide default values that pass validation requirements
9. WHEN the user confirms services THEN the system SHALL persist the service data to the tenant

### Requirement 5

**User Story:** As a new user, I want to connect external services through chat, so that I can integrate Instagram, Stripe, and Calendar without leaving the conversation.

#### Acceptance Criteria

1. WHEN Ava offers to connect Instagram THEN the Chat_Interface SHALL display an Interactive_Card with connect and skip options
2. WHEN Ava offers to connect Stripe THEN the Chat_Interface SHALL display an Interactive_Card with connect and skip options
3. WHEN Ava offers to connect Google Calendar THEN the Chat_Interface SHALL display an Interactive_Card with connect and skip options
4. WHEN a user taps connect on an integration card THEN the system SHALL initiate the OAuth flow for that service
5. WHEN a user taps skip on an integration card THEN the Chat_Interface SHALL proceed to the next step
6. WHEN an integration succeeds THEN the Chat_Interface SHALL display a success confirmation message

### Requirement 6

**User Story:** As a new user, I want to choose whether to enable deposits through chat, so that I can protect against no-shows.

#### Acceptance Criteria

1. WHEN Ava asks about deposits THEN the Chat_Interface SHALL display Quick_Reply buttons for "Yes" and "Skip"
2. WHEN a user selects "Yes" for deposits THEN the system SHALL prompt for Stripe connection if not already connected
3. WHEN a user selects "Skip" for deposits THEN the Chat_Interface SHALL proceed to completion
4. WHEN deposits are enabled THEN the system SHALL update the tenant's deposit preference

### Requirement 7

**User Story:** As a new user, I want the chat to handle my input errors gracefully, so that I can correct mistakes without frustration.

#### Acceptance Criteria

1. WHEN a user submits invalid input THEN the system SHALL display a friendly error message explaining the issue
2. WHEN an error occurs THEN the Chat_Interface SHALL preserve the user's previous input for easy correction
3. WHEN validation fails THEN the system SHALL provide specific guidance on the expected format
4. WHEN a network error occurs THEN the Chat_Interface SHALL display a retry option
5. WHEN the user retries after an error THEN the system SHALL resume from the failed step

### Requirement 8

**User Story:** As a new user, I want to see my progress through onboarding, so that I know how much setup remains.

#### Acceptance Criteria

1. WHEN the onboarding starts THEN the Chat_Interface SHALL display a progress indicator showing current step
2. WHEN a step is completed THEN the progress indicator SHALL update to reflect advancement
3. WHEN the user scrolls through chat history THEN the progress indicator SHALL remain visible

### Requirement 9

**User Story:** As a new user, I want to complete onboarding and be redirected to my dashboard, so that I can start using the application.

#### Acceptance Criteria

1. WHEN all required steps are completed THEN Ava SHALL display a completion message
2. WHEN onboarding completes THEN the system SHALL mark the onboarding as finished in the database
3. WHEN onboarding completes THEN the system SHALL redirect the user to the tenant dashboard within 3 seconds
4. WHEN redirecting THEN the Chat_Interface SHALL display a "Taking you to your dashboard..." message

### Requirement 10

**User Story:** As a developer, I want the chat message serialization to be reliable, so that conversation state can be persisted and restored.

#### Acceptance Criteria

1. WHEN a message is created THEN the system SHALL serialize it to a JSON-compatible format
2. WHEN a serialized message is loaded THEN the system SHALL deserialize it back to the original message structure
3. WHEN serializing and deserializing a message THEN the round-trip SHALL produce an equivalent message object
4. WHEN a message payload contains BigInt values THEN the system SHALL serialize them with a distinctive marker that prevents false-positive restoration
5. WHEN a message payload contains string values matching BigInt patterns THEN the system SHALL preserve them as strings during round-trip serialization

### Requirement 11

**User Story:** As a developer, I want the LLM integration to support multiple providers with structured outputs, so that natural language parsing returns type-safe data regardless of the provider.

#### Acceptance Criteria

1. WHEN the system initializes THEN it SHALL check for OPENROUTER_API_KEY first, then fall back to GOOGLE_GENAI_API_KEY
2. WHEN using Gemini THEN the system SHALL use the @google/genai SDK with responseSchema for structured output
3. WHEN using OpenRouter THEN the system SHALL use the OpenAI SDK with JSON mode and schema in the system prompt
4. WHEN requesting schedule parsing THEN the system SHALL configure structured output matching DaySchedule array structure
5. WHEN requesting service parsing THEN the system SHALL configure structured output matching ServiceItem array structure
6. WHEN the LLM_Provider returns a response THEN the system SHALL validate the JSON structure matches the expected TypeScript interface
7. IF the LLM_Provider returns malformed JSON THEN the system SHALL handle the error gracefully and prompt the user to rephrase
8. WHEN parsing natural language THEN the system SHALL include example formats in the prompt to improve accuracy
9. WHEN no LLM_Provider is configured THEN the system SHALL return a graceful error message

### Requirement 12

**User Story:** As a developer, I want a pretty printer for schedule and service data, so that structured data can be displayed back to users in natural language.

#### Acceptance Criteria

1. WHEN displaying confirmed schedule data THEN the system SHALL format it as human-readable text
2. WHEN displaying confirmed service data THEN the system SHALL format it as human-readable text
3. WHEN formatting schedule data THEN the pretty printer SHALL produce text that can be re-parsed to equivalent structured data
4. WHEN formatting service data THEN the pretty printer SHALL produce text that can be re-parsed to equivalent structured data
