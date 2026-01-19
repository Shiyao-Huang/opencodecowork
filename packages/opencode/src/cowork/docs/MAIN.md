# Cowork Documentation

## Overview

Claude Cowork implementation for OpenCode - comprehensive documentation.

---

## Architecture

```
packages/opencode/src/cowork/
├── engine/           # Core task orchestration
│   ├── task.ts      # Task management
│   ├── subagent.ts   # Subagent parallelization
│   └── index.ts      # Engine entry
├── tools/            # Enhanced file operations
│   ├── manager.ts    # Tool orchestration
│   └── types.ts      # Tool type definitions
│   └── index.ts      # Tools entry
├── sync/             # Remote synchronization (Happylib)
│   ├── realti me.ts # Realtime session management
│   ├── crypto.ts     # Encryption layer
│   ├── transport.ts  # Transport layer
│   ├── sync.ts        # Sync orchestration
│   └── index.ts      # Remote entry
├── session/           # Remote session persistence
│   ├── remote.ts      # Session CRUD
│   └── index.ts
├── types.ts          # Core type definitions
└── remote.ts          # Remote sync integration
```

---

## API Reference

### Cowork Core Engine

#### TaskEngine

```typescript
import { CoworkEngine } from '@opencode-ai/cowork-engine'

const engine = new CoworkEngine()

// Create task
const task = await engine.createTask(prompt)

// Execute task
const result = await engine.executeTask(task.id)

// Get status
const status = engine.getTaskStatus(task.id)
```

#### SubagentOrchestrator

```typescript
import { CoworkEngine } from '@opencode-ai/cowork-engine'

const engine = new CoworkEngine()

// Spawn subagents
const statuses = await engine.subagentOrchestrator.spawnSubagents(configs)

// Coordinate outputs
const result = await engine.subagentOrchestrator.coordinate(subagentIds)
```

### Cowork Tools

#### CoworkFileTools

```typescript
import { CoworkTools } from '@opencode-ai/cowork-tools'

const tools = new CoworkTools()

// Read file
const result = await tools.getToolManager().readFile('path/to/file.txt')

// Write file
const result = await tools.getToolManager().writeFile('path/to/file.txt', 'content', { requireApproval: true })

// Batch operations
const result = await tools.getToolManager().batchOperations([
  { operationType: 'write', path: '/test1.txt', content: 'test' },
  { operationType: 'write', path: '/test2.txt', content: 'test' },
])
```

### Remote Sync

#### CoworkRemote

```typescript
import { CoworkRemote } from '@opencode-ai/cowork-remote'

const remote = new CoworkRemote()

// Initialize
await remote.initialize({
  serverUrl: 'wss://remote.server.com/ws',
  authToken: 'your-token',
  deviceId: 'device-123',
})

// Start session
await remote.startSession({ deviceId: 'my-phone' })

// Switch device
await remote.switchToDevice('my-tablet')

// Push data
await remote.pushData(sessionId, { task: 'data' })
```

---

## Usage Guide

### Basic Cowork Workflow

```typescript
import { CoworkEngine } from '@opencode-ai/cowork-engine'
import { CoworkTools } from '@opencode-ai/cowork-tools'

const engine = new CoworkEngine()
const tools = new CoworkTools()

// 1. Create Cowork task
const task = await engine.createTask('Organize my Downloads folder by type and content')

// 2. Task is auto-planned into subtasks

// 3. Execute with subagents
const result = await engine.executeTask(task.id)

// 4. Results aggregated
console.log('Result:', result)
```

### Remote Sync Workflow

```typescript
import { CoworkRemote } from '@opencode-ai/cowork-remote'

const remote = new CoworkRemote()

// 1. Initialize
await remote.initialize(config)

// 2. Start session when leaving computer
await remote.startSession({ deviceId: 'my-phone' })

// 3. Work from phone, changes sync back to computer

// 4. Return to computer, resume local session
await remote.resumeLocalSession()
```

---

## Configuration

### Cowork Configuration

```typescript
// .opencode/cowork/config.json
{
  "workspaces": ["~/cowork-workspace"],
  "autoApprove": false,
  "enableRemote": true,
  "encryption": {
    "algorithm": "aes-256-gcm",
    "keyStorage": "keychain"
  },
  "ui": {
    "theme": "purple",
    "showSubagentDetails": true
  }
}
```

---

## Testing

### Running Tests

```bash
# Run all Cowork tests
bun test @opencode-ai/cowork-test

# Run with coverage
bun test --coverage @opencode-ai/cowork-test

# Run specific test file
bun test @opencode-ai/cowork-test/packages/opencode/src/cowork/tests/unit/engine.test.ts
```

### Test Files

- `packages/opencode/src/cowork/tests/TEST_STRATEGY.md` - Test organization and strategy
- `packages/opencode/src/cowork/tests/setup.ts` - Test setup and mocks
- `packages/opencode/src/cowork/tests/helpers/test-utils.ts` - Test utilities

---

## Integration

### Adding Cowork to Opencode

The Cowork modules are designed as extensions to OpenCode's architecture:

1. **Plugin registration** in Opencode's plugin system
2. **Agent mode extension** for Cowork mode
3. **Tool registration** in Opencode's tool registry
4. **UI extension** for Cowork-specific TUI views

### Mode Switching

```typescript
// In opencode agent system
const COWORK_MODE = 'cowork'

// Switch to Cowork mode
const agent = Agent.Info.parse({
  mode: COWORK_MODE,
  // ... other agent config
})
```

---

## Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| Tasks not creating | Check CoworkEngine initialization |
| Subagents not spawning | Verify agent system integration |
| File operations failing | Check tool registration and permissions |
| Remote sync not working | Verify transport and authentication |
| Tests failing | Check test configuration and mocks |

### Debug Mode

```typescript
// Enable debug logging
const DEBUG = true

// Set log level
if (DEBUG) {
  // Enable verbose logging
}
```
