# Chat Onboarding Session Persistence

This document explains how session persistence works in the chat-based onboarding flow.

## Overview

Session persistence allows users to reload the page or navigate away and return to their onboarding session without losing progress. The system automatically saves messages and the current step after each interaction.

## Architecture

### Components

1. **OnboardingService** (`packages/features/src/onboarding/OnboardingService.ts`)
   - `saveSession(tenantId, messages, currentStep)` - Serializes and saves messages
   - `loadSession(tenantId)` - Loads and deserializes messages

2. **OnboardingRepository** (`packages/features/src/onboarding/OnboardingRepository.ts`)
   - `saveSession(data)` - Persists to database using upsert
   - `loadSession(tenantId)` - Retrieves from database

3. **tRPC Router** (`packages/trpc/src/server/routers/onboardingRouter.ts`)
   - `saveSession` mutation - Handles serialization for tRPC transmission
   - `loadSession` query - Handles deserialization for tRPC response

4. **useOnboardingStateMachine** (`apps/web/app/hooks/useOnboardingStateMachine.ts`)
   - Calls `onSaveSession` callback after each state change
   - Calls `onLoadSession` callback on mount to restore state

5. **ChatOnboardingPage** (`apps/web/app/app/[tenant]/onboarding/chat/page.tsx`)
   - Integrates tRPC with state machine
   - Handles message serialization/deserialization for transmission

## Data Flow

### Saving Session

```
User Action
  ↓
State Machine Update
  ↓
saveSession callback (useOnboardingStateMachine)
  ↓
tRPC saveSession mutation (ChatOnboardingPage)
  ↓
Serialize messages to SerializedMessage format
  ↓
OnboardingService.saveSession
  ↓
OnboardingRepository.saveSession
  ↓
Database (OnboardingSession table)
```

### Loading Session

```
Page Mount
  ↓
tRPC loadSession query (ChatOnboardingPage)
  ↓
OnboardingService.loadSession
  ↓
OnboardingRepository.loadSession
  ↓
Database (OnboardingSession table)
  ↓
Deserialize messages from JSON
  ↓
onLoadSession callback (useOnboardingStateMachine)
  ↓
State Machine Restoration
  ↓
UI Update
```

## Message Serialization

Messages are serialized for storage and transmission:

### Message Type
```typescript
interface Message {
  id: string;
  sender: 'ava' | 'user';
  type: MessageType;
  content: string;
  payload?: unknown;  // Complex objects
  timestamp: Date;
}
```

### Serialized Message Type
```typescript
interface SerializedMessage {
  id: string;
  sender: 'ava' | 'user';
  type: MessageType;
  content: string;
  payload: string | null;  // JSON stringified
  timestamp: string;       // ISO 8601 format
}
```

### Serialization Process

1. **Payload**: `JSON.stringify(payload)` or `null`
2. **Timestamp**: `timestamp.toISOString()`
3. **Other fields**: Copied as-is

### Deserialization Process

1. **Payload**: `JSON.parse(payload)` or `undefined`
2. **Timestamp**: `new Date(timestamp)`
3. **Other fields**: Copied as-is

## Database Schema

```prisma
model OnboardingSession {
  id          String   @id @default(cuid())
  tenantId    String   @unique
  currentStep String
  messages    Json     // Stringified array of messages
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  tenant      Tenant   @relation(fields: [tenantId], references: [id])
  
  @@index([tenantId])
}
```

## Usage Example

### In a Page Component

```typescript
import { trpc } from '@avabooking/trpc/react';
import { useOnboardingStateMachine } from '@/hooks/useOnboardingStateMachine';

export default function ChatOnboardingPage() {
  const tenantId = session?.user?.tenantId;
  
  // tRPC hooks
  const saveSessionMutation = trpc.onboarding.saveSession.useMutation();
  const { data: loadedSession } = trpc.onboarding.loadSession.useQuery(
    { tenantId: tenantId || '' },
    { enabled: !!tenantId }
  );

  // Save callback
  const handleSaveSession = useCallback(
    async (messages: Message[], currentStep: OnboardingStep) => {
      if (!tenantId) return;
      const serializedMessages = messages.map(serializeMessage);
      await saveSessionMutation.mutateAsync({
        tenantId,
        messages: serializedMessages,
        currentStep,
      });
    },
    [tenantId, saveSessionMutation]
  );

  // Load callback
  const handleLoadSession = useCallback(async () => {
    if (!loadedSession) return null;
    const messages = loadedSession.messages.map(deserializeMessage);
    return {
      messages,
      currentStep: loadedSession.currentStep as OnboardingStep,
    };
  }, [loadedSession]);

  // Initialize state machine
  const { state, startOnboarding } = useOnboardingStateMachine({
    onSaveSession: handleSaveSession,
    onLoadSession: handleLoadSession,
  });

  // Start onboarding (will load session if exists)
  useEffect(() => {
    if (tenantId) {
      startOnboarding();
    }
  }, [tenantId, startOnboarding]);

  return <ChatContainer initialMessages={state.messages} />;
}
```

## Error Handling

### Save Failures

- Session save failures are logged but don't block the flow
- User can continue onboarding even if persistence fails
- Next successful save will update the session

### Load Failures

- Malformed JSON is handled gracefully (returns empty array)
- Missing session returns `null` (starts fresh)
- Parse errors are logged for debugging

### Network Errors

- tRPC handles retries automatically
- User sees loading state during queries
- Mutations can be retried manually

## Testing

### Unit Tests

See `packages/features/src/onboarding/__tests__/OnboardingService.session.test.ts`

Tests cover:
- Message serialization
- Message deserialization
- Round-trip preservation
- Error handling (malformed JSON, missing session)
- Payload handling

### Integration Tests

To test session persistence end-to-end:

1. Start onboarding flow
2. Complete a few steps
3. Reload the page
4. Verify messages and step are restored

## Performance Considerations

### Debouncing

Currently, session is saved after every state change. For high-frequency updates, consider:

```typescript
const debouncedSave = useMemo(
  () => debounce(handleSaveSession, 1000),
  [handleSaveSession]
);
```

### Message Limit

If message history grows large (>100 messages), consider:

1. Pagination in the UI
2. Truncating old messages in storage
3. Compressing message data

### Caching

tRPC query caching is configured with:
- `staleTime: 5000` (5 seconds)
- `refetchOnWindowFocus: false`
- `refetchOnMount: false` (for session load)

## Security

### Access Control

- tRPC procedures verify `ctx.user.tenantId` matches requested `tenantId`
- Only authenticated users can access session data
- Sessions are scoped to tenant (no cross-tenant access)

### Data Sanitization

- User input is sanitized before storage
- Payload data is validated before deserialization
- No sensitive data (passwords, tokens) in messages

## Future Enhancements

1. **Compression**: Compress message JSON for large sessions
2. **Expiration**: Auto-delete sessions after 30 days
3. **Versioning**: Handle schema changes gracefully
4. **Offline Support**: Use IndexedDB for offline persistence
5. **Conflict Resolution**: Handle concurrent sessions from multiple devices
