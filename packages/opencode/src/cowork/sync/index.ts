/**
 * Cowork Remote Sync Module
 *
 * This module provides remote synchronization capabilities for Cowork,
 * based on Happylib's encrypted sync architecture.
 *
 * Features:
 * - Realtime session management (device switching)
 * - End-to-end encryption
 * - Secure transport layer (WebSocket/HTTP)
 * - Remote session synchronization
 */

export * from './realtime'
export * from './crypto'
export * from './transport'
export * from './sync'

/**
 * Main Cowork Remote entry point
 */
export class CoworkRemote {
  private syncManager: RemoteSyncManager

  constructor(options?: RemoteSyncOptions) {
    this.syncManager = new RemoteSyncManager(options)
  }

  /**
   * Initialize remote sync
   */
  async initialize(config: RemoteSyncConfig): Promise<void> {
    await this.syncManager.initialize(config)
  }

  /**
   * Start realtime session
   */
  async startSession(options: StartSessionOptions): Promise<RealtimeSession> {
    return await this.syncManager.realtimeSessionManager.startSession(options)
  }

  /**
   * Switch to remote device
   */
  async switchToDevice(deviceId: string): Promise<void> {
    await this.syncManager.switchToDevice(deviceId)
  }

  /**
   * Resume local session
   */
  async resumeLocalSession(): Promise<void> {
    await this.syncManager.resumeLocalSession()
  }

  /**
   * Sync data to remote
   */
  async pushData(sessionId: string, data: any): Promise<SyncResult> {
    return await this.syncManager.pushData(sessionId, data)
  }

  /**
   * Pull data from remote
   */
  async pullData(sessionId: string): Promise<SyncResult> {
    return await this.syncManager.pullData(sessionId)
  }

  /**
   * Disconnect from remote server
   */
  async disconnect(): Promise<void> {
    await this.syncManager.disconnect()
  }

  /**
   * Get sync status
   */
  getStatus(): SyncStatus {
    return this.syncManager.getSyncStatus()
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    await this.syncManager.disconnect()
    this.syncManager.realtimeSessionManager.removeAllListeners()
    this.syncManager.removeAllListeners()
  }
}

// ============================================================================
// Re-exports
// ============================================================================

export type {
  RealtimeSession,
  StartSessionOptions,
  RealtimeSessionStatus,
  RealtimeSessionEvent,
} from './realtime'

export type {
  CryptoKeyPair,
  EncryptedData,
  CryptoManagerOptions,
} from './crypto'

export type {
  Transport,
  TransportType,
  ConnectionStatus,
  TransportMessage,
} from './transport'

export type {
  SyncStatus,
  SyncDirection,
  SyncResult,
  RemoteSyncOptions,
  RemoteSyncConfig,
} from './sync'
