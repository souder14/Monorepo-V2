# Design Document: Stripe Integration

## Overview

This design document outlines the architecture for integrating Stripe into the booking platform. The integration uses Stripe Connect with Express accounts for tenant payment processing, destination charges with application fees for platform revenue, and Stripe Subscriptions for both platform and business subscription management.

The design follows the existing monorepo architecture pattern where business logic lives in `packages/features` and is exposed via tRPC routers and REST API endpoints.

## Architecture

### High-Level Flow

```mermaid
flowchart TB
    subgraph Client["Client Browser"]
        UI[React UI]
        SE[Stripe Elements]
    end
    
    subgraph Platform["Platform (Next.js)"]
        API[tRPC/REST API]
        PS[PaymentService]
        SS[SubscriptionService]
        WH[WebhookHandler]
    end
    
    subgraph Stripe["Stripe"]
        SC[Stripe Connect]
        SP[Stripe Payments]
        SUB[Stripe Subscriptions]
        WHE[Webhooks]
    end
    
    subgraph Database["PostgreSQL"]
        T[Tenants]
        P[Payments]
        S[Subscriptions]
    end
    
    UI --> SE
    SE --> SP
    UI --> API
    API --> PS
    API --> SS
    PS --> SC
    PS --> SP
    SS --> SUB
    WHE --> WH
    WH --> PS
    WH --> SS
    PS --> P
    SS --> S
    PS --> T
```

### Charge Type Selection

The platform uses **Destination Charges** with application fees because:
- Payments appear on the platform's Stripe account (better for support/disputes)
- Platform collects fees automatically via `application_fee_amount`
- Funds transfer immediately to connected accounts
- Platform handles Stripe fees, simplifying tenant experience

## Components and Interfaces

### 1. StripeConnectService

Handles Stripe Connect account lifecycle for tenants.

```typescript
interface IStripeConnectService {
  // Create Express connected account for tenant
  createConnectedAccount(tenantId: string): Promise<ConnectedAccountResult>;
  
  // Generate onboarding link for incomplete accounts
  createAccountLink(tenantId: string, returnUrl: string, refreshUrl: string): Promise<string>;
  
  // Generate Express Dashboard login link
  createDashboardLink(tenantId: string): Promise<string>;
  
  // Check if account is fully onboarded
  getAccountStatus(tenantId: string): Promise<ConnectedAccountStatus>;
  
  // Handle account.updated webhook
  handleAccountUpdate(accountId: string, data: Stripe.Account): Promise<void>;
}

interface ConnectedAccountResult {
  accountId: string;
  onboardingUrl: string;
}

interface ConnectedAccountStatus {
  accountId: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  requirements: string[];
}
```

### 2. PaymentService

Handles payment processing for bookings and deposits.

```typescript
interface IPaymentService {
  // Create payment intent for booking
  createBookingPayment(input: CreateBookingPaymentInput): Promise<PaymentIntentResult>;

  // Create payment intent for deposit only
  createDepositPayment(input: CreateDepositPaymentInput): Promise<PaymentIntentResult>;

  // Collect remaining balance after deposit
  collectRemainingBalance(bookingId: string, tenantId: string): Promise<PaymentIntentResult>;

  // Process refund
  processRefund(input: RefundInput): Promise<RefundResult>;

  // Handle payment webhooks
  handlePaymentSuccess(paymentIntentId: string): Promise<void>;
  handlePaymentFailure(paymentIntentId: string, error: string): Promise<void>;
}

/**
 * Idempotency Key Generation Strategy
 *
 * All payment and refund operations support idempotency to handle retries safely:
 *
 * 1. Client-Supplied Keys: Clients MAY provide an idempotencyKey in the request
 * 2. Server-Side Fallback: If no client key is provided, generate a stable key from:
 *    - Hash of (operation + bookingId + tenantId + amount) for payments
 *    - Hash of (refund + paymentId + amount + [optional reason]) for refunds
 *
 * Deduplication Behavior:
 * - If an idempotencyKey is reused within the TTL window, return the cached original result
 * - The returned PaymentIntentResult or RefundResult includes the original operation IDs
 * - No new Stripe API call is made; the cached response is returned immediately
 *
 * TTL Configuration:
 * - Idempotency keys are stored for 48 hours (Stripe's maximum replay window)
 * - After TTL expires, keys are eligible for cleanup; a reused key after expiry creates a new operation
 *
 * Persistence:
 * - IdempotencyKey is stored on the Payment/PaymentRefund record (idempotencyKey column)
 * - A separate IdempotencyLog table tracks key → result mappings for lookup
 */

interface CreateBookingPaymentInput {
  bookingId: string;
  tenantId: string;
  amount: number; // in cents
  currency: string;
  customerId?: string;
  metadata?: Record<string, string>;
  idempotencyKey?: string; // Optional client-supplied idempotency key
}

// CreateDepositPaymentInput extends CreateBookingPaymentInput
// All fields are required unless marked optional
interface CreateDepositPaymentInput {
  bookingId: string;
  tenantId: string;
  amount: number; // in cents - should equal the service's depositAmount
  currency: string;
  customerId?: string;
  metadata?: Record<string, string>;
  idempotencyKey?: string; // Optional client-supplied idempotency key
}

interface PaymentIntentResult {
  clientSecret: string;
  paymentIntentId: string;
  amount: number;
  status: string;
}

interface RefundInput {
  paymentId: string;
  tenantId: string;
  amount?: number; // partial refund, omit for full
  reason?: string;
  idempotencyKey?: string; // Optional client-supplied idempotency key
}

interface RefundResult {
  refundId: string;
  amount: number;
  status: string;
}
```

### Transaction Handling Strategy

#### Challenge: External API Calls Within Database Transactions

Stripe API calls cannot be enclosed in database transactions because:
1. Network calls have unpredictable latency and may time out
2. Holding a DB transaction open during an HTTP call can cause connection pool exhaustion
3. Stripe's own idempotency guarantees span multiple requests, not a single DB transaction
4. Rollback after a successful Stripe call would leave orphaned Stripe resources

#### Solution: Two-Phase Commit with Webhook Reconciliation

**Phase 1: Local Record Creation (Inside DB Transaction)**
```typescript
async function createBookingPayment(input: CreateBookingPaymentInput): Promise<PaymentIntentResult> {
  // Generate or use client-provided idempotency key
  const idempotencyKey = input.idempotencyKey ?? generateIdempotencyKey({
    operation: 'payment_intent',
    bookingId: input.bookingId,
    tenantId: input.tenantId,
    amount: input.amount,
  });

  // Check idempotency log first
  const existingResult = await idempotencyLog.get(idempotencyKey);
  if (existingResult && !existingResult.isExpired()) {
    return existingResult.responseJson as PaymentIntentResult;
  }

  // Phase 1: Create pending payment record in DB transaction
  let paymentId: string;
  await db.$transaction(async (tx) => {
    // Create Payment record with status 'pending'
    const payment = await tx.payment.create({
      data: {
        tenantId: input.tenantId,
        bookingId: input.bookingId,
        amount: input.amount,
        currency: input.currency,
        status: 'pending',
        type: input.type ?? 'full_payment',
        idempotencyKey,
      },
    });
    paymentId = payment.id;
  });

  // Phase 2: Call Stripe API (outside transaction)
  let stripeResult;
  try {
    stripeResult = await stripe.paymentIntents.create({
      amount: input.amount,
      currency: input.currency,
      customer: input.customerId,
      transfer_data: {
        destination: tenant.connectedAccountId,
      },
      application_fee_amount: calculatePlatformFee(input.amount),
      metadata: {
        paymentId,
        bookingId: input.bookingId,
        tenantId: input.tenantId,
      },
    }, {
      idempotencyKey, // Critical for Stripe-level idempotency
    });
  } catch (stripeError) {
    // Cleanup: Mark payment as failed
    await db.payment.update({
      where: { id: paymentId },
      data: { status: 'failed' },
    });
    throw stripeError;
  }

  // Phase 3: Update payment record and booking (in new transaction)
  await db.$transaction(async (tx) => {
    // Update Payment with Stripe data and mark as processing
    await tx.payment.update({
      where: { id: paymentId },
      data: {
        stripePaymentIntentId: stripeResult.id,
        status: stripeResult.status,
      },
    });

    // Update Booking payment status
    await tx.booking.update({
      where: { id: input.bookingId },
      data: {
        paymentStatus: 'pending_payment',
        paymentId: paymentId,
      },
    });

    // Store in idempotency log with 48-hour TTL
    await tx.idempotencyLog.create({
      data: {
        idempotencyKey,
        operationType: 'payment_intent',
        requestId: stripeResult.id,
        responseJson: {
          clientSecret: stripeResult.client_secret,
          paymentIntentId: stripeResult.id,
          amount: stripeResult.amount,
          status: stripeResult.status,
        },
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000), // 48 hours
      },
    });
  });

  return {
    clientSecret: stripeResult.client_secret,
    paymentIntentId: stripeResult.id,
    amount: stripeResult.amount,
    status: stripeResult.status,
  };
}
```

**Pending Payment TTL and Reconciliation:**
```typescript
// Pending payment TTL and reconciliation configuration
const PENDING_PAYMENT_TTL = 15 * 60 * 1000; // 15 minutes
const PENDING_PAYMENT_POLL_INTERVAL = 5 * 1000; // 5 seconds - aggressive polling
const PENDING_PAYMENT_MANUAL_INTERVENTION_TIMEOUT = 60 * 1000; // 1 minute

// Scheduled cleanup job (runs every 5 minutes for stale payments)
async function cleanupStalePendingPayments() {
  const staleThreshold = new Date(Date.now() - PENDING_PAYMENT_TTL);

  const stalePayments = await db.payment.findMany({
    where: {
      status: 'pending',
      createdAt: { lt: staleThreshold },
    },
  });

  for (const payment of stalePayments) {
    // Query Stripe to check actual status
    const intent = await stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);

    if (intent.status === 'succeeded') {
      // Reconcile: update local state to match reality
      await reconcileSucceededPayment(payment, intent, 'polling');
    } else if (intent.status === 'failed' || intent.status === 'canceled') {
      // Mark as failed
      await db.payment.update({
        where: { id: payment.id },
        data: { status: 'failed' },
      });
    }
    // If still 'pending' in Stripe, leave as-is for next cleanup cycle
  }
}
```

**Aggressive Polling for Webhook Eventual Consistency:**
```typescript
// Aggressive polling configuration for time-sensitive bookings
const AGGRESSIVE_POLL_MAX_DURATION = 60 * 1000; // 1 minute maximum
const AGGRESSIVE_POLL_INTERVAL = 3 * 1000; // 3 seconds between polls
const AGGRESSIVE_POLL_MAX_RETRIES = Math.ceil(AGGRESSIVE_POLL_MAX_DURATION / AGGRESSIVE_POLL_INTERVAL);

// Start aggressive polling immediately after payment intent creation
async function startAggressivePaymentPolling(paymentId: string): Promise<void> {
  const pollStartTime = Date.now();
  let pollCount = 0;

  while (pollCount < AGGRESSIVE_POLL_MAX_RETRIES) {
    const elapsed = Date.now() - pollStartTime;

    // Stop if manual intervention timeout reached
    if (elapsed >= PENDING_PAYMENT_MANUAL_INTERVENTION_TIMEOUT) {
      // Flag for manual review
      await db.payment.update({
        where: { id: paymentId },
        data: {
          metadata: {
            requiresManualReview: true,
            reason: 'Payment not reconciled within 1 minute',
          },
        },
      });

      // Alert operations team
      alert('PaymentReconciliationTimeout', {
        severity: 'high',
        message: `Payment ${paymentId} not reconciled within 1 minute`,
        paymentId,
      });
      return;
    }

    try {
      // Query Stripe API for current status
      const payment = await db.payment.findUnique({
        where: { id: paymentId },
      });

      if (!payment || payment.status !== 'pending') {
        // Already reconciled or doesn't exist
        return;
      }

      const intent = await stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);

      if (intent.status === 'succeeded') {
        // Reconcile immediately
        await reconcileSucceededPayment(payment, intent, 'polling');
        return;
      } else if (intent.status === 'failed' || intent.status === 'canceled') {
        // Mark as failed
        await db.payment.update({
          where: { id: paymentId },
          data: { status: 'failed' },
        });
        return;
      }

      // Still pending, continue polling
      pollCount++;
      await delay(AGGRESSIVE_POLL_INTERVAL);

    } catch (error) {
      // Log error but continue polling
      logError('Payment polling error', { paymentId, error, pollCount });
      pollCount++;
      await delay(AGGRESSIVE_POLL_INTERVAL);
    }
  }
}

// Helper: delay function
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Reconciliation function (shared between polling and webhook)
async function reconcileSucceededPayment(
  payment: Payment,
  intent: Stripe.PaymentIntent,
  source: 'polling' | 'webhook'
): Promise<void> {
  await db.$transaction(async (tx) => {
    // Update Payment record
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'succeeded',
        metadata: {
          reconciledVia: source,
          reconciledAt: new Date().toISOString(),
        },
      },
    });

    // Update Booking payment status (idempotent)
    if (payment.bookingId) {
      await tx.booking.update({
        where: { id: payment.bookingId },
        data: { paymentStatus: 'paid' },
      });
    }
  });
}
```

**Client-Side Pending Payment Status:**
```typescript
// Client-side polling for payment status updates
interface PaymentStatusPollerConfig {
  paymentIntentId: string;
  interval?: number; // Default 3 seconds
  maxDuration?: number; // Default 60 seconds
  onStatusChange: (status: PaymentStatus) => void;
  onComplete?: (result: PaymentResult) => void;
  onError?: (error: Error) => void;
}

class PaymentStatusPoller {
  private abortController = new AbortController();
  private pollCount = 0;
  private readonly maxRetries: number;

  constructor(private config: PaymentStatusPollerConfig) {
    const interval = config.interval ?? 3000;
    const maxDuration = config.maxDuration ?? 60000;
    this.maxRetries = Math.ceil(maxDuration / interval);
  }

  async start(): Promise<void> {
    while (this.pollCount < this.maxRetries && !this.abortController.signal.aborted) {
      try {
        const status = await this.fetchPaymentStatus();
        this.config.onStatusChange(status);

        if (status === 'succeeded' || status === 'failed') {
          this.config.onComplete?.(await this.fetchPaymentResult());
          return;
        }

        this.pollCount++;
        await delay(this.config.interval ?? 3000);

      } catch (error) {
        this.config.onError?.(error as Error);
        await delay(this.config.interval ?? 3000);
      }
    }

    // Timeout - notify user to refresh
    if (this.pollCount >= this.maxRetries) {
      this.config.onError?.(new Error('Payment status check timeout. Please refresh the page.'));
    }
  }

  stop(): void {
    this.abortController.abort();
  }

  private async fetchPaymentStatus(): Promise<PaymentStatus> {
    const response = await fetch(`/api/payments/${this.config.paymentIntentId}/status`);
    if (!response.ok) throw new Error('Failed to fetch payment status');
    return await response.json();
  }

  private async fetchPaymentResult(): Promise<PaymentResult> {
    const response = await fetch(`/api/payments/${this.config.paymentIntentId}/result`);
    if (!response.ok) throw new Error('Failed to fetch payment result');
    return await response.json();
  }
}

// React hook for payment status polling
function usePaymentStatusPoller(config: PaymentStatusPollerConfig) {
  const [status, setStatus] = useState<PaymentStatus>('pending');
  const [isPolling, setIsPolling] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const poller = new PaymentStatusPoller({
      ...config,
      onStatusChange: setStatus,
      onComplete: (result) => {
        setIsPolling(false);
        config.onComplete?.(result);
      },
      onError: (err) => {
        setError(err);
        setIsPolling(false);
        config.onError?.(err);
      },
    });

    poller.start();

    return () => poller.stop();
  }, [config.paymentIntentId]);

  return { status, isPolling, error };
}
```

**UI Component Example:**
```typescript
// PendingPaymentStatus component
function PendingPaymentStatus({ paymentIntentId }: { paymentIntentId: string }) {
  const { status, isPolling, error } = usePaymentStatusPoller({
    paymentIntentId,
    interval: 3000, // 3 seconds
    maxDuration: 60000, // 1 minute
    onStatusChange: (newStatus) => {
      console.log('Payment status changed:', newStatus);
    },
    onComplete: (result) => {
      toast.success('Payment completed successfully!');
      // Navigate to confirmation page
      router.push(`/bookings/confirmation/${result.bookingId}`);
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  if (error) {
    return (
      <Alert variant="warning">
        <AlertTitle>Payment Status Unknown</AlertTitle>
        <p>We're having trouble checking your payment status.</p>
        <Button onClick={() => window.location.reload()}>Refresh Page</Button>
      </Alert>
    );
  }

  if (status === 'succeeded') {
    return <Alert variant="success">Payment successful! Redirecting...</Alert>;
  }

  if (status === 'failed') {
    return (
      <Alert variant="destructive">
        <AlertTitle>Payment Failed</AlertTitle>
        <p>Your payment could not be processed. Please try again.</p>
      </Alert>
    );
  }

  return (
    <Alert variant="info">
      <div className="flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        <AlertTitle>Payment Processing</AlertTitle>
      </div>
      <p className="text-sm">
        We're confirming your payment with Stripe. This usually takes a few seconds...
        {isPolling && <span className="ml-2 text-muted-foreground">(Checking status...)</span>}
      </p>
    </Alert>
  );
}
```

**Idempotency Log Cleanup:**
```typescript
// Idempotency log cleanup configuration
const IDEMPOTENCY_LOG_CLEANUP_INTERVAL = 60 * 60 * 1000; // 1 hour
const IDEMPOTENCY_LOG_BATCH_SIZE = 100; // Configurable batch size
const IDEMPOTENCY_LOG_MAX_RETRIES = 3;
const IDEMPOTENCY_LOG_RETRY_DELAY_BASE = 1000; // 1 second base, exponential backoff

interface CleanupMetrics {
  deletedCount: number;
  failedCount: number;
  lastRunTime: Date;
  duration: number;
}

// Scheduled cleanup job (runs every 1 hour)
async function cleanupExpiredIdempotencyLogs(
  metrics: CleanupMetrics = { deletedCount: 0, failedCount: 0, lastRunTime: new Date(), duration: 0 }
): Promise<CleanupMetrics> {
  const startTime = Date.now();

  // Scan for expired entries in a transaction-safe cursor-based pagination
  let hasMore = true;
  let cursor: string | undefined = undefined;

  while (hasMore) {
    try {
      // Use transactional deletes with cursor-based pagination for safety
      const batch = await db.$transaction(async (tx) => {
        const expiredEntries = await tx.idempotencyLog.findMany({
          take: IDEMPOTENCY_LOG_BATCH_SIZE,
          where: {
            expiresAt: { lt: new Date() },
          },
          select: { id: true },
          cursor: cursor ? { id: cursor } : undefined,
          orderBy: { id: 'asc' },
        });

        if (expiredEntries.length === 0) {
          return { deleted: 0, lastCursor: null };
        }

        // Delete in batch within transaction
        const ids = expiredEntries.map(e => e.id);
        await tx.idempotencyLog.deleteMany({
          where: { id: { in: ids } },
        });

        return {
          deleted: ids.length,
          lastCursor: expiredEntries[expiredEntries.length - 1].id,
        };
      });

      metrics.deletedCount += batch.deleted;
      cursor = batch.lastCursor;
      hasMore = batch.deleted === IDEMPOTENCY_LOG_BATCH_SIZE;

    } catch (error) {
      // Handle transient DB errors with retries and backoff
      metrics.failedCount++;

      if (isTransientDbError(error)) {
        await retryWithBackoff(
          async () => {
            // Retry logic: will be picked up in next scheduled run
          },
          IDEMPOTENCY_LOG_MAX_RETRIES,
          IDEMPOTENCY_LOG_RETRY_DELAY_BASE
        );
      } else {
        // Log non-transient errors for alerting
        logError('Idempotency log cleanup failed', { error, metrics });
        throw error;
      }
    }
  }

  metrics.duration = Date.now() - startTime;
  metrics.lastRunTime = new Date();

  // Emit metrics for monitoring
  emitIdempotencyCleanupMetrics(metrics);

  return metrics;
}

// Helper for transient error detection
function isTransientDbError(error: unknown): boolean {
  return (
    error instanceof DatabaseError &&
    ['connection', 'timeout', 'lock'].some(keyword =>
      error.message.toLowerCase().includes(keyword)
    )
  );
}

// Metrics and alerting
function emitIdempotencyCleanupMetrics(metrics: CleanupMetrics): void {
  // Publish to monitoring system (e.g., Prometheus, DataDog)
  Metrics.gauge('idempotency.cleanup.deleted', metrics.deletedCount);
  Metrics.gauge('idempotency.cleanup.failed', metrics.failedCount);
  Metrics.gauge('idempotency.cleanup.duration_ms', metrics.duration);
  Metrics.gauge('idempotency.cleanup.last_run_timestamp', metrics.lastRunTime.getTime());

  // Alert on failures
  if (metrics.failedCount > 0) {
    alert('IdempotencyLogCleanupFailures', {
      severity: 'warning',
      message: `${metrics.failedCount} batches failed during idempotency log cleanup`,
      metrics,
    });
  }
}
```

**Idempotency Key Reuse After Expiry:**
- When an idempotency key expires (`expiresAt < now`), the entry is eligible for cleanup
- After cleanup, reuse of the same key is treated as a **fresh operation** (no conflict)
- This is safe because Stripe's own idempotency replay window is 24 hours; after 48 hours, Stripe also treats a reused key as a new operation
- The TTL of 48 hours ensures our local cleanup never occurs before Stripe's replay window expires

**Concurrent Run Safety:**
- The cleanup job uses **cursor-based pagination with transactional deletes**
- Multiple concurrent instances can run safely; each will process different cursor ranges
- Alternatively, a **soft-delete + vacuum** pattern can be used:
  - Mark entries as `deleted: true` (soft delete)
  - Separate vacuum job permanently removes soft-deleted entries
  - This avoids lost-update race conditions during concurrent cleanup

**Webhook-Based Reconciliation:**
```typescript
async function handlePaymentIntentSucceeded(event: Stripe.Event) {
  const intent = event.data.object as Stripe.PaymentIntent;
  const paymentId = intent.metadata.paymentId;

  const payment = await db.payment.findUnique({
    where: { id: paymentId },
  });

  if (!payment) {
    logError('Payment not found for payment_intent.succeeded webhook', { paymentId, intentId: intent.id });
    return;
  }

  // Use shared reconciliation function with explicit 'webhook' source
  await reconcileSucceededPayment(payment, intent, 'webhook');
}
```

**Refund Webhook Handling:**
```typescript
// Handle charge.refunded webhook event
async function handleChargeRefunded(event: Stripe.Event) {
  const charge = event.data.object as Stripe.Charge;

  // Identify the specific refund that triggered this webhook
  // Stripe events have a 'created' timestamp; we match it to the refund's 'created' timestamp
  // This ensures we handle the correct refund when a charge has multiple refunds
  const webhookTimestamp = event.created;
  const allRefunds = charge.refunds?.data ?? [];

  if (allRefunds.length === 0) {
    logError('Charge.refunded event has no refund data', { chargeId: charge.id });
    return;
  }

  // Find the refund with the created timestamp closest to the webhook event timestamp
  // This handles the case where a charge has multiple refunds
  const refund = allRefunds.reduce((closest, current) => {
    const closestDiff = Math.abs(closest.created - webhookTimestamp);
    const currentDiff = Math.abs(current.created - webhookTimestamp);
    return currentDiff < closestDiff ? current : closest;
  });

  await db.$transaction(async (tx) => {
    // Find the payment record by stripePaymentIntentId
    const payment = await tx.payment.findFirst({
      where: { stripePaymentIntentId: charge.payment_intent as string },
    });

    if (!payment) {
      logError('Payment not found for charge.refunded webhook', { chargeId: charge.id });
      return;
    }

    // Find or create the refund record using the matched refund
    const existingRefund = await tx.paymentRefund.findUnique({
      where: { stripeRefundId: refund.id },
    });

    if (existingRefund) {
      // Update existing refund record (idempotent)
      await tx.paymentRefund.update({
        where: { id: existingRefund.id },
        data: {
          status: refund.status === 'succeeded' ? 'succeeded' : refund.status,
          amount: refund.amount,
        },
      });
    } else {
      // Create new refund record (webhook arrived before local creation completed)
      await tx.paymentRefund.create({
        data: {
          paymentId: payment.id,
          stripeRefundId: refund.id,
          amount: refund.amount,
          currency: refund.currency,
          reason: refund.reason,
          status: refund.status === 'succeeded' ? 'succeeded' : refund.status,
          metadata: {
            source: 'webhook',
            chargeId: charge.id,
          },
        },
      });
    }

    // Update payment refundedAmount - recalculate based on ALL succeeded refunds
    const totalRefunded = await tx.paymentRefund.aggregate({
      where: {
        paymentId: payment.id,
        status: 'succeeded',
      },
      _sum: { amount: true },
    });

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        refundedAmount: totalRefunded._sum.amount ?? 0,
        status: totalRefunded._sum.amount && totalRefunded._sum.amount >= payment.amount
          ? 'refunded'
          : 'partially_refunded',
      },
    });
  });
}
```

**Rollback and Compensation Policy:**

| Failure Point | Compensation Action |
|---------------|-------------------|
| Phase 1 (DB insert fails) | No external state; return error to client |
| Phase 2 (Stripe API call fails) | Mark Payment as `failed`; client may retry with new idempotency key |
| Phase 3 (DB update fails after Stripe success) | Payment remains `pending`; webhook reconciliation updates state; cleanup job reconciles after TTL |
| Stripe succeeds but webhook never arrives | Cleanup job queries Stripe API and reconciles state |

**Retry Rules:**
- Clients MAY retry with the same `idempotencyKey` within 48 hours
- Retries after 48-hour TTL create new operations
- Pending payments not reconciled within 15 minutes are flagged for manual review
- Webhook events MUST be processed idempotently (check event `id` or `Stripe-Empower-Context` header)

### 3. PlatformSubscriptionService

Manages platform subscriptions for tenants.

```typescript
interface IPlatformSubscriptionService {
  // Create Stripe customer for tenant
  createCustomer(tenantId: string, email: string): Promise<string>;
  
  // Create subscription for tenant
  createSubscription(input: CreatePlatformSubscriptionInput): Promise<SubscriptionResult>;
  
  // Cancel subscription
  cancelSubscription(tenantId: string, cancelAtPeriodEnd: boolean): Promise<void>;
  
  // Update subscription plan
  updateSubscription(tenantId: string, newPriceId: string): Promise<SubscriptionResult>;
  
  // Get subscription status
  getSubscriptionStatus(tenantId: string): Promise<PlatformSubscriptionStatus>;
  
  // Handle subscription webhooks
  handleSubscriptionUpdate(subscriptionId: string, data: Stripe.Subscription): Promise<void>;
}

interface CreatePlatformSubscriptionInput {
  tenantId: string;
  priceId: string;
  trialDays?: number;
}

interface SubscriptionResult {
  subscriptionId: string;
  status: string;
  currentPeriodEnd: Date;
  clientSecret?: string; // for payment confirmation if needed
}

interface PlatformSubscriptionStatus {
  subscriptionId: string;
  status: 'active' | 'past_due' | 'canceled' | 'trialing' | 'incomplete';
  plan: string;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
}
```

### 4. BusinessSubscriptionService

Manages subscription plans that tenants offer to their clients.

```typescript
interface IBusinessSubscriptionService {
  // Create subscription plan for tenant
  createPlan(input: CreateBusinessPlanInput): Promise<BusinessPlan>;
  
  // Update plan
  updatePlan(planId: string, tenantId: string, updates: UpdateBusinessPlanInput): Promise<BusinessPlan>;
  
  // Archive plan (soft delete)
  archivePlan(planId: string, tenantId: string): Promise<void>;
  
  // Subscribe client to plan
  subscribeClient(input: SubscribeClientInput): Promise<BusinessSubscriptionResult>;
  
  // Cancel client subscription
  cancelClientSubscription(subscriptionId: string, tenantId: string): Promise<void>;
  
  // Get client subscriptions for tenant
  getClientSubscriptions(tenantId: string, clientId?: string): Promise<BusinessSubscription[]>;
}

interface CreateBusinessPlanInput {
  tenantId: string;
  name: string;
  description?: string;
  priceAmount: number; // in cents
  currency: string;
  interval: 'week' | 'month' | 'year';
  intervalCount: number;
  includedServiceIds?: string[];
  bookingsPerPeriod?: number;
}

interface UpdateBusinessPlanInput {
  name?: string;
  description?: string;
  priceAmount?: number; // in cents
  currency?: string;
  interval?: 'week' | 'month' | 'year';
  intervalCount?: number;
  includedServiceIds?: string[];
  bookingsPerPeriod?: number;
}

interface BusinessPlan {
  id: string;
  tenantId: string;
  stripePriceId: string;
  stripeProductId: string;
  name: string;
  description?: string;
  priceAmount: number;
  currency: string;
  interval: string;
  intervalCount: number;
  includedServiceIds: string[];
  bookingsPerPeriod?: number;
  isActive: boolean;
}

interface SubscribeClientInput {
  planId: string;
  tenantId: string;
  clientId: string;
  clientEmail: string;
}

interface BusinessSubscriptionResult {
  subscriptionId: string;
  clientSecret?: string;
  status: string;
}
```

### 5. WebhookService

Centralized webhook handling with signature verification.

```typescript
// Supported Stripe webhook event types
const SUPPORTED_STRIPE_EVENTS = [
  'payment_intent.succeeded',
  'payment_intent.payment_failed',
  'account.updated',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'charge.refunded',
  'invoice.paid',
  'invoice.payment_failed',
] as const;

type SupportedStripeEventType = typeof SUPPORTED_STRIPE_EVENTS[number];

interface IWebhookService {
  // Verify and parse webhook
  verifyAndParse(payload: string, signature: string, secret: string): Promise<Stripe.Event>;

  // Route event to appropriate handler
  // Returns true if event was newly processed, false if already processed (idempotency)
  handleEvent(event: Stripe.Event): Promise<boolean>;

  // Check if an event type is supported
  isEventTypeSupported(eventType: string): eventType is SupportedStripeEventType;
}
```

## Data Models

### Database Schema Extensions

```prisma
// Add to Tenant model
model Tenant {
  // ... existing fields
  stripeConnectAccountId    String?   @map("stripe_connect_account_id")
  stripeConnectStatus       String    @default("not_connected") @map("stripe_connect_status")
  stripeCustomerId          String?   @map("stripe_customer_id")
  platformSubscriptionId    String?   @map("platform_subscription_id")
  platformSubscriptionStatus String   @default("none") @map("platform_subscription_status")
  platformPlan              String?   @map("platform_plan")

  // Cancellation policy for services without service-specific policies
  nonRefundableCancellationWindow   Int      @default(24) @map("non_refundable_cancellation_window")
  depositsAlwaysRefundable          Boolean  @default(false) @map("deposits_always_refundable")
  refundableAfterBookingWindow      Int?     @map("refundable_after_booking_window")

  payments                  Payment[]
  businessPlans             BusinessPlan[]
  businessSubscriptions     BusinessSubscription[]
}

model Payment {
  id                    String        @id @default(uuid())
  tenantId              String        @map("tenant_id")
  bookingId             String?       @map("booking_id")
  stripePaymentIntentId String        @unique @map("stripe_payment_intent_id")
  amount                Decimal       @db.Decimal(10, 2)
  currency              String        @default("usd")
  status                PaymentStatus @default(pending)
  type                  PaymentType   @default(full_payment)
  refundedAmount        Decimal       @default(0) @map("refunded_amount") @db.Decimal(10, 2)
  metadata              Json          @default("{}")
  idempotencyKey        String?       @unique @map("idempotency_key")
  createdAt             DateTime      @default(now()) @map("created_at")
  updatedAt             DateTime      @updatedAt @map("updated_at")

  tenant                Tenant        @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  booking               Booking?      @relation(fields: [bookingId], references: [id], onDelete: SetNull)
  refunds               PaymentRefund[]

  @@check(raw: "amount >= 0")
  @@check(raw: "refunded_amount >= 0 AND refunded_amount <= amount")
  @@index([tenantId])
  @@index([bookingId])
  @@index([stripePaymentIntentId])
  @@index([idempotencyKey])
  @@map("payments")
}

model PaymentRefund {
  id              String            @id @default(uuid())
  paymentId       String            @map("payment_id")
  stripeRefundId  String            @unique @map("stripe_refund_id")
  amount          Decimal           @db.Decimal(10, 2)
  currency        String            @default("usd")
  reason          String?
  status          RefundStatus      @default(pending)
  metadata        Json              @default("{}")
  idempotencyKey  String?           @unique @map("idempotency_key")
  createdAt       DateTime          @default(now()) @map("created_at")

  payment         Payment           @relation(fields: [paymentId], references: [id], onDelete: Cascade)

  @@index([paymentId])
  @@index([stripeRefundId])
  @@index([idempotencyKey])
  @@map("payment_refunds")
}

model IdempotencyLog {
  id              String    @id @default(uuid())
  idempotencyKey  String    @unique @map("idempotency_key")
  operationType   String    @map("operation_type") // 'payment_intent', 'refund', 'subscription'
  requestId       String    @map("request_id")
  responseJson    Json      @map("response_json")
  expiresAt       DateTime  @map("expires_at")
  createdAt       DateTime  @default(now()) @map("created_at")

  @@index([idempotencyKey])
  @@index([operationType])
  @@index([expiresAt])
  @@map("idempotency_logs")
}

model BusinessPlan {
  id                  String    @id @default(uuid())
  tenantId            String    @map("tenant_id")
  stripeProductId     String    @map("stripe_product_id")
  stripePriceId       String    @map("stripe_price_id")
  name                String
  description         String?
  priceAmount         Int       @map("price_amount")
  currency            String    @default("usd")
  interval            String    @default("month")
  intervalCount       Int       @default(1) @map("interval_count")
  includedServiceIds  String[]  @default([]) @map("included_service_ids")
  bookingsPerPeriod   Int?      @map("bookings_per_period")
  isActive            Boolean   @default(true) @map("is_active")
  createdAt           DateTime  @default(now()) @map("created_at")
  updatedAt           DateTime  @updatedAt @map("updated_at")
  
  tenant              Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  subscriptions       BusinessSubscription[]
  
  @@index([tenantId])
  @@index([tenantId, isActive])
  @@map("business_plans")
}

model BusinessSubscription {
  id                      String    @id @default(uuid())
  tenantId                String    @map("tenant_id")
  planId                  String    @map("plan_id")
  clientId                String    @map("client_id")
  stripeSubscriptionId    String    @unique @map("stripe_subscription_id")
  stripeCustomerId        String    @map("stripe_customer_id")
  status                  String    @default("active")
  currentPeriodStart      DateTime  @map("current_period_start")
  currentPeriodEnd        DateTime  @map("current_period_end")
  cancelAtPeriodEnd       Boolean   @default(false) @map("cancel_at_period_end")
  bookingsUsedThisPeriod  Int       @default(0) @map("bookings_used_this_period")
  createdAt               DateTime  @default(now()) @map("created_at")
  updatedAt               DateTime  @updatedAt @map("updated_at")
  
  tenant                  Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  plan                    BusinessPlan @relation(fields: [planId], references: [id], onDelete: Cascade)
  client                  User      @relation(fields: [clientId], references: [id], onDelete: Cascade)
  
  @@index([tenantId])
  @@index([clientId])
  @@index([stripeSubscriptionId])
  @@map("business_subscriptions")
}

enum PaymentStatus {
  pending
  processing
  succeeded
  failed
  refunded
  partially_refunded
}

enum PaymentType {
  full_payment
  deposit
  remaining_balance
}

enum RefundStatus {
  pending
  succeeded
  failed
  canceled
}
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: Connected Account Creation

*For any* valid tenant ID, creating a connected account SHALL return a non-empty Stripe account ID and a valid onboarding URL, and the tenant record SHALL be updated with the account ID.

**Validates: Requirements 1.1, 1.5**

### Property 2: Webhook Account Status Update

*For any* account.updated webhook event with a valid connected account ID, the corresponding tenant's Stripe connect status SHALL be updated to reflect the account's chargesEnabled and payoutsEnabled state.

**Validates: Requirements 1.2, 6.4**

### Property 3: Account Status Accuracy

*For any* tenant with a connected account, the account status returned SHALL accurately reflect whether charges are enabled, payouts are enabled, and what requirements remain.

**Validates: Requirements 1.3**

### Property 4: Payment Blocked Without Connected Account

*For any* tenant without a connected Stripe account (stripeConnectAccountId is null or status is not 'active'), attempting to create a payment SHALL fail with a specific error indicating Stripe Connect setup is required.

**Validates: Requirements 1.4**

### Property 5: Payment Intent Creation with Destination and Fees

*For any* booking payment request with a valid tenant (having an active connected account), the created Payment Intent SHALL have: (a) amount equal to the requested amount, (b) transfer_data.destination set to the tenant's connected account ID, and (c) application_fee_amount set to the calculated platform fee.

**Validates: Requirements 2.1, 2.2, 2.5**

#### Fee Structure Clarification

The platform uses **two different fee models** for different payment types:

| Payment Type | Fee Model | Justification |
|-------------|-----------|---------------|
| **One-off Payments** (bookings, deposits) | `application_fee_amount` (fixed amount in cents) | Predictable for both platform and tenant; easier to calculate per transaction; matches typical booking platform patterns |
| **Recurring Subscriptions** (business subscriptions) | `application_fee_percent` (percentage) | Scales with subscription value; standard for SaaS/platform revenue sharing; predictable percentage of recurring revenue |

**Platform Fee Configuration:**
```typescript
interface PlatformFeeConfig {
  // Fixed fee per booking payment (in cents)
  bookingFeeAmount: number; // e.g., 50 = $0.50 per booking

  // Percentage fee for business subscriptions (basis points: 100 = 1%)
  subscriptionFeeBasisPoints: number; // e.g., 500 = 5%

  // Minimum fee amount (in cents) - applied if percentage is too low
  minimumSubscriptionFeeAmount: number; // e.g., 25 = $0.25 minimum
}

// Example calculation for one-off payment
const bookingApplicationFee = feeConfig.bookingFeeAmount; // Fixed $0.50

// Example calculation for subscription
const subscriptionAmount = 4900; // $49.00
const subscriptionApplicationFee = Math.max(
  (subscriptionAmount * feeConfig.subscriptionFeeBasisPoints) / 10000,
  feeConfig.minimumSubscriptionFeeAmount
);
// For 5%: (4900 * 500) / 10000 = 245 cents = $2.45
```

**Stripe API Parameters:**
- One-off payments: Use `application_fee_amount` (e.g., `application_fee_amount: 50` for $0.50)
- Subscriptions: Use `application_fee_percent` (e.g., `application_fee_percent: 500` for 5%)

### Property 6: Payment Success Updates Booking

*For any* payment_intent.succeeded webhook event, the corresponding booking's payment status SHALL be updated to 'succeeded' and the payment record SHALL contain the Stripe payment intent ID.

**Validates: Requirements 2.3, 6.2**

### Property 7: Payment Failure Error Handling

*For any* payment_intent.payment_failed webhook event, the payment status SHALL be updated to 'failed' and the system SHALL emit a payment failure event with error details.

**Validates: Requirements 2.4, 6.3**

### Property 8: Deposit Amount for Deposit-Required Services

*For any* service with requiresDeposit=true and depositAmount > 0, when creating a booking payment, the payment amount SHALL equal the service's depositAmount (not the full price), and the payment type SHALL be 'deposit'.

**Validates: Requirements 3.1, 3.2**

### Property 9: Remaining Balance Calculation

*For any* booking with a deposit payment (depositPaid=true), the remaining balance SHALL equal (service.price - booking.depositAmount), and collecting the remaining balance SHALL create a payment of type 'remaining_balance' with this amount.

**Validates: Requirements 3.3**

### Property 10: Deposit Refund on Cancellation

*For any* booking with depositPaid=true that is cancelled within the refund eligibility window, a refund SHALL be created for the full deposit amount.

**Validates: Requirements 3.4**

#### Definition: Refund Eligibility Window

The **refund eligibility window** determines whether a deposit is refundable when a booking is cancelled. This is a **business-rule-based** concept with the following formal specification:

```typescript
interface CancellationPolicy {
  // Hours before appointment start time after which cancellation is non-refundable
  nonRefundableCancellationWindow: number; // e.g., 24, 48 hours

  // Whether deposits are always refundable regardless of timing
  depositsAlwaysRefundable: boolean;

  // Maximum hours after booking when cancellation is still refundable
  refundableAfterBookingWindow?: number; // e.g., 2 hours
}

// Refund eligibility calculation
function isDepositRefundable(
  booking: Booking,
  cancellationPolicy: CancellationPolicy,
  cancelledAt: Date
): boolean {
  // If deposits are always refundable, skip time-based checks
  if (cancellationPolicy.depositsAlwaysRefundable) {
    return true;
  }

  const appointmentStart = new Date(booking.startTime);
  const hoursUntilAppointment = (appointmentStart.getTime() - cancelledAt.getTime()) / (1000 * 60 * 60);

  // Check if cancelled outside the non-refundable window
  if (hoursUntilAppointment >= cancellationPolicy.nonRefundableCancellationWindow) {
    return true;
  }

  // Check if within the refundable-after-booking window (if defined)
  if (cancellationPolicy.refundableAfterBookingWindow) {
    const hoursAfterBooking = (cancelledAt.getTime() - new Date(booking.createdAt).getTime()) / (1000 * 60 * 60);
    if (hoursAfterBooking <= cancellationPolicy.refundableAfterBookingWindow) {
      return true;
    }
  }

  return false;
}
```

**Policy Configuration:**
- Each `Service` MAY define its own `CancellationPolicy` (defaults to tenant-level policy if not specified)
- Each `Tenant` SHALL have a default `CancellationPolicy` applied to all services without service-specific policies
- Platform-level defaults SHALL be used if tenant has no policy configured

**Default Platform Policy:**
```typescript
const DEFAULT_CANCELLATION_POLICY: CancellationPolicy = {
  nonRefundableCancellationWindow: 24, // 24 hours before appointment
  depositsAlwaysRefundable: false,
  refundableAfterBookingWindow: 2, // 2 hours after booking
};
```

### Property 11: Platform Subscription Creation

*For any* tenant selecting a valid subscription plan, a Stripe Subscription SHALL be created with the tenant's Stripe customer ID and the selected price ID, and the tenant's platformSubscriptionId SHALL be updated.

**Validates: Requirements 4.2, 4.3**

### Property 12: Subscription Status on Payment Events

*For any* invoice.paid webhook event for a platform subscription, the tenant's platformSubscriptionStatus SHALL be updated to 'active'. *For any* invoice.payment_failed event, the status SHALL be updated to 'past_due'.

**Validates: Requirements 4.4, 4.5, 6.5**

### Property 13: Subscription Cancellation

*For any* subscription cancellation request with cancelAtPeriodEnd=true, the subscription's cancelAtPeriodEnd flag SHALL be set to true and the subscription SHALL remain active until currentPeriodEnd.

**Validates: Requirements 4.6**

### Property 14: Business Plan Persistence

*For any* valid business plan creation input, the created plan SHALL have all fields persisted correctly: name, priceAmount, currency, interval, intervalCount, includedServiceIds, and a valid Stripe product/price ID pair.

**Validates: Requirements 5.1**

### Property 15: Business Subscription with Connected Account

*For any* client subscribing to a business plan, the Stripe Subscription SHALL be created with: (a) the subscription on the platform account, (b) transfer_data.destination set to the tenant's connected account, and (c) application_fee_percent set to the platform fee percentage.

**Validates: Requirements 5.2, 5.6**

### Property 16: Business Subscription Status Updates

*For any* successful business subscription payment, the subscription status SHALL be 'active' and the client SHALL have access to the plan's included services.

**Validates: Requirements 5.3**

### Property 17: Webhook Signature Verification

*For any* webhook request, if the signature does not match the expected signature for the payload and webhook secret, the request SHALL be rejected with a 400 status code before any processing occurs.

**Validates: Requirements 6.1**

### Property 18: Refund Creation and Processing

*For any* valid refund request, a Stripe Refund SHALL be created for the original payment intent, and the payment record's refundedAmount SHALL be updated by the refund amount. The refund record SHALL be created with status='pending' and transition to 'succeeded' only after Stripe confirms the refund via webhook or API polling.

**Validates: Requirements 7.1, 7.2, 7.3**

### Property 19: Partial Refund Amount

*For any* partial refund request with a specified amount less than the original payment, the refund SHALL be created for exactly the specified amount, and the payment status SHALL be 'partially_refunded'.

**Validates: Requirements 7.5**

### Property 20: Payment Data Security

*For any* payment record in the database, the record SHALL NOT contain raw card numbers, CVVs, or full card details. The record SHALL only contain Stripe Payment Intent IDs and optionally the last four digits of the card.

**Validates: Requirements 8.2, 8.3**

### Property 21: Payment Endpoint Authorization

*For any* payment-related API request, if the requester is not authenticated or does not have permission for the specified tenant, the request SHALL be rejected with a 401 or 403 status code.

**Validates: Requirements 8.5**

## Error Handling

### Error Types

```typescript
// Stripe Connect Errors
class StripeConnectError extends ErrorWithCode {
  constructor(message: string, code: string) {
    super(message, code);
  }
}

// Payment Errors
class PaymentError extends ErrorWithCode {
  constructor(message: string, code: string, public stripeError?: string) {
    super(message, code);
  }
}

// Subscription Errors
class SubscriptionError extends ErrorWithCode {
  constructor(message: string, code: string) {
    super(message, code);
  }
}
```

### Error Codes

| Code | Description |
|------|-------------|
| `STRIPE_CONNECT_NOT_SETUP` | Tenant has not completed Stripe Connect onboarding |
| `STRIPE_CONNECT_INCOMPLETE` | Stripe Connect account exists but is not fully verified |
| `PAYMENT_INTENT_FAILED` | Failed to create payment intent |
| `PAYMENT_PROCESSING_ERROR` | Error during payment processing |
| `REFUND_FAILED` | Failed to process refund |
| `REFUND_EXCEEDS_PAYMENT` | Refund amount exceeds original payment |
| `SUBSCRIPTION_NOT_FOUND` | Subscription does not exist |
| `SUBSCRIPTION_ALREADY_CANCELLED` | Subscription is already cancelled |
| `INVALID_WEBHOOK_SIGNATURE` | Webhook signature verification failed |
| `WEBHOOK_PROCESSING_ERROR` | Error processing webhook event |

### Webhook Error Handling

1. Invalid signature → Return 400, log attempt
2. Unknown event type → Return 200, log for monitoring
3. Processing error → Return 500, log error, Stripe will retry
4. Idempotency → Check if event already processed before handling

## Testing Strategy

### Property-Based Testing

Property-based tests will be implemented using `fast-check` for TypeScript. Each correctness property will have a corresponding property test.

**Configuration:**
- Minimum 100 iterations per property test
- Tests tagged with property number and requirements reference

**Test Structure:**
```typescript
// Example property test structure
describe('PaymentService', () => {
  it('Property 5: Payment Intent Creation with Destination and Fees', () => {
    fc.assert(
      fc.property(
        validBookingPaymentInputArb,
        validTenantWithConnectedAccountArb,
        async (input, tenant) => {
          // Feature: stripe-integration, Property 5: Payment Intent Creation
          // Validates: Requirements 2.1, 2.2, 2.5
          const result = await paymentService.createBookingPayment(input);
          
          expect(result.amount).toBe(input.amount);
          expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith(
            expect.objectContaining({
              amount: input.amount,
              transfer_data: { destination: tenant.stripeConnectAccountId },
              application_fee_amount: expect.any(Number),
            })
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Unit Tests

Unit tests complement property tests for:
- Specific edge cases (zero amounts, currency edge cases)
- Error conditions (invalid inputs, Stripe API errors)
- Integration points (webhook parsing, event routing)

### Mocking Strategy

- Mock Stripe SDK for all tests
- Use realistic Stripe response structures
- Test both success and failure scenarios
- Verify correct Stripe API calls are made

### Test Coverage Areas

1. **StripeConnectService**: Account creation, status checks, dashboard links
2. **PaymentService**: Payment intents, deposits, refunds
3. **PlatformSubscriptionService**: Customer creation, subscription lifecycle
4. **BusinessSubscriptionService**: Plan CRUD, client subscriptions
5. **WebhookService**: Signature verification, event routing, idempotency
