import { v4 as uuidv4 } from 'uuid'
import { CoworkSessionInfo, Task, TaskStatus } from '../types'
import * as fs from 'fs/promises'
import path from 'path'
import { z } from 'zod'

// ============================================================================
// Remote Session Types
// ============================================================================

/**
 * Remote session info
 */
export const RemoteSessionInfo = z.object({
  sessionId: z.string(),
  title: z.string(),
  mode: z.literal('cowork'),
  isRemote: z.boolean(),
  remoteSessionId: z.string().optional(),
  deviceId: z.string(),
  encryptionKeyId: z.string().optional(),
  syncStatus: z.enum(['synced', 'syncing', 'conflict', 'offline'] as const),
  lastSyncTime: z.number().optional(),
  taskHistory: z.array(Task),
  createdAt: z.number(),
  updatedAt: z.number(),
}).meta({
  ref: "Cowork.Remote.SessionInfo"
})

export type RemoteSessionInfo = z.infer<typeof RemoteSessionInfo>

/**
 * Sync conflict info
 */
export const SyncConflict = z.object({
  id: z.string(),
  type: z.enum(['task-status', 'task-result', 'file-content'] as const),
  localData: z.any(),
  remoteData: z.any(),
  timestamp: z.number(),
  resolved: z.boolean(),
}).meta({
  ref: "Cowork.Remote.SyncConflict"
})

export type SyncConflict = z.infer<typeof SyncConflict>

// ============================================================================
// Remote Session Store
// ============================================================================

/**
 * Manages remote session persistence and synchronization
 *
 * Responsibilities:
 * - Save remote sessions to disk
 * - Load remote sessions from disk
 * - Track sync status and conflicts
 * - Resolve sync conflicts
 */
export class RemoteSessionStore {
  private storePath: string
  private sessions: Map<string, RemoteSessionInfo> = new Map()
  private conflicts: Map<string, SyncConflict[]> = new Map()
  private eventHandlers: Map<string, (event: RemoteSessionEvent) => void> = new Map()

  constructor(storePath?: string) {
    this.storePath = storePath || path.join(process.cwd(), '.cowork-remote-sessions')
  }

  // ========================================================================
  // Initialization
  // ========================================================================

  /**
   * Initialize session store
   */
  async initialize(): Promise<void> {
    await this.loadSessions()
  this.emit({
      type: 'initialized',
      sessionCount: this.sessions.size,
    })
  }

  /**
   * Load sessions from disk
   */
  private async loadSessions(): Promise<void> {
    try {
      await fs.mkdir(path.dirname(this.storePath), { recursive: true })

      const data = await fs.readFile(this.storePath, 'utf-8')
      const store = JSON.parse(data)

      for (const [sessionId, session] of Object.entries(store.sessions || {})) {
        this.sessions.set(sessionId, session)
      }

      await this.loadConflicts()
    } catch (error) {
      console.error('[RemoteSessionStore] Failed to load sessions:', error)
    }
  }

  /**
   * Load conflicts from disk
   */
  private async loadConflicts(): Promise<void> {
    try {
      const conflictsPath = path.join(
        path.dirname(this.storePath),
        '.cowork-remote-conflicts'
      )

      const data = await fs.readFile(conflictsPath, 'utf-8')
      const store = JSON.parse(data)

      for (const [sessionId, sessionConflicts] of Object.entries(store.conflicts || {})) {
        this.conflicts.set(sessionId, sessionConflicts)
      }
    } catch (error) {
      // File might not exist yet
      console.debug('[RemoteSessionStore] No conflicts file yet:', error)
    }
  }

  // ========================================================================
  // Session CRUD
  // ========================================================================

  /**
   * Create remote session
   */
  async createRemoteSession(
    options: CreateRemoteSessionOptions
  ): Promise<RemoteSessionInfo> {
    const sessionId = uuidv4()
    const now = Date.now()

    const session: RemoteSessionInfo = {
      sessionId,
      title: options.title || `Remote Session ${now}`,
      mode: 'cowork',
      isRemote: true,
      deviceId: options.deviceId,
      encryptionKeyId: options.encryptionKeyId,
      syncStatus: 'synced',
      taskHistory: [],
      createdAt: now,
      updatedAt: now,
    }

    this.sessions.set(sessionId, session)
    await this.saveSessions()

    this.emit({
      type: 'created',
      session,
    })

    return session
  }

  /**
   * Update remote session
   */
  async updateRemoteSession(
    sessionId: string,
    updates: Partial<RemoteSessionInfo>
  ): Promise<RemoteSessionInfo> {
    const session = this.sessions.get(sessionId)
    if (!session) {
      throw new Error(`Session ${sessionId} not found`)
    }

    const updated = { ...session, ...updates, updatedAt: Date.now() }
    this.sessions.set(sessionId, updated)
    await this.saveSessions()

    this.emit({
      type: 'updated',
      session: updated,
    })

    return updated
  }

  /**
   * Get session by ID
   */
  getRemoteSession(sessionId: string): RemoteSessionInfo | undefined {
    return this.sessions.get(sessionId)
  }

  /**
   * Get all remote sessions
   */
  getRemoteSessions(): RemoteSessionInfo[] {
    return Array.from(this.sessions.values())
  }

  /**
   * Delete remote session
   */
  async deleteRemoteSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (!session) return

    this.sessions.delete(sessionId)
    await this.saveSessions()

    // Clear associated conflicts
    this.conflicts.delete(sessionId)

    this.emit({
      type: 'deleted',
      sessionId,
    })
  }

  // ========================================================================
  // Sync Management
  // ========================================================================

  /**
   * Update sync status
   */
  async updateSyncStatus(sessionId: string, status: 'synced' | 'syncing' | 'conflict' | 'offline'): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (!session) return

    session.syncStatus = status
    session.lastSyncTime = Date.now()

    this.sessions.set(sessionId, session)
    await this.saveSessions()

    this.emit({
      type: 'sync-status-updated',
      sessionId,
      status,
    })
  }

  /**
   * Record sync conflict
   */
  async recordConflict(sessionId: string, conflict: Omit<SyncConflict, 'id'>): Promise<void> {
    const conflictWithId = { ...conflict, id: uuidv4() }
    const sessionConflicts = this.conflicts.get(sessionId) || []
    sessionConflicts.push(conflictWithId)
    this.conflicts.set(sessionId, sessionConflicts)

    await this.saveConflicts()

    this.emit({
      type: 'conflict-recorded',
      sessionId,
      conflict: conflictWithId,
    })
  }

  /**
   * Resolve sync conflict
   */
  async resolveConflict(sessionId: string, conflictId: string, resolution: 'local' | 'remote'): Promise<void> {
    const sessionConflicts = this.conflicts.get(sessionId) || []
    const conflictIndex = sessionConflicts.findIndex(c => c.id === conflictId)

    if (conflictIndex === -1) {
      throw new Error(`Conflict ${conflictId} not found`)
    }

    sessionConflicts[conflictIndex].resolved = true

    await this.saveConflicts()

    this.emit({
      type: 'conflict-resolved',
      sessionId,
      conflictId,
      resolution,
    })
  }

  // ========================================================================
  // Private Helpers
  // ========================================================================

  /**
   * Save sessions to disk
   */
  private async saveSessions(): Promise<void> {
    try {
      const store = {
        sessions: Object.fromEntries(this.sessions.entries()),
        version: '1.0',
        lastUpdated: Date.now(),
      }

      await fs.writeFile(this.storePath, JSON.stringify(store, null, 2), 'utf-8')
    } catch (error) {
      console.error('[RemoteSessionStore] Failed to save sessions:', error)
      throw error
    }
  }

  /**
   * Save conflicts to disk
   */
  private async saveConflicts(): Promise<void> {
    try {
      const conflictsPath = path.join(
        path.dirname(this.storePath),
        '.cowork-remote-conflicts'
      )

      const store = {
        conflicts: Object.fromEntries(this.conflicts.entries()),
        version: '1.0',
        lastUpdated: Date.now(),
      }

      await fs.writeFile(conflictsPath, JSON.stringify(store, null, 2), 'utf-8')
    } catch (error) {
      console.error('[RemoteSessionStore] Failed to save conflicts:', error)
      throw error
    }
  }

  // ========================================================================
  // Event System
  // ========================================================================

  private emit(event: RemoteSessionEvent): void {
    for (const handler of this.eventHandlers.values()) {
      try {
        handler(event)
      } catch (error) {
        console.error('[RemoteSessionStore] Event handler error:', error)
      }
    }
  }

  /**
   * Register event handler
   */
  on(event: RemoteSessionEventType, handler: (event: RemoteSessionEvent) => void): () => void {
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
}

// ============================================================================
// Internal Types
// ============================================================================

export type RemoteSessionEventType = 'initialized' | 'created' | 'updated' | 'deleted' | 'sync-status-updated' | 'conflict-recorded' | 'conflict-resolved'

export interface RemoteSessionEvent {
  type: RemoteSessionEventType
  session?: RemoteSessionInfo
  sessionId?: string
  status?: 'synced' | 'syncing' | 'conflict' | 'offline'
  conflict?: Omit<SyncConflict, 'id'>
  conflictId?: string
  resolution?: 'local' | 'remote'
  sessionCount?: number
}

export interface CreateRemoteSessionOptions {
  title?: string
  deviceId: string
  encryptionKeyId?: string
}
