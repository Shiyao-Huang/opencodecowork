/**
 * Cowork Tools - Type definitions
 */

import { CoworkToolType, FileOperationContext, ApprovalResponse, BatchResult } from './tools/manager'

// ============================================================================
// Re-export from manager
// ============================================================================

export * from './tools/manager'

export type {
  CoworkToolType,
  FileOperationContext,
  ApprovalResponse,
  BatchResult,
}
