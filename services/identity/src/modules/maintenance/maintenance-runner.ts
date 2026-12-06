import type {
  SessionMaintenanceOptions,
  SessionMaintenanceResult,
} from '../session/services/session-maintenance.service.js';

export interface MaintenanceExecutionContext {
  run(options: SessionMaintenanceOptions): Promise<SessionMaintenanceResult>;

  close(): Promise<void>;
}

export interface MaintenanceLogger {
  log(message: string): void;

  error(message: string): void;
}

export interface MaintenanceRunnerOptions {
  createContext(): Promise<MaintenanceExecutionContext>;

  logger: MaintenanceLogger;

  signal: AbortSignal;

  maintenanceOptions?: Omit<SessionMaintenanceOptions, 'signal'>;
}

export const MAINTENANCE_EXIT_CODE = {
  SUCCESS: 0,

  FAILURE: 1,

  INTERRUPTED: 2,
} as const;

export type MaintenanceExitCode =
  (typeof MAINTENANCE_EXIT_CODE)[keyof typeof MAINTENANCE_EXIT_CODE];

export async function runMaintenance(
  options: MaintenanceRunnerOptions,
): Promise<MaintenanceExitCode> {
  const { createContext, logger, signal, maintenanceOptions } = options;

  let context: MaintenanceExecutionContext | undefined;

  let exitCode: MaintenanceExitCode = MAINTENANCE_EXIT_CODE.SUCCESS;

  try {
    if (signal.aborted) {
      logger.log('SESSION_MAINTENANCE_INTERRUPTED');

      return MAINTENANCE_EXIT_CODE.INTERRUPTED;
    }

    context = await createContext();

    const result = await context.run({
      ...maintenanceOptions,
      signal,
    });

    logger.log(
      JSON.stringify({
        event: 'SESSION_MAINTENANCE_COMPLETED',

        processedBatches: result.processedBatches,

        expiredSessions: result.expiredSessions,

        durationMs: Math.round(result.durationMs),

        stopReason: result.stopReason,
      }),
    );

    if (signal.aborted || result.stopReason === 'ABORTED') {
      exitCode = MAINTENANCE_EXIT_CODE.INTERRUPTED;
    }
  } catch {
    // Never log connection strings,
    // session identifiers or raw database errors.
    logger.error('SESSION_MAINTENANCE_FAILED');

    exitCode = MAINTENANCE_EXIT_CODE.FAILURE;
  } finally {
    if (context) {
      try {
        await context.close();
      } catch {
        logger.error('SESSION_MAINTENANCE_SHUTDOWN_FAILED');

        exitCode = MAINTENANCE_EXIT_CODE.FAILURE;
      }
    }
  }

  return exitCode;
}
