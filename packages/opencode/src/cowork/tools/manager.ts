/**
 * Cowork Tools and File System Integration
 *
 * This module provides enhanced tools for Claude Cowork,
 * integrating with Opencode's existing tool system.
 *
 * Responsibilities:
 * - Enhanced file operations
 * - Cowork-specific tools
 * - Tool integration layer
 * - Workspace management
 */

export * from './types'

// ============================================================================
// Cowork Tool Types
// ============================================================================

/**
 * Cowork-specific tool operations
 */
export type CoworkToolType =
  | 'cowork_read'
  | 'cowork_write'
  | 'cowork_batch_rename'
  | 'cowork_classify'
  | 'cowork_batch_delete'
  | 'cowork_approval_request'
  | 'cowork_approval_response'

/**
 * File operation context
 */
export const FileOperationContext = z.object({
  sessionId: z.string(),
  taskId: z.string(),
  operationType: z.enum(['read', 'write', 'delete', 'rename', 'classify'] as const),
  path: z.string(),
  content: z.string().optional(),
  reason: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
}).meta({
  ref: "Cowork.FileOperationContext"
})

export type FileOperationContext = z.infer<typeof FileOperationContext>

/**
 * Approval request/response
 */
export const ApprovalResponse = z.object({
  approved: z.boolean(),
  remember: z.enum(['once', 'session', 'always'] as const).optional(),
  deniedReason: z.string().optional(),
  timestamp: z.number(),
}).meta({
  ref: "Cowork.ApprovalResponse"
})

export type ApprovalResponse = z.infer<typeof ApprovalResponse>

/**
 * Batch operation result
 */
export const BatchResult = z.object({
  success: z.boolean(),
  operations: z.array(z.object({
    operation: z.string(),
    path: z.string(),
    success: z.boolean(),
    error: z.string().optional(),
  })),
  totalCount: z.number(),
  completedCount: z.number(),
  errors: z.array(z.string()),
}).meta({
  ref: "Cowork.BatchResult"
})

export type BatchResult = z.infer<typeof BatchResult>

// ============================================================================
// Cowork Tool Manager
// ============================================================================

/**
 * Manages Cowork-specific tools and integration
 *
 * This class provides:
 * - Integration with Opencode's tool registry
 * - Cowork tool implementations
 * - Tool lifecycle management
 * - Approval workflow
 */
export class CoworkToolManager {
  private tools: Map<string, CoworkTool> = new Map()
  private approvalCallbacks: Map<string, (req: ApprovalRequest) => Promise<ApprovalResponse>> = new Map()

  constructor() {
    this.initializeCoreTools()
  }

  /**
   * Initialize Cowork tools
   */
  private initializeCoreTools(): void {
    // Register Cowork-specific tools
    // These extend Opencode's existing tools
    console.log('[CoworkToolManager] Initialized Cowork tools')
  }

  /**
   * Register Cowork tool
   */
  registerTool(tool: CoworkTool): void {
    this.tools.set(tool.name, tool)
  }

  /**
   * Get tool by name
   */
  getTool(name: string): CoworkTool | undefined {
    return this.tools.get(name)
  }

  /**
   * Get all tools
   */
  getAllTools(): CoworkTool[] {
    return Array.from(this.tools.values())
  }

  /**
   * Register approval callback
   */
  registerApprovalCallback(id: string, callback: (req: ApprovalRequest) => Promise<ApprovalResponse>): void {
    this.approvalCallbacks.set(id, callback)
  }

  /**
   * Request approval for file operation
   */
  async requestApproval(operation: FileOperationContext): Promise<ApprovalResponse> {
    // TUI will handle approval, but we need to store the request
    const storedReq: ApprovalRequest = {
      id: `approval_${Date.now()}`,
      operation: operation.operationType,
      path: operation.path,
      taskId: operation.taskId,
      sessionId: operation.sessionId,
      content: operation.content,
      reason: operation.reason,
      metadata: operation.metadata,
      requestedAt: Date.now(),
    }

    // Save to pending approvals storage
    // TODO: Implement approval storage

    // For now, auto-approve for testing
    const response: ApprovalResponse = {
      approved: true,
      timestamp: Date.now(),
    }

    return response
  }

  /**
   * Execute Cowork tool
   */
  async executeTool(
    toolName: string,
    params: Record<string, any>
  ): Promise<any> {
    const tool = this.tools.get(toolName)
    if (!tool) {
      throw new Error(`Tool ${toolName} not found`)
    }

    return tool.execute(params)
  }

  /**
   * Batch file operations
   */
  async batchOperations(
    operations: FileOperationContext[]
  ): Promise<BatchResult> {
    const results: BatchResult['operations'] = []
    const errors: string[] = []

    for (const operation of operations) {
      try {
        const approval = await this.requestApproval(operation)

        if (!approval.approved) {
          errors.push(`Operation denied: ${operation.operationType}`)
          results.push({
            operation: operation.operationType,
            path: operation.path,
            success: false,
            error: approval.deniedReason || 'Denied',
          })
          continue
        }

        const result = await this.executeTool(operation.operationType, {
          context: operation,
        })

        results.push({
          operation: operation.operationType,
          path: operation.path,
          success: true,
          error: undefined,
        })
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error)
        errors.push(errorMsg)
        results.push({
          operation: operation.operationType,
          path: operation.path,
          success: false,
          error: errorMsg,
        })
      }
    }

    return {
      success: results.every(r => r.success),
      operations: results,
      totalCount: operations.length,
      completedCount: results.filter(r => r.success).length,
      errors,
    }
  }

  // ========================================================================
  // Workspace Management
  // ========================================================================

  /**
   * Get authorized workspace folders
   */
  async getAuthorizedFolders(): Promise<string[]> {
    // TODO: Read from Cowork config
    return ['.cowork-workspace']
  }

  /**
   * Add authorized folder
   */
  async addAuthorizedFolder(folder: string): Promise<void> {
    // TODO: Save to Cowork config
    console.log(`[CoworkToolManager] Added authorized folder: ${folder}`)
  }

  /**
   * Remove authorized folder
   */
  async removeAuthorizedFolder(folder: string): Promise<void> {
    // TODO: Remove from Cowork config
    console.log(`[CoworkToolManager] Removed authorized folder: ${folder}`)
  }

  // ========================================================================
  // Cleanup
  // ========================================================================

  /**
   * Cleanup all resources
   */
  async cleanup(): Promise<void> {
    this.tools.clear()
    this.approvalCallbacks.clear()
  }
}

// ============================================================================
// Internal Types
// ============================================================================

export interface ApprovalRequest {
  id: string
  operation: string
  path: string
  taskId: string
  sessionId: string
  content?: string
  reason?: string
  metadata?: Record<string, any>
  requestedAt: number
}

export interface CoworkTool {
  name: string
  description: string
  execute(params: Record<string, any>): Promise<any>
}

export interface WorkspaceConfig {
  authorizedFolders: string[]
  defaultFolder: string
}

export interface CoworkToolsConfig {
  enableApprovals: boolean
  autoApproveSafeOperations: boolean
  rememberApprovalDuration: number // in days
}
