import type { GatewayRequestHandlerOptions, OpenClawPluginApi } from "openclaw/plugin-sdk";
import { emptyPluginConfigSchema } from "openclaw/plugin-sdk";
// Import validation utilities from core gateway protocol
// These are not re-exported in plugin-sdk but are needed for gateway method handlers
import type { ErrorCode } from "../../src/gateway/protocol/schema/error-codes.js";
import {
  validateMatrixVerifyRecoveryKeyParams,
  formatValidationErrors,
} from "../../src/gateway/protocol/index.js";
import { ErrorCodes, errorShape } from "../../src/gateway/protocol/schema/error-codes.js";
import { matrixPlugin } from "./src/channel.js";
import {
  getMatrixRecoveryKeyHandler,
  getMatrixVerificationStore,
} from "./src/matrix/recovery-key/registry.js";
import { setMatrixRuntime } from "./src/runtime.js";

/**
 * Gateway method registration for Matrix verification.
 *
 * Following OpenClaw's extension pattern (see voice-call extension),
 * Matrix-specific RPC methods are registered here via api.registerGatewayMethod()
 * rather than in src/gateway/server-methods/. This keeps the extension
 * fully self-contained and avoids cross-boundary imports.
 *
 * Methods registered:
 * - matrix.verify.recoveryKey: Verify device using recovery key
 * - matrix.verify.status: Get current verification status
 */

const plugin = {
  id: "matrix",
  name: "Matrix",
  description: "Matrix channel plugin (matrix-js-sdk)",
  configSchema: emptyPluginConfigSchema(),
  register(api: OpenClawPluginApi) {
    setMatrixRuntime(api.runtime);
    api.registerChannel({ plugin: matrixPlugin });

    // Register gateway RPC methods for Matrix recovery key verification
    api.registerGatewayMethod(
      "matrix.verify.recoveryKey",
      async ({ params, respond }: GatewayRequestHandlerOptions) => {
        // Validate parameters
        if (!validateMatrixVerifyRecoveryKeyParams(params)) {
          respond(
            false,
            undefined,
            errorShape(
              ErrorCodes.INVALID_REQUEST,
              `invalid matrix.verify.recoveryKey params: ${formatValidationErrors(validateMatrixVerifyRecoveryKeyParams.errors)}`,
            ),
          );
          return;
        }

        const { key } = params as { key: string };

        try {
          // Get RecoveryKeyHandler from registry
          const handler = getMatrixRecoveryKeyHandler();
          if (!handler) {
            throw new Error("Matrix recovery key handler not initialized");
          }

          // Verify device with recovery key
          const result = await handler.verifyWithRecoveryKey(key);
          respond(true, result);
        } catch (err: unknown) {
          const errorMessage = err instanceof Error ? err.message : String(err);
          respond(true, {
            success: false,
            error: errorMessage,
            backupRestored: false,
            restoredSessionCount: 0,
          });
        }
      },
    );

    api.registerGatewayMethod(
      "matrix.verify.status",
      async ({ respond }: GatewayRequestHandlerOptions) => {
        try {
          // Get verification store from registry
          const store = getMatrixVerificationStore();

          if (!store) {
            throw new Error("Matrix verification store not initialized");
          }

          // Return current verification state
          respond(true, {
            deviceId: store.getDeviceId(),
            deviceVerified: store.isDeviceVerified(),
            verifiedAt: store.getVerifiedAt(),
            keyBackupVersion: store.getKeyBackupVersion(),
            restoredSessionCount: store.getRestoredSessionCount(),
          });
        } catch (err: unknown) {
          const errorMessage = err instanceof Error ? err.message : String(err);
          respond(true, {
            deviceId: null,
            deviceVerified: false,
            verifiedAt: null,
            keyBackupVersion: null,
            restoredSessionCount: 0,
            error: errorMessage,
          });
        }
      },
    );
  },
};

export default plugin;
