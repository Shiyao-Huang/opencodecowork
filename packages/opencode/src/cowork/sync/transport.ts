import { v4 as uuidv4 } from 'uuid'
import { ConnectionStatus } from './realtime'

// ============================================================================
// Transport Types
// ============================================================================

/**
 * Transport type
 */
export type TransportType = 'websocket' | 'http' | 'https'

/**
 * Transport message
 */
export const TransportMessage = z.object({
  id: z.string(),
  type: z.enum(['session-start', 'session-update', 'session-end', 'error', 'ping', 'pong'] as const),
  timestamp: z.number(),
  data: z.any().optional(),
  error: z.string().optional(),
}).meta({
  ref: "Cowork.Remote.TransportMessage"
})

export type TransportMessage = z.infer<typeof TransportMessage>

// ============================================================================
// Transport Interface
// ============================================================================

/**
 * Abstract transport interface
 */
export interface Transport {
  type: TransportType
  connect(url: string): Promise<void>
  disconnect(): Promise<void>
  send(message: TransportMessage): Promise<void>
  onMessage(callback: (message: TransportMessage) => void): void
  onStatus(callback: (status: ConnectionStatus) => void): void
  isConnected(): boolean
}

// ============================================================================
// WebSocket Transport
// ============================================================================

/**
 * WebSocket transport for real-time communication
 */
export class WebSocketTransport implements Transport {
  type: TransportType = 'websocket'
  private ws: any = null // WebSocket
  private url: string = ''
  private status: ConnectionStatus = 'disconnected'
  private messageCallbacks: Set<(message: TransportMessage) => void> = new Set()
  private statusCallbacks: Set<(status: ConnectionStatus) => void> = new Set()
  private reconnectAttempts: number = 0
  private maxReconnectAttempts: number = 5

  constructor() {
    // WebSocket will be created on connect
  if (typeof WebSocket !== 'undefined') {
      this.ws = new WebSocket('')
    }
  }

  /**
   * Connect to WebSocket server
   */
  async connect(url: string): Promise<void> {
    this.url = url

    return new Promise((resolve, reject) => {
      try {
        if (typeof WebSocket === 'undefined') {
          reject(new Error('WebSocket not supported'))
          return
        }

        this.setStatus('connecting')

        this.ws = new WebSocket(url)
        this.ws.onopen = () => {
          this.reconnectAttempts = 0
          this.setStatus('connected')
          console.log('[WebSocketTransport] Connected to', url)
          resolve()
        }

        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data)
            this.notifyMessage(message)
          } catch (error) {
            console.error('[WebSocketTransport] Failed to parse message:', error)
          }
        }

        this.ws.onerror = (error) => {
          this.setStatus('error')
          console.error('[WebSocketTransport] Error:', error)
          reject(error)
        }

        this.ws.onclose = (event) => {
          this.setStatus('disconnected')
          console.log('[WebSocketTransport] Disconnected:', event.code, event.reason)

          // Attempt reconnection
          if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++
            setTimeout(() => this.connect(url), 1000 * Math.pow(2, this.reconnectAttempts))
          }
        }
      } catch (error) {
        this.setStatus('error')
        reject(error)
      }
    })
  }

  /**
   * Disconnect from server
   */
  async disconnect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close()
    }
    this.setStatus('disconnected')
  }

  /**
   * Send message to server
   */
  async send(message: TransportMessage): Promise<void> {
    if (!this.isConnected() || !this.ws) {
      throw new Error('Transport not connected')
    }

    return new Promise((resolve, reject) => {
      try {
        this.ws.send(JSON.stringify(message))
        resolve()
      } catch (error) {
        reject(error)
      }
    })
  }

  /**
   * Register message handler
   */
  onMessage(callback: (message: TransportMessage) => void): void {
    this.messageCallbacks.add(callback)

    return () => {
      this.messageCallbacks.delete(callback)
    }
  }

  /**
   * Register status handler
   */
  onStatus(callback: (status: ConnectionStatus) => void): void {
    this.statusCallbacks.add(callback)

    return () => {
      this.statusCallbacks.delete(callback)
    }
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.status === 'connected'
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private setStatus(status: ConnectionStatus): void {
    this.status = status
    this.notifyStatus(status)
  }

  private notifyMessage(message: TransportMessage): void {
    for (const callback of this.messageCallbacks) {
      try {
        callback(message)
      } catch (error) {
        console.error('[WebSocketTransport] Message handler error:', error)
      }
    }
  }

  private notifyStatus(status: ConnectionStatus): void {
    for (const callback of this.statusCallbacks) {
      try {
        callback(status)
      } catch (error) {
        console.error('[WebSocketTransport] Status handler error:', error)
      }
    }
  }
}

// ============================================================================
// HTTP Transport (Fallback)
// ============================================================================

/**
 * HTTP transport for request-response communication
 */
export class HTTPTransport implements Transport {
  type: TransportType = 'http'
  private baseUrl: string = ''
  private status: ConnectionStatus = 'disconnected'

  constructor() {}

  /**
   * Connect (HTTP is stateless)
   */
  async connect(url: string): Promise<void> {
    this.baseUrl = url
    this.setStatus('connected')
  }

  /**
   * Disconnect (HTTP is stateless)
   */
  async disconnect(): Promise<void> {
    this.setStatus('disconnected')
  }

  /**
   * Send message via HTTP POST
   */
  async send(message: TransportMessage): Promise<void> {
    if (!this.isConnected()) {
      throw new Error('Transport not connected')
    }

    try {
      const response = await fetch(`${this.baseUrl}/api/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(message),
      })

      const responseData = await response.json()

      this.notifyMessage(responseData)
    } catch (error) {
      console.error('[HTTPTransport] Request failed:', error)
      throw error
    }
  }

  /**
   * Register message handler
   */
  onMessage(callback: (message: TransportMessage) => void): void {
    // HTTP transport has one-off message handling via promises
    this.notifyMessage = callback

    return () => {}
  }

  /**
   * Register status handler
   */
  onStatus(callback: (status: ConnectionStatus) => void): void {
    callback(this.status)

    return () => {}
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.status === 'connected'
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private setStatus(status: ConnectionStatus): void {
    this.status = status
    this.notifyStatus(status)
  }

  private notifyMessage(message: TransportMessage): void {
    // Messages are handled via response callbacks in HTTP
    console.log('[HTTPTransport] Received message:', message)
  }

  private notifyStatus(status: ConnectionStatus): void {
    // Status is handled synchronously
    console.log('[HTTPTransport] Status:', status)
  }
}
