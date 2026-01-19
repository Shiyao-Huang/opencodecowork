# Cowork Testing Framework

## Test Setup

```typescript
// test/setup.ts
import { CoworkEngine } from '../engine'
import { CoworkTools } from '../tools'
import { createMockFile, cleanupMockFiles } from './helpers/test-utils'
```

### Mock Implementations

```typescript
// Mock implementations for testing
export class MockAgent {
  async execute(prompt: string): Promise<string> {
    return `Executed: ${prompt}`
  }
}

export class MockTransport {
  connected: boolean = true
  async send(message: any): Promise<void> {
    // Mock send
  }
}

export class MockCrypto {
  async generateKeyPair(): Promise<{ publicKey: string; privateKey: string }> {
    return {
      publicKey: `pub_${Date.now()}`,
      privateKey: `priv_${Date.now()}`,
    }
  }
}
```

---

## Test Configuration

```json
{
  "testEnvironment": "development",
  "mockExternalDependencies": false,
  "timeoutMs": 5000,
  "cleanupAfterTest": true
}
```

---

## Running Tests

```bash
# Run specific test file
bun test packages/opencode/src/cowork/tests/unit/engine.test.ts

# Run all unit tests
bun test packages/opencode/src/cowork/tests/unit

# Run with coverage
bun test --coverage packages/opencode/src/cowork/tests/unit
```
