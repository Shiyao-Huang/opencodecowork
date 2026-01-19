import { RealtimeSession, StartSessionOptions } from './realtime'
import { CryptoManager } from './crypto'
import { Transport, WebSocketTransport, HTTPTransport, TransportMessage } from './transport'
import { v4 as uuidv4 } from 'uuid'
import { z } from 'zod'

// ============================================================================
// Remote Sync Types
// ============================================================================

/**
 * Sync status
 */
export type SyncStatus = 'idle' | 'syncing' | 'conflict' | 'offline'

/**
 * Sync direction
 */
export type SyncDirection = 'push' | 'pull' | 'bidirectional'

/**
 * Sync operation result
 */
export const SyncResult = z.object({
  success: z.boolean(),
  operation: z.enum(['push', 'pull'] as const),
  itemsSynced: z.number(),
  conflicts: z.array(z.object({
    type: z.string(),
    itemId: z.string(),
    localData: z.any(),
    remoteData: z.any(),
  })),
  error: z.string().optional(),
}).meta({
  ref: "Cowork.Remote.SyncResult"
})

export type SyncResult = z.infer<typeof SyncResult>

// ============================================================================
// Remote Sync Manager
// ============================================================================

/**
 * Manages synchronization between local and remote Cowork sessions
 *
 * Responsibilities:
 * - Handle realtime sessions
 * - Encrypt/decrypt sync data
 * - Manage transport layer
 * - Resolve sync conflicts
 */
export class RemoteSyncManager {
  private realtimeSessionManager: RealtimeSessionManager
  private cryptoManager: CryptoManager
  private transport: Transport
  private syncStatus: SyncStatus = 'idle'
  private eventHandlers: Map<string, (event: SyncEvent) => void> = new Map()

  constructor(
    options?: RemoteSyncOptions
  ) {
    this.realtimeSessionManager = new RealtimeSessionManager()
    this.cryptoManager = new CryptoManager(options?.crypto)
    this.transport = new WebSocketTransport() // Default to WebSocket
  }

  // ========================================================================
  // Initialization
  // ========================================================================

  /**
   * Initialize remote sync
   */
  async initialize(config: RemoteSyncConfig): Promise<void> {
    // Generate key pair for this device
    await this.cryptoManager.generateKeyPair()

    // Connect to remote server
    await this.transport.connect(config.serverUrl)

    // Set up message handler
    this.transport.onMessage((message) => this.handleRemoteMessage(message))

    this.emit({
      type: 'initialized',
      serverUrl: config.serverUrl,
    })
  }

  /**
   * Handle incoming messages from remote server
   */
  private async handleRemoteMessage(message: TransportMessage): Promise<void> {
    switch (message.type) {
      case 'session-start':
        await this.handleSessionStart(message.data)
        break

      case 'session-update':
        await this.handleSessionUpdate(message.data)
        break

      case 'session-end':
        await this.handleSessionEnd(message.data)
        break

      case 'error':
        this.handleRemoteError(message.error)
        break

      case 'ping':
        await this.transport.send({
          id: uuidv4(),
          type: 'pong',
          timestamp: Date.now(),
        })
        break

      default:
        console.warn('[RemoteSyncManager] Unknown message type:', message.type)
    }
  }

  // ========================================================================
  // Session Management
  // ========================================================================

  /**
   * Handle session start from remote device
   */
  private async handleSessionStart(data: any): Promise<void> {
    const { sessionId, deviceId, context, encryptionKey } = data

    // Decrypt context with our private key
    const decryptedContext = await this.cryptoManager.decrypt(
      encryptionKey,
      this.cryptoManager.getKeyPair(encryptionKey.keyId)?.privateKey || ''
    )

    // Start local realtime session
    await this.realtimeSessionManager.startSession({
      deviceId: this.realtimeSessionManager.getCurrentSession()?.deviceId || 'local',
      initialContext: decryptedContext,
      enableVoice: false,
      encryptionEnabled: false, // Local session
    })

    this.emit({
      type: 'session-started',
      sessionId,
      deviceId,
    })
  }

  /**
   * Handle session update from remote device
   */
  private async handleSessionUpdate(data: any): Promise<void> {
    const { sessionId, update, encryptionKey } = data

    // Decrypt update
    const decryptedUpdate = await this.cryptoManager.decrypt(
      update,
      this.cryptoManager.getKeyPair(encryptionKey.keyId)?.privateKey || ''
    )

    // Apply update to local Cowork session
    // TODO: Integrate with Cowork core

    this.emit({
      type: 'session-updated',
      sessionId,
      update: decryptedUpdate,
    })
  }

  /**
   * Handle session end from remote device
   */
  private async handleSessionEnd(data: any): Promise<void> {
    const { sessionId } = data

    await this.realtimeSessionManager.stopSession(sessionId)

    this.emit({
      type: 'session-ended',
      sessionId,
    })
  }

  // ========================================================================
  // Sync Operations
  // ========================================================================

  /**
   * Sync data to remote
   */
  async pushData(sessionId: string, data: any): Promise<SyncResult> {
    this.syncStatus = 'syncing'

    try {
      // Get recipient's public key
      // TODO: Get from remote server

      // Encrypt data
      // const encrypted = await this.cryptoManager.encrypt(
      //   JSON.stringify(data),
      //   recipientPublicKey
      // )

      const message: TransportMessage = {
        id: uuidv4(),
        type: 'session-update',
        timestamp: Date.now(),
        data,
      }

      await this.transport.send(message)

      const result: SyncResult = {
        success: true,
        operation: 'push',
        itemsSynced: 1,
        conflicts: [],
      }

      this.syncStatus = 'idle'

      this.emit({
        type: 'push-completed',
        result,
      })

      return result
    } catch (error) {
      this.syncStatus = 'error'
      throw error
    }
  }

  /**
   * Pull data from remote
   */
  async pullData(sessionId: string): Promise<SyncResult> {
    this.syncStatus = 'syncing'

    try {
      const message: TransportMessage = {
        id: uuidv4(),
        type: 'session-update',
        timestamp: Date.now(),
        data: {
          action: 'pull',
          sessionId,
        },
      }

      await this.transport.send(message)

      const result: SyncResult = {
        success: true,
        operation: 'pull',
        itemsSynced: 1,
        conflicts: [],
      }

      this.syncStatus = 'idle'

      this.emit({
        type: 'pull-completed',
        result,
      })

      return result
    } catch (error) {
      this.syncStatus = 'error'
      throw error
    }
  }

  // ========================================================================
  // Device Switching
  // ========================================================================

  /**
   * Switch to remote device
   */
  async switchToDevice(deviceId: string): Promise<void> {
    await this.realtimeSessionManager.switchToDevice(deviceId)

    // Send switch notification to remote
    const message: TransportMessage = {
      id: uuidv4(),
      type: 'session-start',
      timestamp: Date.now(),
      data: {
        action: 'switch-device',
        deviceId,
      },
    }

    await this.transport.send(message)

    this.emit({
      type: 'device-switched',
      deviceId,
    })
  }

  /**
   * Resume local session (e.g., after remote device disconnects)
   */
  async resumeLocalSession(): Promise<void> {
    const currentSession = this.realtimeSessionManager.getCurrentSession()
    if (currentSession) {
      await this.realtimeSessionManager.resumeSession(currentSession.id)

      this.emit({
        type: 'local-resumed',
        sessionId: currentSession.id,
      })
    }
  }

  // ========================================================================
  // Event System
  // ========================================================================

  private emit(event: SyncEvent): void {
    for (const handler of this.eventHandlers.values()) {
      try {
        handler(event)
      } catch (error) {
        console.error('[RemoteSyncManager] Event handler error:', error)
      }
    }
  }

  /**
   * Register event handler
   */
  on(event: SyncEventType, handler: (event: SyncEvent) => void): () => void {
    const key = `${event}:${uuidv4()}`
    this.eventHandlers.set(key, handler)

    return () => {
      this.eventHandlers.delete(key)
    }
  }

  /**
   * Unregister all event handlers
   */
  removeAllListeners(): void {
    this.eventHandlers.clear()
  }

  /**
   * Disconnect from remote server
   */
  async disconnect(): Promise<void> {
    await this.transport.disconnect()
  }

  /**
   * Get sync status
   */
  getSyncStatus(): SyncStatus {
    return this.syncStatus
  }
}

// ============================================================================
// Internal Types
// ============================================================================

export type SyncEventType = 'initialized' | 'session-started' | 'session-updated' | 'session-ended' | 'push-completed' | 'pull-completed' | 'device-switched' | 'local-resumed' | 'error'

export interface SyncEvent {
  type: SyncEventType
  sessionId?: string
  deviceId?: string
  serverUrl?: string
  update?: any
  result?: SyncResult
  error?: string
}

export interface RemoteSyncOptions {
  crypto?: {
    algorithm?: 'aes-256-gcm' | 'aes-256-cbc' | 'chacha20-poly1305'
    keyStorage?: 'memory' | 'keychain'
  }
  transport?: 'websocket' | 'http'
}

export interface RemoteSyncConfig {
  serverUrl: string
  authToken?: string
  deviceId: string
}

export class RealtimeSessionManager {}
