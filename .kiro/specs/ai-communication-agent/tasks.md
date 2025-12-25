# Implementation Plan: AI Communication Agent

## Overview

This implementation plan breaks down the AI communication agent into incremental tasks. Each task builds on previous work, starting with core infrastructure and progressing to channel integrations and AI capabilities. The plan prioritizes getting a working end-to-end flow early, then expanding functionality.

## Tasks

- [ ] 1. Database Schema and Core Types
  - [ ] 1.1 Add new database models to Prisma schema
    - Add Conversation, Message, ChannelConnection, CustomerIdentifier models
    - Add ConversationStatus and MessageRole enums
    - Add relations to existing Tenant and User models
    - Run migration
    - _Requirements: 2.1, 2.4, 11.5_

  - [ ] 1.2 Create TypeScript types for communication domain
    - Create `packages/features/src/communication/types.ts`
    - Define ChannelMessage, ConversationContext, CustomerProfile interfaces
    - Define ChannelAdapter, MessageQueueService interfaces
    - _Requirements: 1.3_

- [ ] 2. Conversation Context Management
  - [ ] 2.1 Implement ConversationRepository
    - Create `packages/features/src/communication/context/ConversationRepository.ts`
    - Implement CRUD operations with tenant isolation
    - Implement message history retrieval with limits
    - _Requirements: 2.1, 9.2_

  - [ ] 2.2 Implement ConversationContextService
    - Create `packages/features/src/communication/context/ConversationContextService.ts`
    - Implement getOrCreate with Redis caching
    - Implement addMessage with size limit enforcement (20 messages, 24 hours)
    - Implement expiration logic
    - _Requirements: 2.1, 2.2, 2.3_

  - [ ] 2.3 Write property tests for conversation context
    - **Property 4: Conversation Context Round-Trip**
    - **Property 5: Conversation Context Size Limits**
    - **Property 6: Conversation Expiration Preserves Customer Profile**
    - **Validates: Requirements 2.1, 2.2, 2.3**

- [ ] 3. Customer Identity Resolution
  - [ ] 3.1 Implement CustomerIdentityRepository
    - Create `packages/features/src/communication/identity/CustomerIdentityRepository.ts`
    - Implement identifier lookup by channel type
    - Implement identifier linking
    - _Requirements: 11.1, 11.2_

  - [ ] 3.2 Implement CustomerIdentityService
    - Create `packages/features/src/communication/identity/CustomerIdentityService.ts`
    - Implement resolveIdentity for Instagram handles and phone numbers
    - Implement getCustomerProfile with booking history
    - Implement linkIdentifier for cross-channel linking
    - _Requirements: 11.1, 11.2, 11.3, 11.5_

  - [ ] 3.3 Write property tests for identity resolution
    - **Property 7: Cross-Channel Context for Identified Customers**
    - **Property 20: Identity Resolution Consistency**
    - **Validates: Requirements 2.4, 11.1, 11.2, 11.3, 11.5**

- [ ] 4. Checkpoint - Core Data Layer
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Channel Adapters
  - [ ] 5.1 Create base ChannelAdapter interface and utilities
    - Create `packages/features/src/communication/adapters/types.ts`
    - Create `packages/features/src/communication/adapters/utils.ts`
    - Implement signature validation utilities
    - Implement retry utility with exponential backoff
    - _Requirements: 1.4, 1.6_

  - [ ] 5.2 Implement InstagramAdapter
    - Create `packages/features/src/communication/adapters/InstagramAdapter.ts`
    - Implement parseWebhook for Instagram DM webhooks
    - Implement sendMessage via Instagram Graph API
    - Implement validateSignature for webhook verification
    - _Requirements: 1.1, 4.1, 4.5_

  - [ ] 5.3 Implement SMSAdapter (Twilio)
    - Create `packages/features/src/communication/adapters/SMSAdapter.ts`
    - Implement parseWebhook for Twilio webhooks
    - Implement sendMessage via Twilio API
    - Implement validateSignature for webhook verification
    - _Requirements: 1.2, 4.1, 4.6_

  - [ ] 5.4 Write property tests for channel adapters
    - **Property 1: Channel Message Parsing Produces Valid Normalized Messages**
    - **Property 2: Webhook Signature Validation**
    - **Property 3: Retry Logic Follows Exponential Backoff**
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.6**

- [ ] 6. Message Queue Infrastructure
  - [ ] 6.1 Set up BullMQ queue configuration
    - Create `packages/features/src/communication/queue/config.ts`
    - Configure queue with Redis connection
    - Set up job options (retries, backoff, priority)
    - _Requirements: 1.5, 5.1_

  - [ ] 6.2 Implement MessageQueueService
    - Create `packages/features/src/communication/queue/MessageQueueService.ts`
    - Implement enqueue with priority support
    - Implement process with worker registration
    - Implement getQueueStats for monitoring
    - _Requirements: 1.5, 8.5_

- [ ] 7. Checkpoint - Channel Infrastructure
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. OpenRouter Integration
  - [ ] 8.1 Implement OpenRouterClient
    - Create `packages/features/src/communication/ai/openrouter/OpenRouterClient.ts`
    - Implement chat method for completions
    - Implement chatStream for streaming responses
    - Add rate limiting per tenant
    - Add circuit breaker for API failures
    - _Requirements: 3.1, 3.4, 3.6, 3.7, 5.5_

  - [ ] 8.2 Implement rate limiter
    - Create `packages/features/src/communication/ai/RateLimiter.ts`
    - Implement token bucket algorithm
    - Support per-tenant rate limits
    - Expose metrics for monitoring
    - _Requirements: 3.6, 8.4_

  - [ ] 8.3 Write property tests for OpenRouter client
    - **Property 10: Rate Limiting Enforcement**
    - **Property 13: Circuit Breaker State Transitions**
    - **Validates: Requirements 3.6, 4.5, 5.5**

- [ ] 9. Prompt Management
  - [ ] 9.1 Implement PromptManager
    - Create `packages/features/src/communication/prompts/PromptManager.ts`
    - Implement buildSystemPrompt with tenant config
    - Implement buildContextPrompt with customer and booking context
    - Define tool definitions for booking operations
    - _Requirements: 3.2, 6.1, 6.4, 12.2_

  - [ ] 9.2 Implement context assembly
    - Create `packages/features/src/communication/prompts/ContextAssembler.ts`
    - Assemble customer profile, booking history, services
    - Include upcoming bookings and relevant past interactions
    - Format for LLM consumption
    - _Requirements: 11.6, 11.7, 12.1, 12.6_

  - [ ] 9.3 Write property tests for prompt management
    - **Property 8: System Prompt Includes Tenant Configuration**
    - **Property 21: Context Assembly Completeness**
    - **Property 22: Conversation Continuity**
    - **Validates: Requirements 3.2, 6.1, 6.4, 11.6, 11.7, 12.1, 12.2, 12.6, 12.7**

- [ ] 10. Checkpoint - AI Infrastructure
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 11. Tool Execution for Bookings
  - [ ] 11.1 Implement ToolExecutor
    - Create `packages/features/src/communication/tools/ToolExecutor.ts`
    - Implement executeBookingCreate using BookingService
    - Implement executeBookingCancel using BookingService
    - Implement executeBookingReschedule using BookingService
    - Implement executeAvailabilityCheck using AvailabilityService
    - Implement executeServiceList using ServiceService
    - _Requirements: 10.1, 10.2, 10.3, 10.4_

  - [ ] 11.2 Write property tests for tool execution
    - **Property 19: Booking Operations Integrity**
    - **Validates: Requirements 10.1, 10.2, 10.3, 10.4**

- [ ] 12. Communication Agent Core
  - [ ] 12.1 Implement CommunicationAgent
    - Create `packages/features/src/communication/CommunicationAgent.ts`
    - Orchestrate message processing flow
    - Integrate context, identity, AI, and tools
    - Handle response generation and delivery
    - _Requirements: 3.1, 4.1, 12.5_

  - [ ] 12.2 Implement response validation
    - Create `packages/features/src/communication/validation/ResponseValidator.ts`
    - Validate LLM responses for safety
    - Filter inappropriate content
    - _Requirements: 3.3_

  - [ ] 12.3 Implement human handoff logic
    - Add confidence scoring to responses
    - Trigger handoff offer when confidence is low
    - _Requirements: 12.8_

  - [ ] 12.4 Write property tests for communication agent
    - **Property 9: Response Validation Filters Inappropriate Content**
    - **Property 11: Response Channel Matching**
    - **Property 23: Human Handoff Trigger**
    - **Validates: Requirements 3.3, 4.1, 12.8**

- [ ] 13. Message Worker
  - [ ] 13.1 Implement MessageWorker
    - Create `packages/features/src/communication/worker/MessageWorker.ts`
    - Process messages from queue
    - Coordinate with CommunicationAgent
    - Handle errors and retries
    - Emit metrics and logs with correlation IDs
    - _Requirements: 5.2, 8.1, 8.2_

  - [ ] 13.2 Write property tests for observability
    - **Property 24: Observability Metrics Emission**
    - **Validates: Requirements 8.1, 8.2**

- [ ] 14. Checkpoint - Core Agent Complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 15. API Routes and Webhooks
  - [ ] 15.1 Create Instagram webhook endpoint
    - Create `apps/web/pages/api/webhooks/instagram.ts`
    - Handle webhook verification challenge
    - Parse and enqueue incoming messages
    - Validate signatures
    - _Requirements: 1.1, 1.6_

  - [ ] 15.2 Create SMS webhook endpoint
    - Create `apps/web/pages/api/webhooks/sms.ts`
    - Handle Twilio webhook format
    - Parse and enqueue incoming messages
    - Validate signatures
    - _Requirements: 1.2, 1.6_

  - [ ] 15.3 Create tenant configuration API
    - Create tRPC router for AI configuration
    - Endpoints for system prompt, tone, business hours
    - Endpoints for channel connection management
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [ ] 16. Channel-Specific Formatting
  - [ ] 16.1 Implement message formatters
    - Create `packages/features/src/communication/formatters/SMSFormatter.ts`
    - Create `packages/features/src/communication/formatters/InstagramFormatter.ts`
    - Handle character limits, message segmentation
    - Format time slots appropriately per channel
    - _Requirements: 4.2, 10.8_

  - [ ] 16.2 Write property tests for formatters
    - **Property 12: Channel-Specific Formatting**
    - **Validates: Requirements 4.2, 10.8**

- [ ] 17. Security and Compliance
  - [ ] 17.1 Implement input sanitization
    - Create `packages/features/src/communication/security/Sanitizer.ts`
    - Sanitize incoming message content
    - Prevent XSS and injection attacks
    - _Requirements: 9.4_

  - [ ] 17.2 Implement data retention
    - Create `packages/features/src/communication/retention/RetentionService.ts`
    - Apply tenant-specific retention policies
    - Schedule cleanup jobs
    - _Requirements: 9.3_

  - [ ] 17.3 Write property tests for security
    - **Property 16: Tenant Data Isolation**
    - **Property 17: Data Retention Policy Enforcement**
    - **Property 18: Input Sanitization**
    - **Validates: Requirements 9.2, 9.3, 9.4**

- [ ] 18. Business Hours and Configuration
  - [ ] 18.1 Implement business hours logic
    - Create `packages/features/src/communication/config/BusinessHours.ts`
    - Determine if current time is within business hours
    - Handle timezone conversions
    - Return out-of-hours messages when applicable
    - _Requirements: 6.5_

  - [ ] 18.2 Implement configuration propagation
    - Ensure new conversations use latest tenant config
    - Cache invalidation on config changes
    - _Requirements: 6.6_

  - [ ] 18.3 Write property tests for configuration
    - **Property 14: Business Hours Determination**
    - **Property 15: Configuration Propagation to New Conversations**
    - **Validates: Requirements 6.5, 6.6**

- [ ] 19. Final Checkpoint - Full Integration
  - Ensure all tests pass, ask the user if questions arise.
  - Verify end-to-end message flow works
  - Test booking operations through chat

## Notes

- All tasks including property tests are required for comprehensive coverage
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties
- Unit tests validate specific examples and edge cases
- Voice/phone call support (Requirement 7) is deferred to a future phase
