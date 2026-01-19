import { CoworkToolManager } from './tools/manager'

/**
 * Cowork Tools Module
 *
 * This module provides enhanced tools for Claude Cowork,
 * integrating with Opencode's existing tool system.
 */

export * from './tools/manager'

/**
 * Main entry point
 */
export class CoworkTools {
  private toolManager: CoworkToolManager

  constructor() {
    this.toolManager = new CoworkToolManager()
  }

  /**
   * Initialize Cowork tools
   */
  async initialize(): Promise<void> {
    await this.toolManager.initializeCoreTools()
  }

  /**
   * Get tool manager instance
   */
  getToolManager(): CoworkToolManager {
    return this.toolManager
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    await this.toolManager.cleanup()
  }
}
