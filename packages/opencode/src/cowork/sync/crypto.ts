import { z } from 'zod'
import * as crypto from 'crypto'

// ============================================================================
// Encryption Types
// ============================================================================

/**
 * Encryption algorithm
 */
export type EncryptionAlgorithm = 'aes-256-gcm' | 'aes-256-cbc' | 'chacha20-poly1305'

/**
 * Key pair for encryption
 */
export const CryptoKeyPair = z.object({
  publicKey: z.string(),
  privateKey: z.string(),
  algorithm: z.enum(['aes-256-gcm', 'aes-256-cbc', 'chacha20-poly1305'] as const),
  keyId: z.string(),
  createdAt: z.number(),
}).meta({
  ref: "Cowork.Remote.CryptoKeyPair"
})

export type CryptoKeyPair = z.infer<typeof CryptoKeyPair>

/**
 * Encrypted data wrapper
 */
export const EncryptedData = z.object({
  data: z.string(), // Base64 encrypted data
  iv: z.string(), // Initialization vector
  authTag: z.string().optional(), // Authentication tag (for GCM)
  algorithm: z.string(),
  keyId: z.string(),
}).meta({
  ref: "Cowork.Remote.EncryptedData"
})

export type EncryptedData = z.infer<typeof EncryptedData>

// ============================================================================
// Crypto Manager
// ============================================================================

/**
 * Handles encryption and decryption for Cowork remote functionality
 *
 * Responsibilities:
 * - Generate encryption key pairs
 * - Encrypt data with public keys
 * - Decrypt data with private keys
 * - Sign and verify data
 */
export class CryptoManager {
  private algorithm: EncryptionAlgorithm = 'aes-256-gcm'
  private keyPairs: Map<string, CryptoKeyPair> = new Map()
  private eventHandlers: Map<string, (event: CryptoEvent) => void> = new Map()

  constructor(options?: CryptoManagerOptions) {
    this.algorithm = options?.algorithm || 'aes-256-gcm'
  }

  // ========================================================================
  // Key Generation
  // ========================================================================

  /**
   * Generate new key pair for encryption
   */
  async generateKeyPair(): Promise<CryptoKeyPair> {
    const keyId = this.generateKeyId()
    const { publicKey, privateKey } = await this.generateKeys()

    const keyPair: CryptoKeyPair = {
      publicKey,
      privateKey, // Note: Should be stored securely
      algorithm: this.algorithm,
      keyId,
      createdAt: Date.now(),
    }

    this.keyPairs.set(keyId, keyPair)

    this.emit({
      type: 'key-generated',
      keyPair,
    })

    return keyPair
  }

  /**
   * Generate encryption keys
   */
  private async generateKeys(): Promise<{ publicKey: string; privateKey: string }> {
    // TODO: Use Web Crypto API or Node.js crypto module
    // For now, generate mock keys
    const publicKey = crypto.randomBytes(32).toString('hex')
    const privateKey = crypto.randomBytes(32).toString('hex')

    return { publicKey, privateKey }
  }

  private generateKeyId(): string {
    return crypto.randomUUID()
  }

  // ========================================================================
  // Encryption
  // ========================================================================

  /**
   * Encrypt data with recipient's public key
   */
  async encrypt(data: string, publicKey: string): Promise<EncryptedData> {
    try {
      const iv = crypto.randomBytes(16)
      const cipher = crypto.createCipheriv(this.algorithm, publicKey, iv)

      let encrypted = cipher.update(data, 'utf8')
      encrypted = Buffer.concat([encrypted, cipher.final()])

      const result: EncryptedData = {
        data: encrypted.toString('base64'),
        iv: iv.toString('hex'),
        algorithm: this.algorithm,
        keyId: this.findKeyIdByPublicKey(publicKey),
      }

      this.emit({
        type: 'encrypted',
        dataSize: data.length,
      })

      return result
    } catch (error) {
      this.emit({
        type: 'error',
        error: error instanceof Error ? error : new Error(String(error)),
      })
      throw error
    }
  }

  /**
   * Encrypt data for multiple recipients
   */
  async encryptMulti(data: string, publicKeys: string[]): Promise<Map<string, EncryptedData>> {
    const results = new Map<string, EncryptedData>()

    for (const publicKey of publicKeys) {
      const encrypted = await this.encrypt(data, publicKey)
      results.set(publicKey, encrypted)
    }

    return results
  }

  // ========================================================================
  // Decryption
  // ========================================================================

  /**
   * Decrypt data with private key
   */
  async decrypt(encryptedData: EncryptedData, privateKey: string): Promise<string> {
    try {
      const iv = Buffer.from(encryptedData.iv, 'hex')
      const decipher = crypto.createDecipheriv(
        this.algorithm,
        privateKey,
        iv
      )

      let decrypted = decipher.update(Buffer.from(encryptedData.data, 'base64'))
      decrypted = Buffer.concat([decrypted, decipher.final()])

      this.emit({
        type: 'decrypted',
        dataSize: decrypted.length,
      })

      return decrypted.toString('utf8')
    } catch (error) {
      this.emit({
        type: 'error',
        error: error instanceof Error ? error : new Error(String(error)),
      })
      throw error
    }
  }

  // ========================================================================
  // Signing
  // ========================================================================

  /**
   * Sign data with private key
   */
  async sign(data: string, privateKey: string): Promise<string> {
    const sign = crypto.createSign('sha256')
    sign.update(data)
    const signature = sign.sign(privateKey)

    return signature.toString('hex')
  }

  /**
   * Verify signature with public key
   */
  async verify(
    data: string,
    signature: string,
    publicKey: string
  ): Promise<boolean> {
    const verify = crypto.createVerify('sha256')
    verify.update(data)
    const isValid = verify.verify(publicKey, signature)

    return isValid
  }

  // ========================================================================
  // Key Management
  // ========================================================================

  /**
   * Get key pair by key ID
   */
  getKeyPair(keyId: string): CryptoKeyPair | undefined {
    return this.keyPairs.get(keyId)
  }

  /**
   * Get all key pairs
   */
  getAllKeyPairs(): CryptoKeyPair[] {
    return Array.from(this.keyPairs.values())
  }

  /**
   * Delete key pair
   */
  deleteKeyPair(keyId: string): void {
    const keyPair = this.keyPairs.get(keyId)
    if (keyPair) {
      // TODO: Remove from secure storage
      this.keyPairs.delete(keyId)

      this.emit({
        type: 'key-deleted',
        keyId,
      })
    }
  }

  /**
   * Find key ID by public key
   */
  private findKeyIdByPublicKey(publicKey: string): string {
    for (const [keyId, keyPair] of this.keyPairs.entries()) {
      if (keyPair.publicKey === publicKey) {
        return keyId
      }
    }
    return 'unknown'
  }

  // ========================================================================
  // Event System
  // ========================================================================

  private emit(event: CryptoEvent): void {
    for (const handler of this.eventHandlers.values()) {
      try {
        handler(event)
      } catch (error) {
        console.error('[CryptoManager] Event handler error:', error)
      }
    }
  }

  /**
   * Register event handler
   */
  on(event: CryptoEventType, handler: (event: CryptoEvent) => void): () => void {
    const key = `${event}:${crypto.randomUUID()}`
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

export type CryptoEventType = 'key-generated' | 'encrypted' | 'decrypted' | 'signed' | 'verified' | 'key-deleted' | 'error'

export interface CryptoManagerOptions {
  algorithm?: EncryptionAlgorithm
  keyStorage?: 'memory' | 'keychain' // TODO: keychain support
}

export interface CryptoEvent {
  type: CryptoEventType
  keyPair?: CryptoKeyPair
  keyId?: string
  dataSize?: number
  error?: Error
}
