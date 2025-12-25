# Implementation Plan

- [x] 1. Set up LLM service infrastructure












  - [x] 1.1 Create LLMService with provider abstraction


    - Implement LLMProvider interface
    - Create GeminiProvider class using @google/genai SDK
    - Create OpenRouterProvider class using OpenAI SDK
    - Implement provider selection logic (OPENROUTER_API_KEY → GOOGLE_GENAI_API_KEY)
    - _Requirements: 11.1, 11.2, 11.3_



  - [x] 1.2 Implement schedule parsing with structured output

    - Add parseSchedule method to both providers
    - Configure Gemini with DaySchedule responseSchema
    - Configure OpenRouter with DaySchedule schema in system prompt
    - Add JSON validation for DaySchedule array structure

    - _Requirements: 3.2, 3.3, 11.4_

  - [x] 1.3 Write property test for schedule parsing schema

    - **Property 6: Schedule parsing requests correct schema**
    - **Validates: Requirements 3.3**



  - [x] 1.4 Implement service parsing with structured output
    - Add parseServices method to both providers
    - Configure Gemini with ServiceItem responseSchema
    - Configure OpenRouter with ServiceItem schema in system prompt
    - Add JSON validation for ServiceItem array structure
    - _Requirements: 4.2, 4.3, 11.5_

  - [x] 1.5 Write property test for service parsing schema
    - **Property 10: Service parsing requests correct schema**
    - **Validates: Requirements 4.3**

  - [x] 1.6 Add error handling for LLM responses
    - Handle malformed JSON responses
    - Validate response structure matches TypeScript interfaces
    - Return user-friendly error messages
    - _Requirements: 11.6, 11.7_

  - [x] 1.7 Write property test for LLM response validation


    - **Property 28: LLM response validation**
    - **Validates: Requirements 11.6**

  - [x] 1.8 Write property test for malformed response handling

    - **Property 29: Malformed LLM response handling**

    - **Validates: Requirements 11.7**

  - [x] 1.9 Add example formats to parsing prompts

    - Include example schedule formats in prompts

    - Include example service formats in prompts
    - _Requirements: 11.8_

  - [x] 1.10 Write property test for prompt examples
    - **Property 30: Parse requests include examples**
    - **Validates: Requirements 11.8**

- [x] 2. Create pretty printer and serialization utilities




  - [x] 2.1 Implement PrettyPrinter class


    - Create formatSchedule method for DaySchedule arrays
    - Create formatServices method for ServiceItem arrays
    - Ensure output is human-readable
    - _Requirements: 12.1, 12.2_

  - [x] 2.2 Implement MessageSerializer class


    - Create serialize method for Message objects
    - Create deserialize method for JSON strings
    - Handle metadata serialization
    - _Requirements: 10.1, 10.2_

  - [x] 2.3 Write property test for message serialization round-trip


    - **Property 27: Message serialization round-trip**
    - **Validates: Requirements 10.3**

  - [x] 2.4 Write property test for schedule format-parse round-trip











    - **Property 31: Schedule format-parse round-trip**
    - **Validates: Requirements 12.3**

  - [x] 2.5 Write property test for service format-parse round-trip









    - **Property 32: Service format-parse round-trip**
    - **Validates: Requirements 12.4**

- [x] 3. Extend database schema and create repositories






  - [x] 3.1 Update Prisma schema

    - Add onboardingCompleted, onboardingCompletedAt to Tenant model
    - Add phoneNumber, phoneVerified, depositEnabled to Tenant model
    - Create OnboardingSession model with messages JSON field
    - Add indexes for performance
    - Run migration
    - _Requirements: 9.2, 2.2, 6.4_


  - [x] 3.2 Create OnboardingRepository

    - Implement saveSession method
    - Implement loadSession method
    - Implement updateStep method
    - Implement markComplete method
    - _Requirements: 9.2_


  - [x] 3.3 Update TenantRepository

    - Add updatePhoneNumber method
    - Add markPhoneVerified method
    - Add updateDepositPreference method
    - Add markOnboardingComplete method
    - _Requirements: 2.2, 2.6, 6.4, 9.2_


  - [x] 3.4 Write unit tests for repository methods

    - Test OnboardingRepository CRUD operations
    - Test TenantRepository update methods
    - _Requirements: 2.2, 6.4, 9.2_

- [x] 4. Implement OnboardingService business logic



  - [x] 4.1 Create OnboardingService class


    - Set up constructor with dependencies (LLMService, repositories)
    - Define state machine transitions
    - _Requirements: 3.2, 4.2_



  - [x] 4.2 Implement phone verification methods
    - Create sendVerificationCode method (stub for now)
    - Create verifyCode method
    - Add phone number normalization logic

    - _Requirements: 2.2, 2.3_


  - [x] 4.3 Write property test for phone normalization
    - **Property 2: Phone number normalization consistency**

    - **Validates: Requirements 2.2**

  - [x] 4.4 Implement schedule parsing and persistence
    - Create parseSchedule method calling LLMService
    - Create saveSchedule method calling AvailabilityRepository

    - Handle parsing errors with user-friendly messages
    - _Requirements: 3.2, 3.5, 3.8_

  - [x] 4.5 Write property test for schedule confirmation persistence

    - **Property 9: Schedule confirmation persists data**
    - **Validates: Requirements 3.8**


  - [x] 4.6 Implement service parsing and persistence
    - Create parseServices method calling LLMService
    - Create saveServices method calling ServiceRepository
    - Handle parsing errors with user-friendly messages
    - _Requirements: 4.2, 4.5, 4.8_


  - [x] 4.7 Write property test for service confirmation persistence

    - **Property 13: Service confirmation persists data**
    - **Validates: Requirements 4.8**


  - [x] 4.8 Implement integration OAuth helpers
    - Create initiateOAuth method for Instagram, Stripe, Google Calendar
    - Create handleOAuthCallback method
    - _Requirements: 5.4_


  - [x] 4.9 Implement deposit logic
    - Create enableDeposits method
    - Check Stripe connection status
    - Update tenant deposit preference

    - _Requirements: 6.2, 6.4_

  - [x] 4.10 Write property test for deposit Stripe dependency

    - **Property 17: Deposit enablement conditional on Stripe**
    - **Validates: Requirements 6.2**


  - [x] 4.11 Implement completion logic
    - Create completeOnboarding method
    - Mark onboarding as finished in database
    - _Requirements: 9.2_


  - [x] 4.12 Write property test for completion persistence


    - **Property 26: Completion marks onboarding finished**
    - **Validates: Requirements 9.2**

- [x] 5. Checkpoint - Ensure all tests pass






  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Build core chat UI components





  - [x] 6.1 Create MessageBubble component
    - Implement message rendering for Ava and user
    - Add timestamp display
    - Add avatar support
    - Style with Tailwind CSS

    - _Requirements: 1.1_

  - [x] 6.2 Create TypingIndicator component

    - Implement animated dots
    - Add smooth fade-in/fade-out
    - _Requirements: 1.2_


  - [x] 6.3 Write property test for typing indicator sequence

    - **Property 1: Typing indicator precedes Ava messages**
    - **Validates: Requirements 1.2**


  - [x] 6.4 Create ProgressIndicator component

    - Display current step and total steps
    - Update on step completion
    - Make sticky during scroll
    - _Requirements: 8.1, 8.2, 8.3_


  - [x] 6.5 Write property test for progress updates

    - **Property 24: Step completion updates progress**
    - **Validates: Requirements 8.2**


  - [x] 6.6 Write property test for progress visibility during scroll

    - **Property 25: Progress indicator remains visible during scroll**
    - **Validates: Requirements 8.3**


  - [x] 6.7 Create ChatInput component

    - Implement text input with auto-focus
    - Add submit on Enter key
    - Preserve input on error
    - _Requirements: 1.4, 7.2_


  - [x] 6.8 Write property test for input preservation on error

    - **Property 20: Error preserves input**
    - **Validates: Requirements 7.2**

- [x] 7. Build interactive card components



  - [x] 7.1 Create ScheduleEditor component


    - Display 7-day week grid
    - Add toggle switches for open/closed
    - Add time pickers for opening/closing times
    - Validate openTime < closeTime
    - Add confirm button
    - _Requirements: 3.4, 3.6, 3.7_


  - [x] 7.2 Write unit tests for ScheduleEditor validation

    - Test time constraint validation
    - Test toggle functionality
    - _Requirements: 3.6, 3.7_


  - [x] 7.3 Create ServiceEditor component

    - Display service list with inline editing
    - Add/remove service buttons
    - Validate price > 0 and durationMinutes > 0
    - Add confirm button
    - _Requirements: 4.4, 4.6, 4.7_



  - [x] 7.4 Write unit tests for ServiceEditor validation
    - Test price validation
    - Test duration validation
    - Test add/remove functionality
    - _Requirements: 4.6, 4.7_


  - [x] 7.5 Create IntegrationCard component

    - Display integration name and description
    - Add connect and skip buttons
    - Handle OAuth flow initiation
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_


  - [x] 7.6 Write property test for OAuth initiation

    - **Property 14: Integration connect initiates OAuth**
    - **Validates: Requirements 5.4**


  - [x] 7.7 Write property test for skip advancement

    - **Property 15: Integration skip advances flow**
    - **Validates: Requirements 5.5**


  - [x] 7.8 Create QuickReplyButtons component

    - Display button options
    - Handle button clicks
    - _Requirements: 6.1_



  - [x] 7.9 Create InteractiveCard wrapper component

    - Route to correct card type based on metadata
    - Handle card confirmation callbacks
    - _Requirements: 3.4, 4.4_

- [-] 8. Implement ChatContainer and state management



  - [x] 8.1 Create ChatContainer component


    - Set up message list state
    - Implement scroll-to-bottom on new messages
    - Add typing indicator state
    - Connect to OnboardingService
    - _Requirements: 1.1, 1.2_


  - [x] 8.2 Implement OnboardingStateMachine hook





    - Define state transitions
    - Handle user input based on current step
    - Trigger Ava responses
    - Manage interactive card display
    - _Requirements: 3.1, 4.1, 5.1, 6.1_

  - [x] 8.3 Add error handling to ChatContainer





    - Display friendly error messages
    - Preserve input on error
    - Show retry options for network errors
    - Resume from failed step on retry
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

  - [x] 8.4 Write property test for error message display















    - **Property 19: Invalid input shows friendly error**
    - **Validates: Requirements 7.1**


  - [x] 8.5 Write property test for validation guidance







    - **Property 21: Validation failure provides guidance**
    - **Validates: Requirements 7.3**


  - [x] 8.6 Write property test for network error retry








    - **Property 22: Network error shows retry**
    - **Validates: Requirements 7.4**

  - [x] 8.7 Write property test for retry state recovery




    - **Property 23: Retry resumes from failed step**
    - **Validates: Requirements 7.5**

  - [x] 8.8 Add session persistence









    - Save messages to OnboardingSession after each step
    - Load session on component mount
    - Restore state on page reload
    - _Requirements: 10.1, 10.2_

  - [x] 8.9 Fix ServiceEditor default values for better UX










    - Update default service price from 0 to a valid positive value (e.g., 1 or derive from MIN_SERVICE_PRICE constant)
    - Ensure all default values pass validation requirements
    - **Property 13a: Default service values pass validation**
    - **Validates: Requirements 4.8**

- [ ] 9. Create onboarding page and routing
  - [ ] 9.1 Create ChatOnboardingPage component
    - Wrap ChatContainer with authentication check
    - Add React Error Boundary
    - Handle loading states
    - _Requirements: 1.1_

  - [ ] 9.2 Add API routes for backend operations
    - Create /api/onboarding/parse-schedule endpoint
    - Create /api/onboarding/parse-services endpoint
    - Create /api/onboarding/verify-phone endpoint
    - Create /api/onboarding/complete endpoint
    - Add rate limiting to phone verification
    - _Requirements: 2.3, 3.2, 4.2, 9.2_

  - [ ] 9.3 Implement phone verification flow
    - Integrate with SMS service (stub for now)
    - Create verification code input card
    - Handle incorrect code retry
    - Display confirmation on success
    - _Requirements: 2.3, 2.4, 2.5, 2.6_

  - [ ] 9.4 Write property test for valid phone triggers verification
    - **Property 3: Valid phone triggers verification**
    - **Validates: Requirements 2.3**

  - [ ] 9.5 Write property test for incorrect code retry
    - **Property 4: Incorrect verification codes allow retry**
    - **Validates: Requirements 2.5**

  - [ ] 9.6 Write property test for successful verification confirmation
    - **Property 5: Successful verification shows confirmation**
    - **Validates: Requirements 2.6**

  - [ ] 9.7 Implement schedule flow
    - Display Ava's schedule prompt
    - Accept natural language input
    - Call parse API
    - Display ScheduleEditor card on success
    - Handle parsing errors
    - Persist on confirmation
    - _Requirements: 3.1, 3.2, 3.4, 3.5, 3.8_

  - [ ] 9.8 Write property test for schedule parsing success
    - **Property 7: Successful schedule parsing displays card**
    - **Validates: Requirements 3.4**

  - [ ] 9.9 Write property test for schedule parsing failure
    - **Property 8: Failed schedule parsing prompts rephrase**
    - **Validates: Requirements 3.5**

  - [ ] 9.10 Implement service flow
    - Display Ava's service prompt
    - Accept natural language input
    - Call parse API
    - Display ServiceEditor card on success
    - Handle parsing errors
    - Persist on confirmation
    - _Requirements: 4.1, 4.2, 4.4, 4.5, 4.8_

  - [ ] 9.11 Write property test for service parsing success
    - **Property 11: Successful service parsing displays card**
    - **Validates: Requirements 4.4**

  - [ ] 9.12 Write property test for service parsing failure
    - **Property 12: Failed service parsing prompts rephrase**
    - **Validates: Requirements 4.5**

  - [ ] 9.13 Implement integration flow
    - Display IntegrationCard for Instagram
    - Display IntegrationCard for Stripe
    - Display IntegrationCard for Google Calendar
    - Handle connect and skip actions
    - Display success confirmation
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

  - [ ] 9.14 Write property test for integration success confirmation
    - **Property 16: Successful integration shows confirmation**
    - **Validates: Requirements 5.6**

  - [ ] 9.15 Implement deposit flow
    - Display QuickReplyButtons for Yes/Skip
    - Check Stripe connection on Yes
    - Prompt for Stripe if not connected
    - Update deposit preference
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [ ] 9.16 Write property test for deposit preference persistence
    - **Property 18: Deposit preference persists**
    - **Validates: Requirements 6.4**

  - [ ] 9.17 Implement completion and redirect
    - Display Ava's completion message
    - Mark onboarding complete in database
    - Display "Taking you to your dashboard..." message
    - Redirect to tenant dashboard within 3 seconds
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

- [ ] 10. Add accessibility and polish
  - [ ] 10.1 Add ARIA labels and keyboard navigation
    - Add aria-label to all interactive elements
    - Ensure Tab key navigation works
    - Add aria-live regions for new messages
    - Manage focus after card confirmation
    - _Requirements: 1.4_

  - [ ] 10.2 Ensure WCAG AA color contrast compliance
    - Check all text meets contrast requirements
    - Test with accessibility tools
    - _Requirements: 1.1_

  - [ ] 10.3 Write accessibility tests
    - Test keyboard navigation
    - Test screen reader announcements
    - _Requirements: 1.4_

- [ ] 11. Performance optimization
  - [ ] 11.1 Add React.memo to MessageBubble
    - Prevent unnecessary re-renders
    - _Requirements: 1.1_

  - [ ] 11.2 Add message list virtualization if needed
    - Implement if message history exceeds 50 messages
    - _Requirements: 1.1_

  - [ ] 11.3 Add LLM timeout handling
    - Set 10-second timeout for LLM requests
    - Display error message on timeout
    - _Requirements: 3.2, 4.2_

  - [ ] 11.4 Add database retry logic
    - Implement exponential backoff for save operations
    - Display error after 3 failed attempts
    - _Requirements: 3.8, 4.8_

- [ ] 12. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.
