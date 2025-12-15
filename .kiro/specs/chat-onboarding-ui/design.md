# Design Document: Chat-Based Onboarding UI

## Overview

This design describes a fully conversational onboarding experience where users interact with Ava, an AI assistant, through a chat interface. The system replaces the traditional multi-step form-based onboarding with a natural conversation flow that collects business information, parses natural language inputs using Gemini 2.5 Flash, and presents interactive cards for data confirmation and editing.

The chat-based approach provides a more engaging, less intimidating onboarding experience. Users arrive at this chat interface after completing signup (business name, email, password are already collected). The chat onboarding focuses on: phone verification, working hours, services, third-party integrations, and deposit preferences.

## Architecture

```mermaid
graph TB
    subgraph "Frontend (Next.js)"
        UI[ChatOnboarding Component]
        MC[MessageContainer]
        IC[Interactive Cards]
        IP[InputPanel]
        PI[ProgressIndicator]
    end
    
    subgraph "State Management"
        CS[ChatState Hook]
        MS[Message Store]
        OS[Onboarding State Machine]
    end
    
    subgraph "Services"
        VS[ValidationService]
        PS[ParsingService]
        AS[AuthService]
    end
    
    subgraph "External APIs"
        LLM[LLM Provider: Gemini or OpenRouter]
        DB[(Database)]
        OAuth[OAuth Providers]
    end
    
    UI --> CS
    CS --> MS
    CS --> OS
    MC --> MS
    IC --> CS
    IP --> CS
    
    CS --> VS
    CS --> PS
    CS --> AS
    
    PS --> LLM
    AS --> DB
    AS --> OAuth
```

### Component Hierarchy

```
ChatOnboarding/
├── ProgressIndicator          # Sticky progress bar
├── MessageContainer/          # Scrollable chat area
│   ├── AvaMessage            # Ava's message bubbles
│   ├── UserMessage           # User's message bubbles
│   ├── SystemMessage         # Status notifications
│   └── InteractiveCard/      # Rich input components
│       ├── ScheduleReviewCard
│       ├── ServiceReviewCard
│       ├── IntegrationCard
│       ├── VerificationCard
│       └── QuickReplyCard
├── InputPanel/               # Bottom input area
│   ├── TextInput             # General text and phone input
│   └── SendButton
└── TypingIndicator           # Ava typing animation
```

## LLM Provider Abstraction

The system supports two LLM providers for natural language parsing:

### Gemini (via @google/genai)
- Uses Google's Gemini 2.5 Flash model
- Structured outputs via `responseMimeType: "application/json"` and `responseSchema`
- Native TypeScript schema support with Type enum
- Configured via `GOOGLE_GENAI_API_KEY` environment variable

### OpenRouter (OpenAI-compatible)
- Unified gateway to multiple LLM providers
- Uses OpenAI SDK with custom base URL
- Structured outputs via JSON mode with schema in system prompt
- Supports models like `google/gemini-2.5-flash`, `anthropic/claude-3.5-sonnet`, etc.
- Configured via `OPENROUTER_API_KEY` and `OPENROUTER_BASE_URL` environment variables

**Design Rationale**: The abstraction allows switching between providers without changing business logic. OpenRouter provides flexibility to use different models and avoid vendor lock-in, while Gemini offers native integration with better type safety. The parsing service implements a unified interface that handles provider-specific details internally.

**Provider Selection**: The system checks environment variables at runtime:
1. If `OPENROUTER_API_KEY` is set, use OpenRouter
2. Otherwise, fall back to Gemini with `GOOGLE_GENAI_API_KEY`
3. If neither is configured, return graceful error messages

## Components and Interfaces

### Message Types

```typescript
type MessageType = 
  | 'text'           // Plain text message
  | 'system'         // System notification (e.g., "Verified ✓")
  | 'schedule_card'  // Schedule review interactive card
  | 'service_card'   // Service menu interactive card
  | 'integration_card' // OAuth connection card
  | 'verification_card' // Phone verification code input
  | 'quick_reply';   // Button options (Yes/Skip)

interface Message {
  id: string;
  sender: 'ava' | 'user';
  type: MessageType;
  content: string;
  payload?: unknown;  // Type-specific data for cards
  timestamp: Date;
}
```

### Onboarding State Machine

```typescript
// Note: business_name, email, password steps are handled during signup (Identity.tsx)
// The chat onboarding starts after the user is authenticated
type OnboardingStep =
  | 'welcome'
  | 'phone'
  | 'phone_verify'
  | 'schedule'
  | 'schedule_confirm'
  | 'services'
  | 'services_confirm'
  | 'integrations'
  | 'deposits'
  | 'complete';

interface OnboardingState {
  currentStep: OnboardingStep;
  // businessName and email are available from the authenticated session
  phoneNumber: string | null;
  phoneVerified: boolean;
  schedule: DaySchedule[] | null;
  services: ServiceItem[] | null;
  integrations: {
    instagram: boolean;
    stripe: boolean;
    calendar: boolean;
  };
  depositsEnabled: boolean;
}
```

### Chat State Hook

```typescript
interface UseChatOnboarding {
  messages: Message[];
  state: OnboardingState;
  isTyping: boolean;
  inputType: 'text' | 'tel' | 'disabled';  // No email/password - handled at signup
  
  sendMessage: (content: string) => Promise<void>;
  handleCardAction: (cardId: string, action: string, data?: unknown) => Promise<void>;
  retryLastAction: () => Promise<void>;
}
```

### Validation Service

```typescript
// Note: Business name, email, and password validation are handled during signup
// The chat onboarding only needs phone number validation
interface ValidationService {
  normalizePhoneNumber(input: string): { valid: boolean; normalized: string; error?: string };
}
```

### Parsing Service (LLM Integration)

```typescript
type LLMProvider = 'gemini' | 'openrouter';

interface LLMConfig {
  provider: LLMProvider;
  apiKey: string;
  model?: string;  // Optional model override (e.g., 'google/gemini-2.5-flash' for OpenRouter)
  baseURL?: string; // Optional base URL for OpenRouter
}

interface ParsingService {
  parseSchedule(naturalLanguage: string): Promise<ParseResult<DaySchedule[]>>;
  parseServices(naturalLanguage: string): Promise<ParseResult<ServiceItem[]>>;
}

interface ParseResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}
```

### Pretty Printer Service

```typescript
interface PrettyPrinterService {
  formatSchedule(schedule: DaySchedule[]): string;
  formatServices(services: ServiceItem[]): string;
}
```

### LLM Client Implementation

```typescript
interface LLMClient {
  parseSchedule(text: string): Promise<DaySchedule[]>;
  parseServices(text: string): Promise<ServiceItem[]>;
}

class GeminiClient implements LLMClient {
  private model: GenerativeModel;
  
  constructor(apiKey: string) {
    const genAI = new GoogleGenerativeAI(apiKey);
    this.model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
  }
  
  async parseSchedule(text: string): Promise<DaySchedule[]> {
    // Use responseSchema with Type enum for structured output
  }
  
  async parseServices(text: string): Promise<ServiceItem[]> {
    // Use responseSchema with Type enum for structured output
  }
}

class OpenRouterClient implements LLMClient {
  private client: OpenAI;
  
  constructor(apiKey: string, baseURL: string, model: string) {
    this.client = new OpenAI({
      apiKey,
      baseURL,
      defaultQuery: { model }
    });
  }
  
  async parseSchedule(text: string): Promise<DaySchedule[]> {
    // Use JSON mode with schema in system prompt
  }
  
  async parseServices(text: string): Promise<ServiceItem[]> {
    // Use JSON mode with schema in system prompt
  }
}

// Factory function
function createLLMClient(): LLMClient {
  if (process.env.OPENROUTER_API_KEY) {
    return new OpenRouterClient(
      process.env.OPENROUTER_API_KEY,
      process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
      process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash'
    );
  }
  
  if (process.env.GOOGLE_GENAI_API_KEY) {
    return new GeminiClient(process.env.GOOGLE_GENAI_API_KEY);
  }
  
  throw new Error('No LLM provider configured');
}
```

## Data Models

### DaySchedule

```typescript
interface DaySchedule {
  dayOfWeek: string;      // "Monday", "Tuesday", etc.
  isOpen: boolean;        // Whether the business is open on this day
  openTime?: string;      // Opening time in "HH:MM" 24-hour format (optional if closed)
  closeTime?: string;     // Closing time in "HH:MM" 24-hour format (optional if closed)
}
```

### ServiceItem

```typescript
interface ServiceItem {
  name: string;           // Service name (e.g., "Haircut", "Color Treatment")
  price: number;          // Price in dollars (e.g., 50.00)
  durationMinutes: number; // Duration in minutes (e.g., 60)
}
```

### Message Serialization

```typescript
interface SerializedMessage {
  id: string;
  sender: 'ava' | 'user';
  type: MessageType;
  content: string;
  payload: string | null;  // JSON stringified payload
  timestamp: string;       // ISO 8601
}

function serializeMessage(message: Message): SerializedMessage;
function deserializeMessage(serialized: SerializedMessage): Message;
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Based on the acceptance criteria analysis, the following properties must hold for the chat onboarding system:

> **Note:** Business name sanitization, slug generation, email validation, and password validation are handled during signup and are not part of this chat onboarding spec.

### Property 1: Phone Number Normalization

*For any* string input to the phone normalizer, the output SHALL contain only digits with an optional leading plus sign, preserving the numeric content of the input.

**Validates: Requirements 2.2**

### Property 2: Message Serialization Round-Trip

*For any* valid Message object, serializing to JSON and then deserializing SHALL produce a Message object equivalent to the original.

**Validates: Requirements 10.1, 10.2, 10.3**

### Property 3: Schedule Parsing Round-Trip

*For any* valid DaySchedule array and any configured LLM provider (Gemini or OpenRouter), formatting to natural language text and then parsing that text SHALL produce a DaySchedule array equivalent to the original.

**Validates: Requirements 12.3, 3.2, 3.3**

### Property 4: Service Parsing Round-Trip

*For any* valid ServiceItem array and any configured LLM provider (Gemini or OpenRouter), formatting to natural language text and then parsing that text SHALL produce a ServiceItem array equivalent to the original.

**Validates: Requirements 12.4, 4.2, 4.3**

## Error Handling

### Validation Errors

| Error Type | User Message | Recovery Action |
|------------|--------------|-----------------|
| Invalid phone format | "I couldn't recognize that phone number. Try including your country code." | Re-prompt with example |
| Verification code incorrect | "That code doesn't match. Please check and try again." | Re-prompt with retry option |

### Parsing Errors

| Error Type | User Message | Recovery Action |
|------------|--------------|-----------------|
| Schedule parse failure | "I had trouble understanding your hours. Try something like '9am to 5pm on weekdays'." | Re-prompt with examples |
| Service parse failure | "I couldn't catch the prices. Try listing them like 'Haircut $50, Color $120'." | Re-prompt with examples |
| LLM API error | "I'm having trouble thinking right now. Let me try again..." | Auto-retry with backoff |
| No API key configured | "AI parsing is not configured. Please contact support." | Show manual input fallback |

### Network Errors

| Error Type | User Message | Recovery Action |
|------------|--------------|-----------------|
| API timeout | "Connection seems slow. Tap to retry." | Show retry button |
| Network offline | "You appear to be offline. Please check your connection." | Show retry when online |
| Server error | "Something went wrong on our end. Please try again." | Show retry button |

## Testing Strategy

### Dual Testing Approach

This feature requires both unit tests and property-based tests:

- **Unit tests** verify specific examples, edge cases, and UI interactions
- **Property-based tests** verify universal properties that should hold across all inputs

### Property-Based Testing Framework

The project will use **fast-check** for property-based testing in TypeScript/JavaScript. Each property test will:
- Run a minimum of 100 iterations
- Use smart generators that constrain to valid input spaces
- Be tagged with the correctness property it implements

### Test Categories

#### 1. Validation Service Tests (Property-Based)

```typescript
// Property 1: Phone normalization
// **Feature: chat-onboarding-ui, Property 1: Phone Number Normalization**
fc.assert(fc.property(fc.string(), (input) => {
  const result = normalizePhoneNumber(input);
  expect(result.normalized).toMatch(/^\+?[0-9]*$/);
}));
```

#### 2. Serialization Tests (Property-Based)

```typescript
// Property 2: Message round-trip
// **Feature: chat-onboarding-ui, Property 2: Message Serialization Round-Trip**
fc.assert(fc.property(messageArb, (message) => {
  const serialized = serializeMessage(message);
  const deserialized = deserializeMessage(serialized);
  expect(deserialized).toEqual(message);
}));
```

#### 3. Parsing Round-Trip Tests (Property-Based)

```typescript
// Property 3: Schedule round-trip (test with both providers)
// **Feature: chat-onboarding-ui, Property 3: Schedule Parsing Round-Trip**
describe.each(['gemini', 'openrouter'])('with %s provider', (provider) => {
  fc.assert(fc.property(scheduleArb, async (schedule) => {
    const formatted = formatSchedule(schedule);
    const parsed = await parseSchedule(formatted);
    expect(parsed.data).toEqual(schedule);
  }));
});

// Property 4: Service round-trip (test with both providers)
// **Feature: chat-onboarding-ui, Property 4: Service Parsing Round-Trip**
describe.each(['gemini', 'openrouter'])('with %s provider', (provider) => {
  fc.assert(fc.property(servicesArb, async (services) => {
    const formatted = formatServices(services);
    const parsed = await parseServices(formatted);
    expect(parsed.data).toEqual(services);
  }));
});
```

#### 4. Unit Tests (Example-Based)

- Welcome message content verification
- Input field focus behavior
- Typing indicator display
- Interactive card rendering
- OAuth flow initiation
- Progress indicator updates
- Completion redirect timing

### Test File Organization

```
apps/web/app/
├── lib/
│   ├── validation.ts
│   ├── validation.test.ts           # Unit tests
│   └── validation.property.test.ts  # Property tests
├── lib/
│   ├── genai.ts
│   ├── genai.test.ts               # Unit tests
│   └── genai.property.test.ts      # Property tests (round-trip)
├── components/onboarding/
│   ├── ChatOnboarding.tsx
│   ├── ChatOnboarding.test.tsx     # Component unit tests
│   └── message-serialization.property.test.ts
```
