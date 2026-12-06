import 'reflect-metadata';

import { Logger, type INestApplicationContext } from '@nestjs/common';

import { NestFactory } from '@nestjs/core';

import { RefreshTokenMaintenanceModule } from './refresh-token-maintenance.module.js';

import { RefreshTokenMaintenanceService } from './modules/refresh-token/services/refresh-token-maintenance.service.js';

const logger = new Logger('RefreshTokenMaintenance');

async function bootstrap(): Promise<void> {
  let application: INestApplicationContext | undefined;

  const controller = new AbortController();

  const handleSignal = () => {
    controller.abort();
  };

  process.once(
    'SIGTERM',

    handleSignal,
  );

  process.once(
    'SIGINT',

    handleSignal,
  );

  try {
    application = await NestFactory.createApplicationContext(
      RefreshTokenMaintenanceModule,

      {
        abortOnError: false,
      },
    );

    const service = application.get(RefreshTokenMaintenanceService);

    const result = await service.run({
      signal: controller.signal,
    });

    logger.log(
      JSON.stringify({
        event: 'REFRESH_TOKEN_MAINTENANCE_COMPLETED',

        ...result,
      }),
    );

    process.exitCode = result.stopReason === 'ABORTED' ? 2 : 0;
  } catch {
    logger.error('REFRESH_TOKEN_MAINTENANCE_FAILED');

    process.exitCode = 1;
  } finally {
    process.removeListener(
      'SIGTERM',

      handleSignal,
    );

    process.removeListener(
      'SIGINT',

      handleSignal,
    );

    if (application) {
      try {
        await application.close();
      } catch {
        logger.error('REFRESH_TOKEN_MAINTENANCE_SHUTDOWN_FAILED');

        process.exitCode = 1;
      }
    }
  }
}

void bootstrap();
