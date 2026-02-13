/**
 * Global registry for Matrix recovery key handler.
 * Allows CLI and gateway RPC to access handler instance.
 */

import type { RecoveryKeyHandler } from "./handler.js";
import type { RecoveryKeyStore } from "./store.js";

let globalHandler: RecoveryKeyHandler | null = null;

/**
 * Register the recovery key handler instance (called by monitor on startup).
 */
export function registerMatrixRecoveryKeyHandler(handler: RecoveryKeyHandler): void {
  globalHandler = handler;
}

/**
 * Get the registered recovery key handler instance.
 * Returns null if handler is not initialized.
 */
export function getMatrixRecoveryKeyHandler(): RecoveryKeyHandler | null {
  return globalHandler;
}

/**
 * Unregister the recovery key handler (called on shutdown).
 */
export function unregisterMatrixRecoveryKeyHandler(): void {
  globalHandler = null;
}

/**
 * Get the verification store from the handler.
 */
export function getMatrixVerificationStore(): RecoveryKeyStore | null {
  if (!globalHandler) {
    return null;
  }
  return globalHandler.getStore();
}
