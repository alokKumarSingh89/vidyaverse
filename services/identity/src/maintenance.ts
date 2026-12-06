import { Logger } from '@nestjs/common';

import { NestFactory } from '@nestjs/core';

import { MaintenanceModule } from './modules/maintenance/maintenance.module.js';

import {
  MAINTENANCE_EXIT_CODE,
  runMaintenance,
} from './modules/maintenance/maintenance-runner.js';

import { SessionMaintenanceService } from './modules/session/services/session-maintenance.service.js';

async function bootstrap(): Promise<void> {
  const logger = new Logger('IdentityMaintenance');

  const controller = new AbortController();

  const handleTermination = (): void => {
    if (!controller.signal.aborted) {
      logger.log('SESSION_MAINTENANCE_SHUTDOWN_REQUESTED');

      controller.abort();
    }
  };

  process.on('SIGTERM', handleTermination);

  process.on('SIGINT', handleTermination);

  try {
    process.exitCode = await runMaintenance({
      signal: controller.signal,

      logger,

      maintenanceOptions: {
        batchSize: 100,

        maximumBatches: 20,

        maximumRuntimeMs: 30_000,
      },

      createContext: async () => {
        const app = await NestFactory.createApplicationContext(
          MaintenanceModule,
          {
            abortOnError: false,

            logger: false,
          },
        );

        try {
          const maintenance = app.get(SessionMaintenanceService);

          return {
            run: (options) => maintenance.run(options),

            close: () => app.close(),
          };
        } catch (error) {
          await app.close();

          throw error;
        }
      },
    });
  } finally {
    process.off('SIGTERM', handleTermination);

    process.off('SIGINT', handleTermination);
  }
}

void bootstrap().catch(() => {
  const logger = new Logger('IdentityMaintenance');

  logger.error('SESSION_MAINTENANCE_BOOTSTRAP_FAILED');

  process.exitCode = MAINTENANCE_EXIT_CODE.FAILURE;
});
