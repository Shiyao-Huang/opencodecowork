# Cowork Remote Implementation (Happylib)

## Architecture Overview

### Remote Protocol Design

Based on Happylib's encrypted sync architecture:

```
┌─────────────────────────────────────────────────────────────┐
│                    Remote Sync Layer                     │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  Encryption Layer (End-to-End Encrypted)     │  │
│  │  ┌────────────┐  ┌────────────┐  ┌───────────┐│  │
│  │  │ Realtime    │  │  Voice      │  │  File      ││  │
│  │  │ Session     │  │  Session     │  │  Sync      ││  │
│  │  └────────────┘  └────────────┘  └───────────┘│  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### Core Components

```
packages/opencode/src/cowork/remote/
├── sync/           # Synchronization engine
│   ├── realtime.ts # Realtime session management
│   ├── crypto.ts   # Encryption/decryption
│   └── transport.ts # Transport layer (WebSocket/HTTP)
├── session/        # Remote session persistence
├── auth.ts         # Authentication and authorization
└── types.ts        # Remote-specific types
```

### Integration with Happylib

From Happylib analysis:

1. **RealtimeSession.ts** - Voice and realtime session management
2. **Encrypted transport** - End-to-end encryption
3. **Device switching** - Seamless device handoff
4. **Push notifications** - Task completion alerts

---

## Implementation Plan

### 1. Realtime Session Management (`sync/realtime.ts`)

```typescript
// Realtime session state
export interface RealtimeSession {
  id: string
  status: 'idle' | 'active' | 'paused' | 'error'
  deviceId: string
  startTime?: number
  lastActivity?: number
  context?: string
}

export class RealtimeSessionManager {
  private currentSession: RealtimeSession | null = null
  private sessions: Map<string, RealtimeSession> = new Map()

  // Start realtime session
  async startSession(options: StartSessionOptions): Promise<RealtimeSession>

  // Switch devices
  async switchToDevice(deviceId: string): Promise<void>

  // End session
  async endSession(sessionId: string): Promise<void>
}
```

### 2. Encryption Layer (`sync/crypto.ts`)

```typescript
// Encryption utilities
export class CryptoManager {
  // Generate key pair
  async generateKeyPair(): Promise<CryptoKeyPair>

  // Encrypt data
  async encrypt(data: string, publicKey: string): Promise<string>

  // Decrypt data
  async decrypt(encrypted: string, privateKey: string): Promise<string>

  // Sign data
  async sign(data: string, privateKey: string): Promise<string>

  // Verify signature
  async verify(data: string, signature: string, publicKey: string): Promise<boolean>
}
```

### 3. Transport Layer (`sync/transport.ts`)

```typescript
// Transport abstraction
export interface Transport {
  connect(url: string): Promise<void>
  disconnect(): Promise<void>
  send(data: any): Promise<void>
  onMessage(callback: (data: any) => void): void
  onStatus(callback: (status: ConnectionStatus) => void): void
}

// WebSocket transport
export class WebSocketTransport implements Transport {
  // Real-time bidirectional communication
}

// HTTP transport
export class HTTPTransport implements Transport {
  // Request-response pattern for sync
}
```

### 4. Remote Session Persistence (`session/remote.ts`)

```typescript
// Remote session storage
export class RemoteSessionStore {
  // Save remote session
  async saveSession(session: RemoteSession): Promise<void>

  // Load remote session
  async loadSession(sessionId: string): Promise<RemoteSession | null>

  // List all remote sessions
  async listSessions(): Promise<RemoteSession[]>

  // Delete session
  async deleteSession(sessionId: string): Promise<void>
}
```

### 5. Authentication (`auth.ts`)

```typescript
// Device authentication
export class RemoteAuth {
  // Register device
  async registerDevice(deviceId: string): Promise<DeviceCredentials>

  // Authenticate device
  async authenticate(credentials: DeviceCredentials): Promise<AuthToken>

  // Refresh token
  async refreshToken(): Promise<AuthToken>

  // Logout
  async logout(): Promise<void>
}
```

---

## Data Flow

### Device Switching Flow

```
1. User presses key on computer
   │
   ├── Local opencode detects key press
   ├── Sends "resume" signal to remote server
   └── Remote server notifies mobile app
   
2. User interacts on mobile
   │
   ├── Mobile app displays realtime session
   ├── User continues task
   └── Changes sync back to local opencode

3. User returns to computer
   │
   ├── Presses any key
   ├── Mobile session pauses
   └── Local opencode resumes
```

### Encryption Flow

```
1. Local opencode generates session data
   │
   ├── Encrypts with recipient's public key
   └── Sends to remote server

2. Remote server stores encrypted data
   │
   └── Never decrypts (end-to-end encryption)

3. Mobile app requests session
   │
   ├── Receives encrypted data
   └── Decrypts with private key
```

---

## Integration with Cowork Core

### Session Extension

```typescript
// Extend CoworkSessionInfo for remote support
export interface RemoteCoworkSessionInfo extends CoworkSessionInfo {
  isRemote: boolean
  remoteSessionId?: string
  deviceId: string
  encryptionKeyPair: CryptoKeyPair
  syncStatus: 'synced' | 'syncing' | 'conflict' | 'offline'
}
```

### Task Sync

```typescript
// Sync task state across devices
export class RemoteTaskSync {
  // Push task updates to remote
  async pushTaskUpdate(taskId: string, update: TaskUpdate): Promise<void>

  // Pull task updates from remote
  async pullTaskUpdates(sessionId: string): Promise<TaskUpdate[]>

  // Resolve conflicts
  async resolveConflict(conflict: Conflict): Promise<void>
}
```

---

## Security Considerations

### End-to-End Encryption

1. **Key Generation**
   - Each device generates unique key pair
   - Private key never leaves device
   - Public key shared with other devices

2. **Data Protection**
   - All sensitive data encrypted before transmission
   - Server stores only encrypted data
   - Server cannot decrypt

3. **Session Keys**
   - Session encryption keys are ephemeral
   - Generated per session
   - Discarded after session ends

### Authentication

1. **Device Registration**
   - Unique device ID
   - Public key registration
   - Optional biometric auth

2. **Session Authentication**
   - JWT-based session tokens
   - Token refresh mechanism
   - Device-specific access control

---

## Happylib Integration Points

### Direct Integration

```typescript
// Integrate with Happylib's realtime session
import { startRealtimeSession, stopRealtimeSession } from '@happylib/kanban'

// Use Happylib's realtime session management
export class HappylibRealtimeAdapter {
  async startRealtimeSession(
    sessionId: string,
    initialContext?: string
  ): Promise<void> {
    await startRealtimeSession(sessionId, initialContext)
  }

  async stopRealtimeSession(): Promise<void> {
    await stopRealtimeSession()
  }
}
```

---

## Testing Strategy

### Unit Tests

```typescript
// test/cowork/remote/crypto.test.ts
describe('CryptoManager', () => {
  it('should encrypt and decrypt data', async () => {})
  it('should generate valid key pairs', async () => {})
  it('should verify signatures', async () => {})
})

describe('Transport', () => {
  it('should connect via WebSocket', async () => {})
  it('should fallback to HTTP if WebSocket fails', async () => {})
})
```

### Integration Tests

```typescript
// test/cowork/remote/integration.test.ts
describe('Remote Sync Integration', () => {
  it('should sync tasks across devices', async () => {})
  it('should handle device switching', async () => {})
  it('should maintain encryption end-to-end', async () => {})
})
```

---

## Success Criteria

| Criteria | Verification |
|----------|---------------|
| Realtime sessions | Start/stop/sync sessions work |
| Encryption | End-to-end encryption functional |
| Device switching | Seamless device handoff |
| Session sync | Tasks sync across devices |
| Integration | Works with Cowork core |
| Security | Private keys never leave device |
| Tests | All unit and integration tests pass |

---

## Next Steps

1. [ ] Implement CryptoManager
2. [ ] Implement WebSocketTransport
3. [ ] Implement RealtimeSessionManager
4. [ ] Implement RemoteSessionStore
5. [ ] Integrate with Cowork core
6. [ ] Add encryption to all remote data
7. [ ] Implement device switching logic
8. [ ] Write comprehensive tests
9. [ ] Update documentation
