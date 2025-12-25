# Design Document: AI Communication Agent

## Overview

This document describes the architecture for a scalable AI communication agent that handles customer interactions across Instagram DMs, SMS, and future phone calls. The system integrates with the existing booking platform to enable customers to manage appointments through natural conversation.

The architecture follows an event-driven, microservices-inspired design within the existing monorepo structure. It uses message queues for reliable async processing, OpenRouter for LLM inference, and Gemini Live API for real-time voice interactions.

## Architecture

```mermaid
flowchart TB
    subgraph Channels["Channel Adapters"]
        IG[Instagram Webhook]
        SMS[SMS Webhook<br/>Twilio]
        VOICE[Voice Gateway<br/>Future]
    end

    subgraph Ingestion["Message Ingestion Layer"]
        WH[Webhook Handler<br/>API Routes]
        MQ[(Message Queue<br/>BullMQ/Redis)]
    end

    subgraph Processing["Message Processing Layer"]
        WORKER[Message Worker]
        ROUTER[Intent Router]
        CTX[Context Builder]
    end

    subgraph AI["AI Layer"]
        OR[OpenRouter Client]
        GL[Gemini Live Client<br/>Future]
        PROMPT[Prompt Manager]
    end

    subgraph Domain["Domain Services"]
        BOOK[BookingService]
        SVC[ServiceService]
        AVAIL[AvailabilityService]
        CUST[CustomerService]
    end

    subgraph Storage["Data Layer"]
        DB[(PostgreSQL<br/>Prisma)]
        CACHE[(Redis<br/>Context Cache)]
    end

    subgraph Delivery["Response Delivery"]
        IGD[Instagram API]
        SMSD[Twilio API]
        VOICED[Voice Stream<br/>Future]
    end

    IG --> WH
    SMS --> WH
    VOICE --> WH
    
    WH --> MQ
    MQ --> WORKER
    
    WORKER --> ROUTER
    WORKER --> CTX
    
    CTX --> CACHE
    CTX --> DB
    CTX --> CUST
    
    ROUTER --> OR
    ROUTER --> GL
    ROUTER --> PROMPT
    
    PROMPT --> BOOK
    PROMPT --> SVC
    PROMPT --> AVAIL
    
    BOOK --> DB
    SVC --> DB
    AVAIL --> DB
    CUST --> DB
    
    OR --> IGD
    OR --> SMSD
    GL --> VOICED
```

## Components and Interfaces

### 1. Channel Adapters

Each channel has a dedicated adapter that handles protocol-specific concerns.

```typescript
// packages/features/src/communication/adapters/types.ts

interface ChannelMessage {
  id: string;
  channelType: 'instagram' | 'sms' | 'voice';
  channelMessageId: string;
  senderId: string;           // Platform-specific sender ID
  senderHandle?: string;      // Instagram handle or phone number
  tenantId: string;
  content: string;
  mediaUrls?: string[];
  timestamp: Date;
  metadata: Record<string, unknown>;
}

interface ChannelAdapter {
  readonly channelType: string;
  
  parseWebhook(payload: unknown, signature: string): Promise<ChannelMessage[]>;
  sendMessage(recipientId: string, content: string, options?: SendOptions): Promise<DeliveryResult>;
  validateSignature(payload: string, signature: string): boolean;
}

interface SendOptions {
  mediaUrls?: string[];
  quickReplies?: QuickReply[];
  metadata?: Record<string, unknown>;
}

interface DeliveryResult {
  success: boolean;
  messageId?: string;
  error?: string;
  retryable: boolean;
}
```

### 2. Message Queue System

Uses BullMQ with Redis for reliable message processing.

```typescript
// packages/features/src/communication/queue/types.ts

interface QueuedMessage {
  id: string;
  channelMessage: ChannelMessage;
  priority: 'high' | 'normal' | 'low';
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
}

interface MessageQueueService {
  enqueue(message: ChannelMessage, priority?: string): Promise<string>;
  process(handler: MessageHandler): void;
  getQueueStats(): Promise<QueueStats>;
}

interface QueueStats {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}
```

### 3. Conversation Context Manager

Manages conversation state with Redis caching and database persistence.

```typescript
// packages/features/src/communication/context/types.ts

interface ConversationContext {
  id: string;
  tenantId: string;
  customerId?: string;
  channelType: string;
  senderId: string;
  messages: ConversationMessage[];
  customerProfile?: CustomerProfile;
  activeIntent?: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}

interface ConversationMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

interface CustomerProfile {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  instagramHandle?: string;
  upcomingBookings: BookingSummary[];
  pastBookingsCount: number;
  preferences: Record<string, unknown>;
  notes?: string;
}

interface ConversationContextService {
  getOrCreate(tenantId: string, channelType: string, senderId: string): Promise<ConversationContext>;
  addMessage(contextId: string, message: ConversationMessage): Promise<void>;
  updateCustomerProfile(contextId: string, profile: CustomerProfile): Promise<void>;
  expire(contextId: string): Promise<void>;
}
```

### 4. Customer Identity Resolution

Links channel identities to customer profiles.

```typescript
// packages/features/src/communication/identity/types.ts

interface CustomerIdentity {
  customerId: string;
  tenantId: string;
  identifiers: ChannelIdentifier[];
  profile: CustomerProfile;
}

interface ChannelIdentifier {
  channelType: string;
  identifier: string;  // Instagram handle, phone number, etc.
  verified: boolean;
  linkedAt: Date;
}

interface CustomerIdentityService {
  resolveIdentity(tenantId: string, channelType: string, identifier: string): Promise<CustomerIdentity | null>;
  linkIdentifier(customerId: string, channelType: string, identifier: string): Promise<void>;
  getCustomerProfile(customerId: string, tenantId: string): Promise<CustomerProfile>;
}
```

### 5. OpenRouter Client

Handles LLM inference with rate limiting and retry logic.

```typescript
// packages/features/src/communication/ai/openrouter/types.ts

interface OpenRouterConfig {
  apiKey: string;
  defaultModel: string;
  maxTokens: number;
  temperature: number;
  timeout: number;
}

interface ChatCompletionRequest {
  model?: string;
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
  tools?: ToolDefinition[];
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  toolCallId?: string;
  toolCalls?: ToolCall[];
}

interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

interface OpenRouterClient {
  chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse>;
  chatStream(request: ChatCompletionRequest): AsyncIterable<ChatCompletionChunk>;
}
```

### 6. Intent Router and Tool Execution

Routes intents to appropriate handlers and executes booking operations.

```typescript
// packages/features/src/communication/intent/types.ts

type Intent = 
  | 'booking_inquiry'
  | 'booking_create'
  | 'booking_reschedule'
  | 'booking_cancel'
  | 'service_inquiry'
  | 'availability_check'
  | 'general_question'
  | 'human_handoff';

interface IntentResult {
  intent: Intent;
  confidence: number;
  entities: Record<string, unknown>;
}

interface ToolExecutor {
  executeBookingCreate(params: BookingCreateParams): Promise<ToolResult>;
  executeBookingCancel(params: BookingCancelParams): Promise<ToolResult>;
  executeBookingReschedule(params: BookingRescheduleParams): Promise<ToolResult>;
  executeAvailabilityCheck(params: AvailabilityCheckParams): Promise<ToolResult>;
  executeServiceList(params: ServiceListParams): Promise<ToolResult>;
}

interface ToolResult {
  success: boolean;
  data?: unknown;
  error?: string;
  userMessage: string;
}
```

### 7. Prompt Manager

Manages system prompts and context assembly for LLM calls.

```typescript
// packages/features/src/communication/prompts/types.ts

interface TenantPromptConfig {
  tenantId: string;
  businessName: string;
  businessDescription: string;
  tone: 'formal' | 'casual' | 'friendly';
  customInstructions?: string;
  businessHours: BusinessHours;
  outOfHoursMessage?: string;
}

interface PromptContext {
  tenantConfig: TenantPromptConfig;
  customerProfile?: CustomerProfile;
  conversationHistory: ConversationMessage[];
  availableServices: ServiceSummary[];
  currentDateTime: Date;
}

interface PromptManager {
  buildSystemPrompt(config: TenantPromptConfig): string;
  buildContextPrompt(context: PromptContext): ChatMessage[];
  getToolDefinitions(): ToolDefinition[];
}
```

## Data Models

### New Database Tables

```prisma
// Addition to packages/db/prisma/schema.prisma

model Conversation {
  id          String   @id @default(uuid())
  tenantId    String   @map("tenant_id")
  customerId  String?  @map("customer_id")
  channelType String   @map("channel_type")
  senderId    String   @map("sender_id")
  status      ConversationStatus @default(active)
  metadata    Json     @default("{}")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")
  expiresAt   DateTime @map("expires_at")

  tenant   Tenant  @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  customer User?   @relation(fields: [customerId], references: [id], onDelete: SetNull)
  messages Message[]

  @@index([tenantId, senderId, channelType])
  @@index([tenantId, status])
  @@index([expiresAt])
  @@map("conversations")
}

model Message {
  id             String   @id @default(uuid())
  conversationId String   @map("conversation_id")
  role           MessageRole
  content        String
  channelMessageId String? @map("channel_message_id")
  toolCalls      Json?    @map("tool_calls")
  metadata       Json     @default("{}")
  createdAt      DateTime @default(now()) @map("created_at")

  conversation Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([conversationId, createdAt])
  @@map("messages")
}

model ChannelConnection {
  id           String   @id @default(uuid())
  tenantId     String   @map("tenant_id")
  channelType  String   @map("channel_type")
  credentials  Json     // Encrypted credentials
  webhookSecret String? @map("webhook_secret")
  isActive     Boolean  @default(true) @map("is_active")
  metadata     Json     @default("{}")
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([tenantId, channelType])
  @@map("channel_connections")
}

model CustomerIdentifier {
  id          String   @id @default(uuid())
  customerId  String   @map("customer_id")
  tenantId    String   @map("tenant_id")
  channelType String   @map("channel_type")
  identifier  String   // Instagram handle, phone number
  verified    Boolean  @default(false)
  createdAt   DateTime @default(now()) @map("created_at")

  customer User   @relation(fields: [customerId], references: [id], onDelete: Cascade)
  tenant   Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([tenantId, channelType, identifier])
  @@index([customerId])
  @@map("customer_identifiers")
}

enum ConversationStatus {
  active
  expired
  handed_off
}

enum MessageRole {
  user
  assistant
  system
  tool
}
```

### Tenant AI Configuration Extension

```typescript
// Extension to existing Tenant.aiConfig JSON field

interface TenantAIConfig {
  enabled: boolean;
  openRouterModel: string;
  systemPrompt: string;
  tone: 'formal' | 'casual' | 'friendly';
  maxResponseTokens: number;
  temperature: number;
  businessHours: {
    timezone: string;
    schedule: Record<string, { start: string; end: string } | null>;
  };
  outOfHoursMessage: string;
  handoffEnabled: boolean;
  handoffEmail?: string;
}
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: Channel Message Parsing Produces Valid Normalized Messages

*For any* valid webhook payload from any supported channel (Instagram, SMS), parsing the payload SHALL produce a ChannelMessage object containing all required fields: id, channelType, senderId, tenantId, content, and timestamp.

**Validates: Requirements 1.1, 1.2, 1.3**

### Property 2: Webhook Signature Validation

*For any* webhook payload and signature pair, the signature validation SHALL return true only when the signature is cryptographically valid for the payload using the channel's secret key.

**Validates: Requirements 1.6**

### Property 3: Retry Logic Follows Exponential Backoff

*For any* sequence of N consecutive failures (where N ≤ max retries), the delay before retry N SHALL be approximately baseDelay * 2^(N-1), with jitter.

**Validates: Requirements 1.4, 3.4, 4.3**

### Property 4: Conversation Context Round-Trip

*For any* conversation context that is saved, retrieving the context by tenantId, channelType, and senderId SHALL return an equivalent context object with all messages preserved.

**Validates: Requirements 2.1**

### Property 5: Conversation Context Size Limits

*For any* conversation context, the stored messages SHALL contain at most 20 messages AND no messages older than 24 hours from the current time.

**Validates: Requirements 2.2**

### Property 6: Conversation Expiration Preserves Customer Profile

*For any* conversation that has been inactive for more than 24 hours, when a new message arrives, a new conversation SHALL be created AND the customer profile data SHALL be preserved and accessible.

**Validates: Requirements 2.3**

### Property 7: Cross-Channel Context for Identified Customers

*For any* customer with linked identifiers across multiple channels, conversation context and customer profile SHALL be accessible regardless of which channel the customer uses.

**Validates: Requirements 2.4, 11.5**

### Property 8: System Prompt Includes Tenant Configuration

*For any* tenant with AI configuration, the generated system prompt SHALL include the business name, configured tone, and any custom instructions.

**Validates: Requirements 3.2, 6.1, 6.4**

### Property 9: Response Validation Filters Inappropriate Content

*For any* LLM response, the validation function SHALL reject responses containing prohibited content patterns and accept responses that meet safety criteria.

**Validates: Requirements 3.3**

### Property 10: Rate Limiting Enforcement

*For any* tenant, API calls exceeding the configured rate limit SHALL be rejected or delayed, and calls within the limit SHALL be allowed.

**Validates: Requirements 3.6, 4.5**

### Property 11: Response Channel Matching

*For any* incoming message and generated response, the response SHALL be sent through the same channel (Instagram or SMS) that the original message arrived on.

**Validates: Requirements 4.1**

### Property 12: Channel-Specific Formatting

*For any* response content and target channel, the formatted output SHALL comply with channel constraints (SMS: segmented at 160 chars, Instagram: within message limits) while preserving semantic meaning.

**Validates: Requirements 4.2, 10.8**

### Property 13: Circuit Breaker State Transitions

*For any* external API client with circuit breaker, after N consecutive failures the circuit SHALL open, and while open, calls SHALL fail fast without attempting the external API.

**Validates: Requirements 5.5**

### Property 14: Business Hours Determination

*For any* timestamp and tenant business hours configuration, the isWithinBusinessHours function SHALL return true if and only if the timestamp falls within the configured hours for that day of week in the tenant's timezone.

**Validates: Requirements 6.5**

### Property 15: Configuration Propagation to New Conversations

*For any* tenant configuration change, new conversations created after the change SHALL use the updated configuration values.

**Validates: Requirements 6.6**

### Property 16: Tenant Data Isolation

*For any* data access operation, the operation SHALL only return data belonging to the specified tenant, and cross-tenant data access SHALL be prevented.

**Validates: Requirements 9.2**

### Property 17: Data Retention Policy Enforcement

*For any* tenant with a data retention policy, conversation data older than the retention period SHALL be deleted, and data within the retention period SHALL be preserved.

**Validates: Requirements 9.3**

### Property 18: Input Sanitization

*For any* incoming message content, the sanitization function SHALL remove or escape potentially dangerous content (XSS, injection) while preserving safe content.

**Validates: Requirements 9.4**

### Property 19: Booking Operations Integrity

*For any* booking operation (create, cancel, reschedule) executed through the Communication_Agent, the resulting booking state in the database SHALL match the requested operation, and the customer SHALL receive confirmation.

**Validates: Requirements 10.1, 10.2, 10.3, 10.4**

### Property 20: Identity Resolution Consistency

*For any* channel identifier (Instagram handle or phone number) that is linked to a customer profile, identity resolution SHALL return the same customer profile regardless of which linked identifier is used.

**Validates: Requirements 11.1, 11.2, 11.3**

### Property 21: Context Assembly Completeness

*For any* identified customer with booking history, the assembled LLM context SHALL include: customer name, upcoming bookings, relevant past bookings, and tenant business information.

**Validates: Requirements 11.6, 11.7, 12.1, 12.2, 12.6**

### Property 22: Conversation Continuity

*For any* multi-turn conversation, the context provided to the LLM SHALL include previous messages in the conversation, preventing repetitive questions about already-provided information.

**Validates: Requirements 12.7**

### Property 23: Human Handoff Trigger

*For any* request where the Communication_Agent's confidence score falls below the configured threshold, the response SHALL include an offer to connect with a human agent.

**Validates: Requirements 12.8**

### Property 24: Observability Metrics Emission

*For any* message processing operation, metrics SHALL be emitted for: processing latency, success/failure status, and the operation SHALL include a correlation ID in logs.

**Validates: Requirements 8.1, 8.2**

## Error Handling

### Error Categories

1. **Channel Errors**: Webhook parsing failures, delivery failures, rate limiting
   - Retry with exponential backoff
   - Dead letter queue for persistent failures
   - Alert tenant on repeated failures

2. **AI Service Errors**: OpenRouter API failures, timeout, rate limiting
   - Retry with exponential backoff (max 3 attempts)
   - Fallback to cached/template responses
   - Circuit breaker to prevent cascade failures

3. **Domain Errors**: Booking conflicts, invalid operations, not found
   - Return user-friendly error messages
   - Log for debugging
   - No retry (deterministic failures)

4. **Infrastructure Errors**: Database, Redis, queue failures
   - Retry with backoff
   - Circuit breaker for external dependencies
   - Graceful degradation where possible

### Error Response Strategy

```typescript
interface ErrorHandler {
  handleChannelError(error: ChannelError): Promise<ErrorResponse>;
  handleAIError(error: AIError): Promise<ErrorResponse>;
  handleDomainError(error: DomainError): Promise<ErrorResponse>;
  handleInfraError(error: InfraError): Promise<ErrorResponse>;
}

interface ErrorResponse {
  shouldRetry: boolean;
  retryDelay?: number;
  userMessage?: string;
  alertLevel: 'none' | 'warn' | 'error' | 'critical';
}
```

## Deployment Architecture (Railway)

The system is deployed on Railway for 24/7 availability with always-on services to receive webhooks instantly.

### Railway Project Structure

```mermaid
flowchart TB
    subgraph Railway["Railway Project"]
        subgraph Services["Services"]
            WEB[Web Service<br/>Next.js App<br/>Port 3000]
            WORKER[Worker Service<br/>BullMQ Processor]
        end
        
        subgraph Databases["Managed Databases"]
            PG[(PostgreSQL<br/>Primary DB)]
            REDIS[(Redis<br/>Queue + Cache)]
        end
    end
    
    subgraph External["External Services"]
        TWILIO[Twilio<br/>SMS Webhooks]
        IG[Instagram<br/>Graph API]
        OR[OpenRouter<br/>LLM API]
    end
    
    TWILIO -->|POST /api/webhooks/sms| WEB
    IG -->|POST /api/webhooks/instagram| WEB
    
    WEB --> REDIS
    WEB --> PG
    
    WORKER --> REDIS
    WORKER --> PG
    WORKER --> OR
    WORKER --> TWILIO
    WORKER --> IG
```

### Service Configuration

#### 1. Web Service (Next.js)

Handles incoming webhooks and serves the main application.

```toml
# railway.toml (web service)
[build]
builder = "nixpacks"

[deploy]
startCommand = "yarn start"
healthcheckPath = "/api/health"
healthcheckTimeout = 30
restartPolicyType = "on_failure"
restartPolicyMaxRetries = 3

[service]
internalPort = 3000
```

**Environment Variables:**
- `DATABASE_URL` - Railway PostgreSQL connection string
- `REDIS_URL` - Railway Redis connection string
- `TWILIO_WEBHOOK_SECRET` - For signature validation
- `INSTAGRAM_WEBHOOK_SECRET` - For signature validation

#### 2. Worker Service (BullMQ)

Processes queued messages and generates AI responses. Runs as a separate always-on service.

```typescript
// apps/worker/src/index.ts
import { Worker } from 'bullmq';
import { redis } from './redis';
import { processMessage } from './messageProcessor';

const worker = new Worker(
  'messages',
  async (job) => {
    await processMessage(job.data);
  },
  {
    connection: redis,
    concurrency: 5,
    limiter: {
      max: 10,
      duration: 1000,
    },
  }
);

worker.on('completed', (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} failed:`, err);
});

console.log('Worker started, waiting for jobs...');
```

```toml
# railway.toml (worker service)
[build]
builder = "nixpacks"

[deploy]
startCommand = "yarn workspace @app/worker start"
restartPolicyType = "always"
restartPolicyMaxRetries = 10

# No port needed - worker doesn't serve HTTP
```

**Environment Variables:**
- `DATABASE_URL` - Same PostgreSQL instance
- `REDIS_URL` - Same Redis instance
- `OPENROUTER_API_KEY` - For LLM inference
- `TWILIO_ACCOUNT_SID` - For sending SMS
- `TWILIO_AUTH_TOKEN` - For sending SMS

#### 3. PostgreSQL Database

Railway managed PostgreSQL for persistent storage.

- **Plan**: Starter (free tier includes $5/month credit)
- **Connection pooling**: Enabled via Railway
- **Backups**: Automatic daily backups

#### 4. Redis Instance

Railway managed Redis for message queue and caching.

- **Plan**: Starter
- **Persistence**: AOF enabled for durability
- **Max memory policy**: `allkeys-lru`

### Webhook URL Configuration

Once deployed, configure external services with your Railway URLs:

**Twilio SMS Webhook:**
```
https://your-app.up.railway.app/api/webhooks/sms
```

**Instagram Webhook:**
```
https://your-app.up.railway.app/api/webhooks/instagram
```

### Monorepo Structure Addition

```
apps/
├── web/                    # Existing Next.js app
└── worker/                 # New worker service
    ├── src/
    │   ├── index.ts        # Worker entry point
    │   ├── messageProcessor.ts
    │   └── redis.ts
    ├── package.json
    └── tsconfig.json
```

```json
// apps/worker/package.json
{
  "name": "@app/worker",
  "private": true,
  "scripts": {
    "start": "tsx src/index.ts",
    "dev": "tsx watch src/index.ts"
  },
  "dependencies": {
    "bullmq": "^5.0.0",
    "ioredis": "^5.3.0",
    "@prisma/client": "workspace:*"
  }
}
```

### Cost Estimation (Railway)

| Resource | Free Tier | Expected Usage | Monthly Cost |
|----------|-----------|----------------|--------------|
| Web Service | $5 credit | ~$3-5 | $0 (covered) |
| Worker Service | $5 credit | ~$2-4 | $0 (covered) |
| PostgreSQL | $5 credit | ~$1-2 | $0 (covered) |
| Redis | $5 credit | ~$1-2 | $0 (covered) |
| **Total** | **$5 credit** | **~$7-13** | **~$2-8/month** |

*Note: Free tier covers light usage. Scale-up costs ~$0.000463/min for compute.*

### Health Checks and Monitoring

```typescript
// apps/web/app/api/health/route.ts
import { prisma } from '@/db';
import { redis } from '@/lib/redis';

export async function GET() {
  try {
    // Check database
    await prisma.$queryRaw`SELECT 1`;
    
    // Check Redis
    await redis.ping();
    
    return Response.json({ 
      status: 'healthy',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return Response.json(
      { status: 'unhealthy', error: String(error) },
      { status: 503 }
    );
  }
}
```

### Deployment Commands

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login to Railway
railway login

# Initialize project (first time)
railway init

# Deploy web service
railway up --service web

# Deploy worker service
railway up --service worker

# View logs
railway logs --service worker
```

## Testing Strategy

### Unit Tests

Unit tests verify individual components in isolation:

- **Channel Adapters**: Parse various webhook formats, handle malformed payloads
- **Context Manager**: CRUD operations, expiration logic, size limits
- **Prompt Manager**: System prompt generation, context assembly
- **Rate Limiter**: Token bucket algorithm, per-tenant limits
- **Identity Resolver**: Matching logic, profile aggregation

### Property-Based Tests

Property-based tests verify universal properties using fast-check:

```typescript
// Example: Channel message parsing property test
import * as fc from 'fast-check';

describe('Channel Adapters', () => {
  it('Property 1: Channel Message Parsing Produces Valid Normalized Messages', () => {
    // Feature: ai-communication-agent, Property 1
    // Validates: Requirements 1.1, 1.2, 1.3
    fc.assert(
      fc.property(
        validWebhookPayloadArbitrary,
        (payload) => {
          const result = adapter.parseWebhook(payload);
          return (
            result.id !== undefined &&
            result.channelType !== undefined &&
            result.senderId !== undefined &&
            result.tenantId !== undefined &&
            result.content !== undefined &&
            result.timestamp instanceof Date
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Integration Tests

Integration tests verify component interactions:

- **Message Flow**: Webhook → Queue → Worker → AI → Delivery
- **Booking Flow**: Intent detection → Service lookup → Availability → Booking creation
- **Identity Flow**: New contact → Resolution → Profile creation/linking

### Test Configuration

- Property tests: Minimum 100 iterations per property
- Use fast-check for TypeScript property-based testing
- Mock external APIs (OpenRouter, Instagram, Twilio) in unit tests
- Use test containers for Redis/PostgreSQL in integration tests
