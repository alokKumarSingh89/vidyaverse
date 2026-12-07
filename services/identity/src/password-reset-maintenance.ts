import 'reflect-metadata';

import { Logger } from '@nestjs/common';

import type { INestApplicationContext } from '@nestjs/common';

import { NestFactory } from '@nestjs/core';

import { PasswordResetMaintenanceModule } from './password-reset-maintenance.module.js';

import { PasswordResetMaintenanceService } from './modules/password-management/services/password-reset-maintenance.service.js';

const logger = new Logger('PasswordResetMaintenance');

async function bootstrap(): Promise<void> {
  const abortController = new AbortController();

  let app: INestApplicationContext | undefined;

  const shutdown = (): void => {
    abortController.abort();
  };

  process.once('SIGTERM', shutdown);

  process.once('SIGINT', shutdown);

  try {
    app = await NestFactory.createApplicationContext(
      PasswordResetMaintenanceModule,

      {
        abortOnError: false,
      },
    );

    const maintenance = app.get(PasswordResetMaintenanceService);

    const result = await maintenance.run({
      signal: abortController.signal,
    });

    logger.log(
      JSON.stringify({
        event: 'identity.password_reset.maintenance.completed',

        ...result,
      }),
    );

    process.exitCode = result.stopReason === 'ABORTED' ? 2 : 0;
  } catch {
    logger.error('Password reset maintenance failed');

    process.exitCode = 1;
  } finally {
    process.removeListener('SIGTERM', shutdown);

    process.removeListener('SIGINT', shutdown);

    try {
      await app?.close();
    } catch {
      logger.error('Password reset maintenance shutdown failed');

      process.exitCode = 1;
    }
  }
}

void bootstrap();
