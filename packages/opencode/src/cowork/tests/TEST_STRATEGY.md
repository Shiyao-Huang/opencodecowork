# Cowork Testing Strategy

## Test Organization

```
packages/opencode/src/cowork/tests/
├── unit/
│   ├── engine.test.ts          # Task engine unit tests
│   ├── tools.test.ts          # Tools unit tests
│   ├── remote.test.ts         # Remote sync tests
│   └── integration/
│       ├── cowork.integration.test.ts  # End-to-end Cowork flow
│       └── tui.integration.test.ts  # UI integration tests
└── e2e/
    ├── scenarios/
    │   ├── file-operations.test.ts
    │   ├── subagent-coordination.test.ts
    │   └── remote-sync.test.ts
    └── helpers/
        └── test-utils.ts        # Test utilities

packages/opencode/src/cowork/docs/
├── TESTING.md           # Testing guide
├── API.md               # API documentation
└── INTEGRATION.md        # Integration guide
```

---

## Unit Tests

### Engine Tests (`engine.test.ts`)

```typescript
describe('TaskEngine', () => {
  it('should create task from prompt', async () => {
    const engine = new TaskEngine()
    const task = await engine.createTask('Test task')
    assert(task.status === 'pending')
  })

  it('should execute task with subagents', async () => {
    const engine = new TaskEngine()
    const task = await engine.createTask('Test task')
    const result = await engine.executeTask(task.id)
    assert(result.status === 'completed')
  })

  it('should cancel running task', async () => {
    const engine = new TaskEngine()
    const task = await engine.createTask('Test task')
    await engine.executeTask(task.id)
    await engine.cancelTask(task.id)
    assert(task.status === 'cancelled')
  })

  it('should handle task events', async () => {
    const engine = new TaskEngine()
    const events: TaskEventType[] = []

    engine.on('created', (event) => {
      events.push(event.type)
    })

    await engine.createTask('Test task')

    assert(events.includes('created'))
  })
})

describe('SubagentOrchestrator', () => {
  it('should spawn subagents', async () => {
    const orchestrator = new SubagentOrchestrator()
    const configs = [
      { id: 'agent-1', agentId: 'build', subtask: 'Task 1' },
      { id: 'agent-2', agentId: 'general', subtask: 'Task 2' },
    ]

    const statuses = await orchestrator.spawnSubagents(configs)

    assert(statuses.length === 2)
    assert(statuses[0].status === 'ready')
    assert(statuses[1].status === 'ready')
  })

  it('should coordinate subagent outputs', async () => {
    const orchestrator = new SubagentOrchestrator()
    const configs = [
      { id: 'agent-1', agentId: 'build', subtask: 'Task 1' },
      { id: 'agent-2', agentId: 'general', subtask:Task 2' },
    ]

    const statuses = await orchestrator.spawnSubagents(configs)

    // Mock subagent outputs
    const result = await orchestrator.coordinate(statuses.map(s => s.id))
    assert(result.outputs.size === 2)
  })
})
```

### Tools Tests (`tools.test.ts`)

```typescript
describe('CoworkFileTools', () => {
  it('should read file with metadata', async () => {
    const tools = new CoworkFileTools()
    const result = await tools.readFile('test.txt')
    assert(result.success === true)
    assert(result.content?.length || 0 > 0)
  })

  it('should write file with approval', async () => {
    const tools = new CoworkFileTools()
    const result = await tools.writeFile('test.txt', 'test content', { requireApproval: true })
    assert(result.success === true)
  })

  it('should classify files by type', async () => {
    const tools = new CoworkFileTools()
    const result = await tools.classifyFiles('/test', { by: 'type' })
    assert(result.classifiedCount > 0 || result.unclassified.length === 0)
  })
})

describe('CoworkToolManager', () => {
  it('should batch operations', async () => {
    const manager = new CoworkToolManager()
    const operations = [
      { operationType: 'write', path: '/test1.txt', content: 'test' },
      { operationType: 'write', path: '/test2.txt', content: 'test' },
    ]

    const batchResult = await manager.batchOperations(operations)

    assert(batchResult.success === true)
    assert(batchResult.completedCount === 2)
  })
})
```

### Remote Tests (`remote.test.ts`)

```typescript
describe('RealtimeSessionManager', () => {
  it('should start realtime session', async () => {
    const manager = new RealtimeSessionManager()
    const session = await manager.startSession({ deviceId: 'test-device' })
    assert(session.status === 'active')
  })

  it('should switch devices', async () => {
    const manager = new RealtimeSessionManager()
    await manager.startSession({ deviceId: 'device-1' })
    await manager.switchToDevice('device-2')
    assert(manager.getCurrentSession()?.deviceId === 'device-2')
  })

  it('should end session', async () => {
    const manager = new RealtimeSessionManager()
    const session = await manager.startSession({ deviceId: 'test-device' })
    const sessionId = session.id
    await manager.stopSession(sessionId)
    assert(manager.getSession(sessionId)?.status === 'idle')
  })
})

describe('CryptoManager', () => {
  it('should encrypt and decrypt data', async () => {
    const manager = new CryptoManager()
    const { publicKey, privateKey } = await manager.generateKeyPair()

    const data = 'sensitive data'
    const encrypted = await manager.encrypt(data, publicKey)
    const decrypted = await manager.decrypt(encrypted, privateKey)

    assert(decrypted === data)
  })

  it('should sign and verify data', async () => {
    const manager = new CryptoManager()
    const { publicKey, privateKey } = await manager.generateKeyPair()

    const data = 'data to sign'
    const signature = await manager.sign(data, privateKey)
    const isValid = await manager.verify(data, signature, publicKey)

    assert(isValid === true)
  })
})
```

---

## Integration Tests (`integration/`)

### Cowork Integration Tests

```typescript
describe('Cowork Integration E2E', () => {
  it('should create and execute complete Cowork task', async () => {
    // Full end-to-end test of Cowork flow
    // 1. Create task from user prompt
    // 2. Plan task into subtasks
    // 3. Execute with parallel subagents
    // 4. Aggregate results
    // 5. Verify success
  })

  it('should handle file operations with approval', async () => {
    // Test approval workflow
    // 1. Request file operation
    // 2. User approves/denies
    // 3. Execute or skip operation
  // 4. Verify result
  })
})
```

---

## Test Utilities (`e2e/helpers/test-utils.ts`)

```typescript
// Test helper functions

export const createMockFile = async (path: string, content: string): Promise<void> => {
  await fs.writeFile(path, content)
}

export const createMockDirectory = async (path: string): Promise<void> => {
  await fs.mkdir(path, { recursive: true })
}

export const cleanupMockFiles = async (paths: string[]): Promise<void> => {
  for (const path of paths) {
    await fs.unlink(path).catch(() => {})
  }
}

export const assertTaskComplete = (task: Task): void => {
  assert(task.status === 'completed')
  assert(task.result != null)
}
```

---

## Test Execution

### Run All Tests

```bash
# Run unit tests
bun test packages/opencode/src/cowork/tests/unit

# Run integration tests
bun test packages/opencode/src/cowork/tests/integration

# Run E2E tests
bun test packages/opencode/src/cowork/tests/e2e

# Run all Cowork tests
bun test packages/opencode/src/cowork/tests
```

---

## Success Criteria

| Criteria | Verification |
|----------|---------------|
| Unit tests | All unit tests pass (Target: 80%+) |
| Integration tests | All integration tests pass |
| Code coverage | 80%+ coverage on core modules |
| E2E tests | All scenario tests pass |
| Documentation | Complete API and integration docs |

---

## Next Steps

1. [ ] Write all unit tests
2. [ ] Write integration tests
3. [ ] Write E2E scenario tests
4. [ ] Run tests and fix failures
5. [ ] Achieve coverage target
6. [ ] Write documentation
7. [ ] Create test fixtures
8. [ ] Setup CI/CD pipeline
