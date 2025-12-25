# Implementation Plan: Stripe Integration

## Overview

This implementation plan breaks down the Stripe integration into incremental tasks. Each task builds on previous work, ensuring no orphaned code. The implementation follows the existing monorepo architecture with business logic in `packages/features` exposed via tRPC routers.

## Tasks

- [ ] 1. Database schema and types setup
  - [ ] 1.1 Add Stripe fields to Tenant model and create Payment, BusinessPlan, BusinessSubscription models
    - Add stripeConnectAccountId, stripeConnectStatus, stripeCustomerId, platformSubscriptionId, platformSubscriptionStatus, platformPlan to Tenant
    - Add cancellation policy fields to Tenant (nonRefundableCancellationWindow, depositsAlwaysRefundable, refundableAfterBookingWindow)
    - Create Payment model with PaymentStatus and PaymentType enums
    - Create PaymentRefund model with RefundStatus enum
    - Create IdempotencyLog model for idempotency tracking
    - Create BusinessPlan model
    - Create BusinessSubscription model
    - Add relation from Booking to Payment
    - Run migration
    - _Requirements: 1.5, 2.3, 3.2, 5.1_

  - [ ] 1.2 Create TypeScript types for Stripe integration
    - Create `packages/features/src/stripe/types.ts` with all interfaces from design
    - Include ConnectedAccountResult, ConnectedAccountStatus, PaymentIntentResult, RefundInput, RefundResult
    - Include CreateBookingPaymentInput, CreateDepositPaymentInput
    - Include PlatformSubscriptionStatus, BusinessPlan, BusinessSubscription interfaces
    - Include CancellationPolicy interface
    - Include error types (StripeConnectError, PaymentError, SubscriptionError)
    - Export types from feature index
    - _Requirements: All_

- [ ] 2. Stripe Connect Service implementation
  - [ ] 2.1 Create StripeConnectRepository
    - Create `packages/features/src/stripe/StripeConnectRepository.ts`
    - Implement methods: updateTenantStripeAccount, getTenantStripeAccount
    - Use `select` instead of `include` for Prisma queries
    - _Requirements: 1.5_

  - [ ] 2.2 Create StripeConnectService
    - Create `packages/features/src/stripe/StripeConnectService.ts`
    - Implement createConnectedAccount using Stripe SDK
    - Implement createAccountLink for onboarding continuation
    - Implement createDashboardLink for Express Dashboard access
    - Implement getAccountStatus
    - Implement handleAccountUpdate for webhook processing
    - _Requirements: 1.1, 1.2, 1.3_

  - [ ]* 2.3 Write property tests for StripeConnectService
    - **Property 1: Connected Account Creation**
    - **Property 2: Webhook Account Status Update**
    - **Property 3: Account Status Accuracy**
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.5**

- [ ] 3. Payment Service implementation
  - [ ] 3.1 Create PaymentRepository
    - Create `packages/features/src/stripe/PaymentRepository.ts`
    - Implement methods: create, findById, findByBookingId, updateStatus, updateRefundedAmount
    - Use `select` instead of `include` for Prisma queries
    - _Requirements: 2.3, 7.3_

  - [ ] 3.2 Create PaymentService core methods
    - Create `packages/features/src/stripe/PaymentService.ts`
    - Implement createBookingPayment with destination charges and application fees
    - Implement validation for connected account requirement
    - Implement calculatePlatformFee helper
    - Implement idempotency key generation and checking
    - Follow two-phase commit pattern from design
    - _Requirements: 1.4, 2.1, 2.2, 2.5_

  - [ ] 3.3 Implement deposit payment logic
    - Add createDepositPayment method
    - Add collectRemainingBalance method
    - Implement deposit amount calculation based on service configuration
    - _Requirements: 3.1, 3.2, 3.3_

  - [ ] 3.4 Implement refund processing
    - Add processRefund method supporting full and partial refunds
    - Add handleDepositRefund for cancelled bookings
    - Implement isDepositRefundable based on CancellationPolicy
    - _Requirements: 3.4, 7.1, 7.2, 7.3, 7.5_

  - [ ] 3.5 Implement payment webhook handlers
    - Add handlePaymentSuccess method
    - Add handlePaymentFailure method
    - Update booking and payment records on webhook events
    - _Requirements: 2.3, 2.4, 6.2, 6.3_

  - [ ]* 3.6 Write property tests for PaymentService
    - **Property 4: Payment Blocked Without Connected Account**
    - **Property 5: Payment Intent Creation with Destination and Fees**
    - **Property 6: Payment Success Updates Booking**
    - **Property 7: Payment Failure Error Handling**
    - **Property 8: Deposit Amount for Deposit-Required Services**
    - **Property 9: Remaining Balance Calculation**
    - **Property 10: Deposit Refund on Cancellation**
    - **Property 18: Refund Creation and Processing**
    - **Property 19: Partial Refund Amount**
    - **Validates: Requirements 1.4, 2.1-2.5, 3.1-3.4, 6.2, 6.3, 7.1-7.5**

- [ ] 4. Checkpoint - Core payment functionality
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Platform Subscription Service implementation
  - [ ] 5.1 Create PlatformSubscriptionRepository
    - Create `packages/features/src/stripe/PlatformSubscriptionRepository.ts`
    - Implement methods for tenant subscription data management
    - Use `select` instead of `include` for Prisma queries
    - _Requirements: 4.2, 4.3_

  - [ ] 5.2 Create PlatformSubscriptionService
    - Create `packages/features/src/stripe/PlatformSubscriptionService.ts`
    - Implement createCustomer for tenant Stripe customer creation
    - Implement createSubscription with trial support
    - Implement cancelSubscription with cancelAtPeriodEnd option
    - Implement updateSubscription for plan changes
    - Implement getSubscriptionStatus
    - _Requirements: 4.2, 4.3, 4.6_

  - [ ] 5.3 Implement subscription webhook handlers
    - Add handleSubscriptionUpdate method
    - Add handleInvoicePaid method
    - Add handleInvoicePaymentFailed method
    - Update tenant subscription status on events
    - _Requirements: 4.4, 4.5, 6.5_

  - [ ]* 5.4 Write property tests for PlatformSubscriptionService
    - **Property 11: Platform Subscription Creation**
    - **Property 12: Subscription Status on Payment Events**
    - **Property 13: Subscription Cancellation**
    - **Validates: Requirements 4.2-4.6, 6.5**

- [ ] 6. Business Subscription Service implementation
  - [ ] 6.1 Create BusinessSubscriptionRepository
    - Create `packages/features/src/stripe/BusinessSubscriptionRepository.ts`
    - Implement methods for business plans and client subscriptions
    - Use `select` instead of `include` for Prisma queries
    - _Requirements: 5.1_

  - [ ] 6.2 Create BusinessSubscriptionService plan management
    - Create `packages/features/src/stripe/BusinessSubscriptionService.ts`
    - Implement createPlan with Stripe Product/Price creation
    - Implement updatePlan
    - Implement archivePlan (soft delete)
    - _Requirements: 5.1_

  - [ ] 6.3 Implement client subscription management
    - Add subscribeClient with connected account destination and application fee percent
    - Add cancelClientSubscription
    - Add getClientSubscriptions
    - _Requirements: 5.2, 5.5, 5.6_

  - [ ] 6.4 Implement business subscription webhook handlers
    - Add handlers for client subscription payment events
    - Update subscription status and access
    - _Requirements: 5.3, 5.4_

  - [ ]* 6.5 Write property tests for BusinessSubscriptionService
    - **Property 14: Business Plan Persistence**
    - **Property 15: Business Subscription with Connected Account**
    - **Property 16: Business Subscription Status Updates**
    - **Validates: Requirements 5.1-5.6**

- [ ] 7. Webhook Service implementation
  - [ ] 7.1 Create WebhookService
    - Create `packages/features/src/stripe/WebhookService.ts`
    - Implement verifyAndParse with signature verification
    - Implement handleEvent with event routing to appropriate handlers
    - Implement idempotency check to prevent duplicate processing
    - Support all SUPPORTED_STRIPE_EVENTS from design
    - _Requirements: 6.1, 6.6_

  - [ ]* 7.2 Write property tests for WebhookService
    - **Property 17: Webhook Signature Verification**
    - **Validates: Requirements 6.1**

- [ ] 8. Checkpoint - All services complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. tRPC Router implementation
  - [ ] 9.1 Create Stripe Connect router
    - Create `packages/trpc/src/server/routers/stripeConnectRouter.ts`
    - Add procedures: initiateOnboarding, getAccountStatus, getDashboardLink
    - Add proper authentication and tenant authorization
    - Use TRPCError for errors (not ErrorWithCode)
    - _Requirements: 1.1, 1.3_

  - [ ] 9.2 Create Payment router
    - Create `packages/trpc/src/server/routers/paymentRouter.ts`
    - Add procedures: createPaymentIntent, getPaymentStatus, processRefund
    - Add proper authentication and authorization
    - Use TRPCError for errors
    - _Requirements: 2.1, 7.1, 8.5_

  - [ ] 9.3 Create Platform Subscription router
    - Create `packages/trpc/src/server/routers/platformSubscriptionRouter.ts`
    - Add procedures: getPlans, subscribe, cancel, updatePlan, getStatus
    - Add proper authentication
    - Use TRPCError for errors
    - _Requirements: 4.1, 4.3, 4.6_

  - [ ] 9.4 Create Business Subscription router
    - Create `packages/trpc/src/server/routers/businessSubscriptionRouter.ts`
    - Add procedures: createPlan, updatePlan, archivePlan, subscribeClient, cancelSubscription, getSubscriptions
    - Add proper tenant authorization
    - Use TRPCError for errors
    - _Requirements: 5.1, 5.2, 5.5_

  - [ ] 9.5 Wire routers to main app router
    - Add new routers to `packages/trpc/src/server/routers/index.ts`
    - Export from trpc package
    - _Requirements: All_

- [ ] 10. REST API Webhook endpoint
  - [ ] 10.1 Create webhook endpoint
    - Create `apps/web/pages/api/webhooks/stripe.ts`
    - Implement raw body parsing for signature verification
    - Route to WebhookService
    - Return appropriate status codes
    - _Requirements: 6.1, 6.6_

  - [ ]* 10.2 Write property tests for webhook endpoint authorization
    - **Property 21: Payment Endpoint Authorization**
    - **Validates: Requirements 8.5**

- [ ] 11. Security and data validation
  - [ ] 11.1 Implement payment data security measures
    - Ensure Payment model only stores safe references (Payment Intent IDs, last 4 digits)
    - Add validation to prevent storing sensitive card data
    - Review all payment-related queries for data exposure
    - _Requirements: 8.2, 8.3_

  - [ ]* 11.2 Write property tests for data security
    - **Property 20: Payment Data Security**
    - **Validates: Requirements 8.2, 8.3**

- [ ] 12. Feature package exports and integration
  - [ ] 12.1 Create stripe feature index
    - Create `packages/features/src/stripe/index.ts`
    - Export all services, repositories, and types
    - Update `packages/features/src/index.ts` to include stripe exports
    - _Requirements: All_

  - [ ] 12.2 Update BookingService integration
    - Modify BookingService to integrate with PaymentService for payment-required bookings
    - Add deposit handling to booking creation flow
    - _Requirements: 2.1, 3.1_

- [ ] 13. Final checkpoint
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties
- Unit tests validate specific examples and edge cases
- All Stripe API calls should be mocked in tests
- Use `fast-check` for property-based testing
- Use `select` instead of `include` in Prisma queries per workspace rules
- Use `ErrorWithCode` in services/repositories, `TRPCError` only in tRPC routers
