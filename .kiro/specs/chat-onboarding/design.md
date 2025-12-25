# Design Document: Chat-Based Onboarding

## Overview

The chat-based onboarding system replaces the traditional multi-step form flow with a conversational interface guided by Ava, an AI assistant. The design emphasizes natural language interaction while maintaining structured data collection through a hybrid approach: users describe their needs in plain text, the system parses this using LLMs with structured outputs, and interactive cards allow refinement of the parsed data.

The architecture separates concerns into three layers:
1. **UI Layer**: React components for chat interface, message bubbles, interactive cards, and typing indicators
2. **Service Layer**: Business logic for conversation flow, state management, and data persistence
3. **Integration Layer**: LLM providers (Gemini/OpenRouter), OAuth flows, and database operations

This design prioritizes:
- **Type safety**: Structured outputs from LLMs ensure predictable data formats
- **Flexibility**: Support for multiple LLM providers with graceful fallbacks
- **User experience**: Natural language input with visual confirmation via interactive cards
- **Testability**: Clear boundaries between parsing, formatting, and persistence logic

## Architecture

### Component Hierarchy

```
ChatOnboardingPage
├── ChatContainer
│   ├── ProgressIndicator
│   ├── MessageList
│   │   ├── MessageBubble (Ava)
│   │   ├── MessageBubble (User)
│   │   ├── TypingIndicator
│   │   └── InteractiveCard
│   │       ├── ScheduleEditor
│   │       ├── ServiceEditor
│   │       ├── IntegrationCard
│   │       └── QuickReplyButtons
│   └── ChatInput
└── OnboardingStateMachine
```

### Data Flow

1. **User Input** → ChatInput component
2. **Input Validation** → OnboardingService validates and sanitizes
3. **LLM Parsing** (if needed) → LLMService calls provider with structured output schema
4. **State Update** → OnboardingStateMachine transitions to next step
5. **UI Rendering** → MessageList displays Ava's response + Interactive Card
6. **User Confirmation** → Interactive Card allows editing
7. **Persistence** → OnboardingService saves to database via repositories

### State Machine

The onboarding flow follows a linear state machine with these states:

```
WELCOME → PHONE_VERIFICATION → SCHEDULE_INPUT → SCHEDULE_CONFIRM → 
SERVICE_INPUT → SERVICE_CONFIRM → INTEGRATIONS → DEPOSITS → COMPLETE
```

Each state defines:
- Expected user input type (text, card interaction, button click)
- Validation rules
- Next state transition
- Ava's prompt message

## Components and Interfaces

### Core Components

#### ChatContainer
```typescript
interface ChatContainerProps {
  tenantId: string;
  userId: string;
  initialMessages?: Message[];
}

// Manages message list, scroll behavior, and input handling
// Coordinates between OnboardingService and UI components
```

#### MessageBubble
```typescript
interface MessageBubbleProps {
  message: Message;
  sender: 'ava' | 'user';
  timestamp: Date;
  avatar?: string;
}

interface Message {
  id: string;
  content: string;
  sender: 'ava' | 'user';
  timestamp: Date;
  metadata?: MessageMetadata;
}

interface MessageMetadata {
  cardType?: 'schedule' | 'service' | 'integration' | 'quickReply';
  cardData?: unknown;
  error?: string;
}
```

#### InteractiveCard
```typescript
interface InteractiveCardProps {
  type: 'schedule' | 'service' | 'integration' | 'quickReply';
  data: unknown;
  onConfirm: (data: unknown) => void;
  onEdit?: (data: unknown) => void;
  onSkip?: () => void;
}
```

#### ScheduleEditor
```typescript
interface ScheduleEditorProps {
  schedule: DaySchedule[];
  onChange: (schedule: DaySchedule[]) => void;
  onConfirm: (schedule: DaySchedule[]) => void;
}

// Displays 7-day week grid with toggle switches and time pickers
// Validates that openTime < closeTime
// Allows bulk operations (e.g., "Set all weekdays to 9-5")
```

#### ServiceEditor
```typescript
interface ServiceEditorProps {
  services: ServiceItem[];
  onChange: (services: ServiceItem[]) => void;
  onConfirm: (services: ServiceItem[]) => void;
}

// Displays list of services with inline editing
// Allows add/remove operations
// Validates price > 0 and durationMinutes > 0
```

### Service Layer

#### OnboardingService
```typescript
class OnboardingService {
  constructor(
    private llmService: LLMService,
    private tenantRepository: TenantRepository,
    private availabilityRepository: AvailabilityRepository,
    private serviceRepository: ServiceRepository
  ) {}

  async parseSchedule(input: string): Promise<DaySchedule[]>;
  async parseServices(input: string): Promise<ServiceItem[]>;
  async saveSchedule(tenantId: string, schedule: DaySchedule[]): Promise<void>;
  async saveServices(tenantId: string, services: ServiceItem[]): Promise<void>;
  async completeOnboarding(tenantId: string): Promise<void>;
  
  // Phone verification
  async sendVerificationCode(phone: string): Promise<void>;
  async verifyCode(phone: string, code: string): Promise<boolean>;
  
  // Integration helpers
  async initiateOAuth(provider: 'instagram' | 'stripe' | 'google'): Promise<string>;
  async handleOAuthCallback(provider: string, code: string): Promise<void>;
}
```

#### LLMService
```typescript
interface LLMProvider {
  parseSchedule(input: string): Promise<DaySchedule[]>;
  parseServices(input: string): Promise<ServiceItem[]>;
}

class GeminiProvider implements LLMProvider {
  constructor(private apiKey: string) {}
  
  async parseSchedule(input: string): Promise<DaySchedule[]> {
    // Uses @google/genai with responseSchema
  }
  
  async parseServices(input: string): Promise<ServiceItem[]> {
    // Uses @google/genai with responseSchema
  }
}

class OpenRouterProvider implements LLMProvider {
  constructor(private apiKey: string) {}
  
  async parseSchedule(input: string): Promise<DaySchedule[]> {
    // Uses OpenAI SDK with JSON mode
  }
  
  async parseServices(input: string): Promise<ServiceItem[]> {
    // Uses OpenAI SDK with JSON mode
  }
}

class LLMService {
  private provider: LLMProvider;
  
  constructor() {
    // Check OPENROUTER_API_KEY first, then GOOGLE_GENAI_API_KEY
    if (process.env.OPENROUTER_API_KEY) {
      this.provider = new OpenRouterProvider(process.env.OPENROUTER_API_KEY);
    } else if (process.env.GOOGLE_GENAI_API_KEY) {
      this.provider = new GeminiProvider(process.env.GOOGLE_GENAI_API_KEY);
    } else {
      throw new Error('No LLM provider configured');
    }
  }
  
  async parseSchedule(input: string): Promise<DaySchedule[]> {
    return this.provider.parseSchedule(input);
  }
  
  async parseServices(input: string): Promise<ServiceItem[]> {
    return this.provider.parseServices(input);
  }
}
```

#### MessageSerializer
```typescript
class MessageSerializer {
  static serialize(message: Message): string {
    // Uses a distinctive marker for BigInt values to prevent false positives
    // Marker format: { __type: 'bigint', value: '123' }
    return JSON.stringify(message, (key, value) => {
      if (typeof value === 'bigint') {
        return { __type: 'bigint', value: value.toString() };
      }
      return value;
    });
  }
  
  static deserialize(json: string): Message {
    return JSON.parse(json, (key, value) => {
      // Only restore BigInt if it has the distinctive marker
      if (value && typeof value === 'object' && value.__type === 'bigint') {
        return BigInt(value.value);
      }
      return value;
    });
  }
}
```

#### PrettyPrinter
```typescript
class PrettyPrinter {
  static formatSchedule(schedule: DaySchedule[]): string {
    // Example output: "Monday-Friday 9:00 AM - 5:00 PM, Saturday 10:00 AM - 2:00 PM, Sunday closed"
  }
  
  static formatServices(services: ServiceItem[]): string {
    // Example output: "Haircut ($50, 60 min), Color Treatment ($120, 90 min)"
  }
}
```

## Data Models

### Database Schema Extensions

The existing Prisma schema needs these additions:

```prisma
model Tenant {
  // ... existing fields
  onboardingCompleted Boolean @default(false)
  onboardingCompletedAt DateTime?
  phoneNumber String?
  phoneVerified Boolean @default(false)
  depositEnabled Boolean @default(false)
}

model OnboardingSession {
  id String @id @default(cuid())
  tenantId String
  tenant Tenant @relation(fields: [tenantId], references: [id])
  currentStep String
  messages Json // Array of serialized Message objects
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  @@index([tenantId])
}

model Availability {
  // ... existing fields
  // Ensure we can store per-day schedules
}

model Service {
  // ... existing fields
  // Ensure we have name, price, durationMinutes
}
```

### TypeScript Types

```typescript
// From requirements document
interface DaySchedule {
  dayOfWeek: string;
  isOpen: boolean;
  openTime?: string;
  closeTime?: string;
}

interface ServiceItem {
  name: string;
  price: number;
  durationMinutes: number;
}

// Additional types
type OnboardingStep = 
  | 'WELCOME'
  | 'PHONE_VERIFICATION'
  | 'SCHEDULE_INPUT'
  | 'SCHEDULE_CONFIRM'
  | 'SERVICE_INPUT'
  | 'SERVICE_CONFIRM'
  | 'INTEGRATIONS'
  | 'DEPOSITS'
  | 'COMPLETE';

interface OnboardingState {
  currentStep: OnboardingStep;
  phoneNumber?: string;
  phoneVerified: boolean;
  schedule?: DaySchedule[];
  services?: ServiceItem[];
  integrationsConnected: {
    instagram: boolean;
    stripe: boolean;
    googleCalendar: boolean;
  };
  depositEnabled: boolean;
}
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Typing indicator precedes Ava messages
*For any* message sent by Ava, the typing indicator must appear before the message is displayed in the chat interface.
**Validates: Requirements 1.2**

### Property 2: Phone number normalization consistency
*For any* phone number input with various formatting (spaces, dashes, parentheses), the normalization function must remove all non-numeric characters except a leading plus sign, producing a consistent format.
**Validates: Requirements 2.2**

### Property 3: Valid phone triggers verification
*For any* valid phone number submitted, the system must initiate the verification code flow.
**Validates: Requirements 2.3**

### Property 4: Incorrect verification codes allow retry
*For any* incorrect verification code entered, the system must display an error message and allow the user to retry without losing context.
**Validates: Requirements 2.5**

### Property 5: Successful verification shows confirmation
*For any* successful phone verification, the chat interface must display a confirmation message.
**Validates: Requirements 2.6**

### Property 6: Schedule parsing requests correct schema
*For any* schedule text input, the LLM request must include the DaySchedule array structure as the expected output schema.
**Validates: Requirements 3.3**

### Property 7: Successful schedule parsing displays card
*For any* successful schedule parse result, the chat interface must display an interactive card with the interpreted schedule.
**Validates: Requirements 3.4**

### Property 8: Failed schedule parsing prompts rephrase
*For any* schedule parsing failure, the system must ask the user to rephrase and provide example formats.
**Validates: Requirements 3.5**

### Property 9: Schedule confirmation persists data
*For any* confirmed schedule from the interactive card, the system must persist the availability data to the tenant's database record.
**Validates: Requirements 3.8**

### Property 10: Service parsing requests correct schema
*For any* service text input, the LLM request must include the ServiceItem array structure as the expected output schema.
**Validates: Requirements 4.3**

### Property 11: Successful service parsing displays card
*For any* successful service parse result, the chat interface must display an interactive card with the interpreted services.
**Validates: Requirements 4.4**

### Property 12: Failed service parsing prompts rephrase
*For any* service parsing failure, the system must ask the user to rephrase and provide example formats.
**Validates: Requirements 4.5**

### Property 13: Service confirmation persists data
*For any* confirmed service list from the interactive card, the system must persist the service data to the tenant's database record.
**Validates: Requirements 4.8**

### Property 13a: Default service values pass validation
*For any* newly added service in the service editor, the default values must pass all validation requirements without user modification.
**Validates: Requirements 4.8**

### Property 14: Integration connect initiates OAuth
*For any* integration card (Instagram, Stripe, Google Calendar), tapping the connect button must initiate the OAuth flow for that specific service.
**Validates: Requirements 5.4**

### Property 15: Integration skip advances flow
*For any* integration card, tapping the skip button must advance the onboarding flow to the next step without connecting the service.
**Validates: Requirements 5.5**

### Property 16: Successful integration shows confirmation
*For any* successful OAuth integration completion, the chat interface must display a success confirmation message.
**Validates: Requirements 5.6**

### Property 17: Deposit enablement conditional on Stripe
*For any* user selection of "Yes" for deposits, if Stripe is not already connected, the system must prompt for Stripe connection before enabling deposits.
**Validates: Requirements 6.2**

### Property 18: Deposit preference persists
*For any* deposit enablement action, the system must update the tenant's deposit preference in the database.
**Validates: Requirements 6.4**

### Property 19: Invalid input shows friendly error
*For any* invalid user input, the system must display a friendly error message that explains the specific issue.
**Validates: Requirements 7.1**

### Property 20: Error preserves input
*For any* error occurrence, the chat interface must preserve the user's previous input to allow easy correction.
**Validates: Requirements 7.2**

### Property 21: Validation failure provides guidance
*For any* validation failure, the system must provide specific guidance on the expected input format.
**Validates: Requirements 7.3**

### Property 22: Network error shows retry
*For any* network error, the chat interface must display a retry option to the user.
**Validates: Requirements 7.4**

### Property 23: Retry resumes from failed step
*For any* error retry action, the system must resume the onboarding flow from the step that failed, preserving all previous state.
**Validates: Requirements 7.5**

### Property 24: Step completion updates progress
*For any* onboarding step completion, the progress indicator must update to reflect the advancement.
**Validates: Requirements 8.2**

### Property 25: Progress indicator remains visible during scroll
*For any* scroll position in the chat history, the progress indicator must remain visible on screen.
**Validates: Requirements 8.3**

### Property 26: Completion marks onboarding finished
*For any* onboarding completion, the system must mark the onboarding as finished in the tenant's database record.
**Validates: Requirements 9.2**

### Property 27: Message serialization round-trip
*For any* message object, serializing then deserializing must produce an equivalent message object with the same content, sender, timestamp, and metadata.
**Validates: Requirements 10.3**

### Property 27a: BigInt serialization uses distinctive marker
*For any* message payload containing BigInt values, the serialization must use a distinctive marker (not just 'n' suffix) that prevents false-positive restoration of legitimate string values.
**Validates: Requirements 10.4**

### Property 27b: String values matching BigInt patterns preserved
*For any* message payload containing string values that match BigInt patterns (e.g., "100n", "42n"), the round-trip serialization must preserve them as strings without converting to BigInt.
**Validates: Requirements 10.5**

### Property 28: LLM response validation
*For any* LLM provider response, the system must validate that the JSON structure matches the expected TypeScript interface (DaySchedule[] or ServiceItem[]).
**Validates: Requirements 11.6**

### Property 29: Malformed LLM response handling
*For any* malformed JSON response from the LLM provider, the system must handle the error gracefully and prompt the user to rephrase their input.
**Validates: Requirements 11.7**

### Property 30: Parse requests include examples
*For any* natural language parsing request to the LLM, the system must include example formats in the prompt to improve parsing accuracy.
**Validates: Requirements 11.8**

### Property 31: Schedule format-parse round-trip
*For any* valid DaySchedule array, formatting it to human-readable text then parsing that text back must produce an equivalent schedule structure.
**Validates: Requirements 12.3**

### Property 32: Service format-parse round-trip
*For any* valid ServiceItem array, formatting it to human-readable text then parsing that text back must produce an equivalent service list structure.
**Validates: Requirements 12.4**

## Error Handling

### Input Validation Errors
- **Phone number format**: Display "Please enter a valid phone number (e.g., +1 234-567-8900)"
- **Verification code**: Display "That code doesn't match. Please try again."
- **Empty input**: Display "I didn't catch that. Could you try again?"

### LLM Parsing Errors
- **Malformed JSON**: Catch JSON parse errors and prompt user to rephrase
- **Schema mismatch**: Validate response structure and request clarification if fields are missing
- **API timeout**: Display "I'm having trouble understanding that. Could you rephrase it?" with retry option

### Network Errors
- **OAuth callback failure**: Display "Connection failed. Would you like to try again?"
- **Database save failure**: Retry with exponential backoff, display error after 3 attempts
- **LLM API unavailable**: Display "I'm having trouble connecting. Please try again in a moment."

### State Recovery
- All onboarding state is persisted to `OnboardingSession` table after each step
- On page reload, restore from database and resume at current step
- Message history is preserved and displayed on reload

### Error Boundaries
- React Error Boundary wraps ChatContainer to catch rendering errors
- Display friendly "Something went wrong" message with refresh option
- Log errors to monitoring service for debugging

## Testing Strategy

### Unit Testing

We will use **Vitest** for unit testing with the following focus areas:

**Component Tests:**
- MessageBubble renders correctly with different message types
- ScheduleEditor validates time constraints (openTime < closeTime)
- ServiceEditor validates positive prices and durations
- TypingIndicator animation behavior
- ProgressIndicator displays correct step

**Service Tests:**
- OnboardingService state transitions
- Phone number normalization logic
- Message serialization/deserialization
- PrettyPrinter output format

**Integration Tests:**
- OAuth flow initiation and callback handling
- Database persistence operations
- LLM provider fallback logic (Gemini → OpenRouter)

### Property-Based Testing

We will use **fast-check** for property-based testing with a minimum of **100 iterations** per test. Each property-based test must be tagged with a comment explicitly referencing the correctness property from this design document using the format: `**Feature: chat-onboarding, Property {number}: {property_text}**`

**Key Properties to Test:**

1. **Message Serialization Round-Trip (Property 27, 27a, 27b)**
   - Generate random Message objects with various content, senders, timestamps, and metadata
   - Include payloads with BigInt values
   - Include payloads with string values matching BigInt patterns (e.g., "100n", "42n")
   - Verify serialize → deserialize produces equivalent object
   - Verify BigInt values are correctly restored
   - Verify string values matching BigInt patterns remain as strings

2. **Phone Number Normalization (Property 2)**
   - Generate random phone numbers with various formatting
   - Verify normalization produces consistent format

3. **Schedule Format-Parse Round-Trip (Property 31)**
   - Generate random DaySchedule arrays
   - Verify format → parse produces equivalent structure
   - This is critical for validating the parser

4. **Service Format-Parse Round-Trip (Property 32)**
   - Generate random ServiceItem arrays
   - Verify format → parse produces equivalent structure
   - This is critical for validating the parser

5. **Error Preservation (Property 20)**
   - Generate random error scenarios
   - Verify user input is preserved after error

6. **State Recovery (Property 23)**
   - Generate random onboarding states
   - Verify retry resumes from correct step

**Test Configuration:**
```typescript
// Example property test structure
import fc from 'fast-check';

describe('MessageSerializer', () => {
  it('should round-trip messages correctly', () => {
    /**
     * Feature: chat-onboarding, Property 27: Message serialization round-trip
     * For any message object, serializing then deserializing must produce an equivalent message object
     */
    fc.assert(
      fc.property(
        fc.record({
          id: fc.string(),
          content: fc.string(),
          sender: fc.constantFrom('ava', 'user'),
          timestamp: fc.date(),
          metadata: fc.option(fc.object())
        }),
        (message) => {
          const serialized = MessageSerializer.serialize(message);
          const deserialized = MessageSerializer.deserialize(serialized);
          expect(deserialized).toEqual(message);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### End-to-End Testing

We will use **Playwright** for E2E testing:

**Happy Path:**
1. Navigate to onboarding page
2. Complete phone verification
3. Enter schedule in natural language
4. Confirm schedule in interactive card
5. Enter services in natural language
6. Confirm services in interactive card
7. Skip all integrations
8. Skip deposits
9. Verify redirect to dashboard

**Error Scenarios:**
- Invalid phone number handling
- Incorrect verification code retry
- LLM parsing failure recovery
- Network error retry
- Page reload state recovery

### Manual Testing Checklist

- [ ] Typing indicator animation feels natural
- [ ] Interactive cards are visually appealing and intuitive
- [ ] Progress indicator updates smoothly
- [ ] Error messages are friendly and helpful
- [ ] Mobile responsive design works correctly
- [ ] Accessibility: keyboard navigation works
- [ ] Accessibility: screen reader announces messages correctly

## Implementation Notes

### LLM Provider Configuration

**Gemini Setup:**
```typescript
import { GoogleGenerativeAI } from '@google/genai';

const genai = new GoogleGenerativeAI(process.env.GOOGLE_GENAI_API_KEY);
const model = genai.getGenerativeModel({
  model: 'gemini-2.0-flash-exp',
  generationConfig: {
    responseSchema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dayOfWeek: { type: 'string' },
          isOpen: { type: 'boolean' },
          openTime: { type: 'string' },
          closeTime: { type: 'string' }
        },
        required: ['dayOfWeek', 'isOpen']
      }
    },
    responseMimeType: 'application/json'
  }
});
```

**OpenRouter Setup:**
```typescript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: 'https://openrouter.ai/api/v1'
});

const response = await openai.chat.completions.create({
  model: 'google/gemini-2.0-flash-exp:free',
  messages: [
    {
      role: 'system',
      content: `Parse the user's schedule description into JSON matching this schema:
      [{ dayOfWeek: string, isOpen: boolean, openTime?: string, closeTime?: string }]`
    },
    { role: 'user', content: userInput }
  ],
  response_format: { type: 'json_object' }
});
```

### Performance Considerations

- **Message rendering**: Use React.memo for MessageBubble to prevent unnecessary re-renders
- **Scroll performance**: Virtualize message list if history exceeds 50 messages
- **LLM latency**: Show typing indicator immediately, timeout after 10 seconds
- **Database writes**: Debounce interactive card edits to avoid excessive saves

### Security Considerations

- **Input sanitization**: Sanitize all user text input before displaying to prevent XSS
- **Phone verification**: Use rate limiting to prevent abuse (max 3 codes per 10 minutes)
- **OAuth state**: Use CSRF tokens in OAuth flows
- **API keys**: Never expose LLM API keys to client, all calls go through backend API routes

### Accessibility

- **ARIA labels**: Add aria-label to all interactive elements
- **Keyboard navigation**: Ensure Tab key navigates through cards and buttons
- **Screen reader**: Announce new messages with aria-live regions
- **Focus management**: Auto-focus input after card confirmation
- **Color contrast**: Ensure WCAG AA compliance for all text

### Internationalization

While initial implementation is English-only, the architecture supports future i18n:
- Ava's messages stored in translation files
- Error messages use translation keys
- Date/time formatting uses locale-aware functions
- Number formatting (prices) uses Intl.NumberFormat

## Future Enhancements

1. **Voice Input**: Allow users to speak their schedule/services instead of typing
2. **Smart Suggestions**: Suggest common schedules based on business type
3. **Bulk Import**: Allow CSV upload for services
4. **Onboarding Analytics**: Track where users drop off or struggle
5. **A/B Testing**: Test different Ava personalities and conversation flows
6. **Multi-language Support**: Translate Ava's messages and support non-English input
7. **Resume Later**: Allow users to save progress and return later
8. **Onboarding Templates**: Pre-fill based on business type (salon, gym, etc.)
