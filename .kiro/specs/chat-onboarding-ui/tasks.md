# Implementation Plan

## 1. Core Data Types and Validation

- [ ] 1.1 Define core TypeScript interfaces for chat onboarding
  - Create `apps/web/app/lib/chat-onboarding/types.ts` with Message, OnboardingState, SerializedMessage interfaces
  - Align interfaces with design document specifications (dayOfWeek instead of day, durationMinutes instead of duration)
  - _Requirements: 10.1, 3.3, 4.3_

- [ ] 1.2 Update DaySchedule and ServiceItem interfaces in genai.ts
  - Update `apps/web/app/lib/genai.ts` to use `dayOfWeek` instead of `day`
  - Update ServiceItem to use `durationMinutes` instead of `duration`
  - Export interfaces for use across the application
  - _Requirements: 3.3, 4.3_

- [ ] 1.3 Implement phone number normalization in validation service
  - Add `normalizePhoneNumber` function to `apps/web/app/lib/validation.ts`
  - Remove non-numeric characters except leading plus sign
  - Return `{ valid: boolean; normalized: string; error?: string }`
  - _Requirements: 2.1, 2.2_

- [ ]* 1.4 Install fast-check for property-based testing
  - Add fast-check to devDependencies in `apps/web/app/package.json`
  - Run `yarn install` to install the package
  - _Requirements: Testing infrastructure_

- [ ]* 1.5 Write property test for phone number normalization
  - **Property 1: Phone Number Normalization**
  - **Validates: Requirements 2.2**
  - Create `apps/web/app/lib/__tests__/validation.property.test.ts`
  - Use fast-check to verify output contains only digits with optional leading plus

## 2. Message Serialization

- [ ] 2.1 Implement message serialization and deserialization
  - Create `apps/web/app/lib/chat-onboarding/serialization.ts`
  - Implement `serializeMessage(message: Message): SerializedMessage`
  - Implement `deserializeMessage(serialized: SerializedMessage): Message`
  - Handle payload JSON stringification and timestamp ISO conversion
  - _Requirements: 10.1, 10.2, 10.3_

- [ ]* 2.2 Write property test for message serialization round-trip
  - **Property 2: Message Serialization Round-Trip**
  - **Validates: Requirements 10.1, 10.2, 10.3**
  - Create `apps/web/app/lib/chat-onboarding/__tests__/serialization.property.test.ts`
  - Use fast-check with message arbitrary to verify round-trip equivalence

## 3. LLM Provider Integration

- [ ] 3.1 Install required LLM SDK dependencies
  - Add `@google/generative-ai` for Gemini support
  - Add `openai` SDK for OpenRouter support
  - Update `apps/web/app/package.json` and run `yarn install`
  - _Requirements: 11.1, 11.2, 11.3_

- [ ] 3.2 Implement LLM provider abstraction with Gemini and OpenRouter support
  - Update `apps/web/app/lib/genai.ts` to support both providers
  - Create `LLMClient` interface with `parseSchedule` and `parseServices` methods
  - Implement `GeminiClient` using @google/generative-ai SDK with responseSchema for structured output
  - Implement `OpenRouterClient` using OpenAI SDK with JSON mode
  - Create factory function that checks OPENROUTER_API_KEY first, then GOOGLE_GENAI_API_KEY
  - Add error handling for malformed JSON responses and missing API keys
  - Replace mock implementations of `parseHours` and `parseServices` with real LLM calls
  - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 3.2, 3.3, 4.2, 4.3_

- [ ] 3.3 Implement pretty printer service for schedule and services
  - Create `apps/web/app/lib/chat-onboarding/pretty-printer.ts`
  - Implement `formatSchedule(schedule: DaySchedule[]): string`
  - Implement `formatServices(services: ServiceItem[]): string`
  - Format output to be human-readable and re-parseable
  - _Requirements: 12.1, 12.2, 12.3, 12.4_

- [ ]* 3.4 Write property test for schedule parsing round-trip with both providers
  - **Property 3: Schedule Parsing Round-Trip**
  - **Validates: Requirements 12.3, 3.2, 3.3**
  - Create `apps/web/app/lib/__tests__/genai.property.test.ts`
  - Use fast-check with schedule arbitrary to verify format→parse round-trip
  - Test with both Gemini and OpenRouter providers using describe.each

- [ ]* 3.5 Write property test for service parsing round-trip with both providers
  - **Property 4: Service Parsing Round-Trip**
  - **Validates: Requirements 12.4, 4.2, 4.3**
  - Add to `apps/web/app/lib/__tests__/genai.property.test.ts`
  - Use fast-check with services arbitrary to verify format→parse round-trip
  - Test with both Gemini and OpenRouter providers using describe.each

## 4. Checkpoint - Ensure all tests pass
- Ensure all tests pass, ask the user if questions arise.

## 5. Interactive Card Components

- [ ] 5.1 Update ScheduleReview card to match design interfaces
  - Update `apps/web/app/components/onboarding/widgets/ScheduleReview.tsx`
  - Use DaySchedule interface with dayOfWeek field (instead of day)
  - Update all references from `day` to `dayOfWeek`
  - _Requirements: 3.4, 3.6, 3.7_

- [ ] 5.2 Update ServiceReview card to match design interfaces
  - Update `apps/web/app/components/onboarding/widgets/ServiceReview.tsx`
  - Use ServiceItem interface with durationMinutes field (instead of duration)
  - Update all references from `duration` to `durationMinutes`
  - _Requirements: 4.4, 4.6, 4.7_

- [ ] 5.3 Create VerificationCard component for phone verification
  - Create `apps/web/app/components/onboarding/widgets/VerificationCard.tsx`
  - Display 4-digit code input with auto-focus and auto-advance
  - Handle incorrect code with error display and retry
  - Accept onSubmit and onCancel callbacks
  - _Requirements: 2.4, 2.5, 2.6_

- [ ] 5.4 Create IntegrationCard component for OAuth connections
  - Create `apps/web/app/components/onboarding/widgets/IntegrationCard.tsx`
  - Display connect and skip options
  - Support Instagram, Stripe, Google Calendar integrations
  - Accept integration type, onConnect, and onSkip callbacks
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

- [ ] 5.5 Create QuickReplyCard component for Yes/Skip buttons
  - Create `apps/web/app/components/onboarding/widgets/QuickReplyCard.tsx`
  - Display pre-defined response buttons
  - Accept options array and onSelect callback
  - _Requirements: 6.1_

## 6. Chat State Management

- [ ] 6.1 Create useChatOnboarding hook
  - Create `apps/web/app/hooks/useChatOnboarding.ts`
  - Implement OnboardingState state machine with all steps (welcome → phone → phone_verify → schedule → schedule_confirm → services → services_confirm → integrations → deposits → complete)
  - Implement `sendMessage`, `handleCardAction`, `retryLastAction` functions
  - Manage typing indicator state
  - Manage input type based on current step
  - Integrate with LLM parsing service for schedule and services
  - _Requirements: 1.1, 1.2, 1.4, 7.1, 7.2, 7.3, 7.4, 7.5_

## 7. Main Chat UI Components

- [ ] 7.1 Create MessageContainer component
  - Create `apps/web/app/components/onboarding/MessageContainer.tsx`
  - Render AvaMessage, UserMessage, SystemMessage bubbles
  - Embed InteractiveCards (ScheduleReview, ServiceReview, VerificationCard, IntegrationCard, QuickReplyCard) in chat flow
  - Support scrollable chat area with auto-scroll to bottom
  - _Requirements: 1.1, 1.2_

- [ ] 7.2 Create TypingIndicator component
  - Create `apps/web/app/components/onboarding/TypingIndicator.tsx`
  - Display animated dots when Ava is "thinking"
  - Show before revealing Ava's messages
  - _Requirements: 1.2_

- [ ] 7.3 Create InputPanel component
  - Create `apps/web/app/components/onboarding/InputPanel.tsx`
  - Support text and tel input types
  - Disable input during card interactions
  - Handle Enter key and send button
  - _Requirements: 2.1, 3.1, 4.1_

- [ ] 7.4 Create ChatOnboarding main component
  - Create `apps/web/app/components/onboarding/ChatOnboarding.tsx`
  - Integrate useChatOnboarding hook
  - Render MessageContainer, InputPanel, TypingIndicator
  - Display Ava avatar and welcome message within 500ms
  - Auto-focus input field on load
  - _Requirements: 1.1, 1.3, 1.4_

- [ ] 7.5 Update ProgressBar to support chat onboarding steps
  - Update `apps/web/app/components/onboarding/ProgressBar.tsx`
  - Add support for chat onboarding steps (phone, schedule, services, integrations, deposits)
  - Make progress indicator sticky/fixed
  - Update to reflect current onboarding step
  - _Requirements: 8.1, 8.2, 8.3_

## 8. Checkpoint - Ensure all tests pass
- Ensure all tests pass, ask the user if questions arise.

## 9. Backend Integration

- [ ] 9.1 Implement phone verification flow
  - Create tRPC procedure for sending verification code (or API endpoint)
  - Create tRPC procedure for verifying code (or API endpoint)
  - Integrate with chat flow in useChatOnboarding hook
  - _Requirements: 2.3, 2.4, 2.5, 2.6_

- [ ] 9.2 Implement schedule persistence
  - Create tRPC procedure to save availability data to tenant
  - Integrate with ScheduleReview card confirmation in useChatOnboarding hook
  - _Requirements: 3.8_

- [ ] 9.3 Implement services persistence
  - Create tRPC procedure to save service data to tenant (may already exist in serviceRouter)
  - Integrate with ServiceReview card confirmation in useChatOnboarding hook
  - _Requirements: 4.8_

- [ ] 9.4 Implement deposit preference persistence
  - Create tRPC procedure to update tenant deposit preference
  - Handle Stripe connection requirement when deposits enabled
  - _Requirements: 6.2, 6.3, 6.4_

- [ ] 9.5 Implement onboarding completion
  - Create tRPC procedure to mark onboarding as finished
  - Implement redirect to tenant dashboard within 3 seconds
  - Display "Taking you to your dashboard..." message
  - _Requirements: 9.1, 9.2, 9.3, 9.4_

## 10. Error Handling

- [ ] 10.1 Implement error handling for validation and parsing
  - Display friendly error messages for invalid input in useChatOnboarding
  - Preserve user's previous input for easy correction
  - Provide specific guidance on expected format
  - _Requirements: 7.1, 7.2, 7.3, 3.5, 4.5_

- [ ] 10.2 Implement network error handling
  - Display retry option on network errors in useChatOnboarding
  - Resume from failed step on retry
  - _Requirements: 7.4, 7.5_

## 11. Page Integration

- [ ] 11.1 Update onboarding page to use ChatOnboarding component
  - Update `apps/web/app/app/[tenant]/onboarding/page.tsx`
  - Replace Trainer component with ChatOnboarding
  - Wire up completion redirect to dashboard
  - Update ProgressBar to use chat onboarding steps
  - _Requirements: 9.3, 9.4_

## 12. Final Checkpoint - Ensure all tests pass
- Ensure all tests pass, ask the user if questions arise.
