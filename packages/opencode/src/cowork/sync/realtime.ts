import { v4 as uuidv4 } from 'uuid'

// ============================================================================
// Realtime Session Types
// ============================================================================

/**
 * Realtime session status
 */
export type RealtimeSessionStatus = 'idle' | 'active' | 'paused' | 'error'

/**
 * Connection status for transport
 */
export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error'

// ============================================================================
// Realtime Session Interface
// ============================================================================

/**
 * Realtime session state
 */
export const RealtimeSession = z.object({
  id: z.string(),
  status: z.enum(['idle', 'active', 'paused', 'error'] as const),
  deviceId: z.string(),
  startTime: z.number().optional(),
  lastActivity: z.number().optional(),
  context: z.string().optional(),
  encryptionKeyPair: z.object({
    publicKey: z.string(),
    privateKey: z.string(), // Note: Should be stored securely
  }),
}).meta({
  ref: "Cowork.Remote.RealtimeSession"
})

export type RealtimeSession = z.infer<typeof RealtimeSession>

// ============================================================================
// Start Session Options
// ============================================================================

/**
 * Options for starting a realtime session
 */
export interface StartSessionOptions {
  deviceId: string
  initialContext?: string
  enableVoice?: boolean
  encryptionEnabled?: boolean
}

// ============================================================================
// Realtime Session Manager
// ============================================================================

/**
 * Manages realtime sessions for Cowork remote functionality
 * 
 * Responsibilities:
 * - Start/stop realtime sessions
 * - Handle device switching
 * - Manage session state
 */
export class RealtimeSessionManager {
  private currentSession: RealtimeSession | null = null
  private sessions: Map<string, RealtimeSession> = new Map()
  private eventHandlers: Map<string, (event: RealtimeSessionEvent) => void> = new Map()

  // ========================================================================
  // Session Lifecycle
  // ========================================================================

  /**
   * Start a new realtime session
   */
  async startSession(options: StartSessionOptions): Promise<RealtimeSession> {
    const sessionId = uuidv4()
    const now = Date.now()

    // Generate encryption key pair for end-to-end encryption
    const encryptionKeyPair = await this.generateKeyPair()

    const session: RealtimeSession = {
      id: sessionId,
      status: 'active',
      deviceId: options.deviceId,
      startTime: now,
      lastActivity: now,
      context: options.initialContext,
      encryptionKeyPair,
    }

    this.sessions.set(sessionId, session)
    this.currentSession = session

    this.emit({
      type: 'started',
      sessionId,
      session,
    })

    return session
  }

  /**
   * Switch to a different device
   */
  async switchToDevice(deviceId: string): Promise<void> {
    if (this.currentSession) {
      // Pause current session
      await this.pauseSession(this.currentSession.id)

      // Create new session for new device
      await this.startSession({
        deviceId,
        enableVoice: true,
        encryptionEnabled: true,
      })
    }
  }

  /**
   * Resume session (e.g., when returning to device)
   */
  async resumeSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (!session) {
      throw new Error(`Session ${sessionId} not found`)
    }

    await this.startSession({
      deviceId: session.deviceId,
      initialContext: session.context,
      enableVoice: true,
      encryptionEnabled: true,
    })
  }

  /**
   * Pause session
   */
  async pauseSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (!session) return

    session.status = 'paused'
    this.sessions.set(sessionId, session)

    this.emit({
      type: 'paused',
      sessionId,
    })
  }

  /**
   * Stop/End session
   */
  async stopSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (!session) {
      throw new Error(`Session ${sessionId} not found`)
    }

    session.status = 'idle'
    session.lastActivity = Date.now()
    this.sessions.set(sessionId, session)

    // Clear encryption keys (from secure storage)
    await this.clearEncryptionKeys(sessionId)

    if (this.currentSession?.id === sessionId) {
      this.currentSession = null
    }

    this.emit({
      type: 'stopped',
      sessionId,
    })
  }

  // ========================================================================
  // Session Queries
  // ========================================================================

  /**
   * Get current session
   */
  getCurrentSession(): RealtimeSession | null {
    return this.currentSession
  }

  /**
   * Get session by ID
   */
  getSession(sessionId: string): RealtimeSession | undefined {
    return this.sessions.get(sessionId)
  }

  /**
   * Get all sessions
   */
  getAllSessions(): RealtimeSession[] {
    return Array.from(this.sessions.values())
  }

  /**
   * Get active sessions
   */
  getActiveSessions(): RealtimeSession[] {
    return Array.from(this.sessions.values()).filter(s => s.status === 'active')
  }

  // ========================================================================
  // Encryption Key Management
  // ========================================================================

  /**
   * Generate key pair for encryption
   */
  private async generateKeyPair(): Promise<{ publicKey: string; privateKey: string }> {
    // TODO: Integrate with proper crypto library
    // For now, generate mock keys
    const publicKey = `pub_${uuidv4()}`
    const privateKey = `priv_${uuidv4()}`

    // Store private key securely (TODO: Use OS keychain)
    return { publicKey, privateKey }
  }

  /**
   * Clear encryption keys for a session
   */
  private async clearEncryptionKeys(sessionId: string): Promise<void> {
    // TODO: Remove keys from secure storage
    console.log(`[RealtimeSessionManager] Cleared encryption keys for session ${sessionId}`)
  }

  // ========================================================================
  // Event System
  // ========================================================================

  private emit(event: RealtimeSessionEvent): void {
    for (const handler of this.eventHandlers.values()) {
      try {
        handler(event)
      } catch (error) {
        console.error('[RealtimeSessionManager] Event handler error:', error)
      }
    }
  }

  /**
   * Register event handler
   */
  on(event: RealtimeSessionEventType, handler: (event: RealtimeSessionEvent) => void): () => void {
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

export type RealtimeSessionEventType = 'started' | 'paused' | 'stopped' | 'resumed' | 'switched'

export interface RealtimeSessionEvent {
  type: RealtimeSessionEventType
  sessionId: string
  session?: RealtimeSession
  newDeviceId?: string
}
