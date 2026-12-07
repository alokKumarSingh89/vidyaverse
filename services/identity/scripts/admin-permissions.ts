import 'reflect-metadata';
import 'dotenv/config';

import { NestFactory } from '@nestjs/core';

import type { INestApplicationContext } from '@nestjs/common';

import type { AdminPermissionOperation } from '../src/modules/authorization/types/admin-permission-activation.types.js';

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  const operation = args[0];

  const confirmation = args[1];

  const validOperation =
    operation === 'enable' || operation === 'disable' || operation === 'status';

  const validArguments =
    operation === 'status'
      ? args.length === 1
      : args.length === 2 && confirmation === '--confirm-admin-permissions';

  if (!validOperation || !validArguments) {
    console.error('Usage: admin-permissions status');

    console.error(
      'Usage: admin-permissions enable --confirm-admin-permissions',
    );

    console.error(
      'Usage: admin-permissions disable --confirm-admin-permissions',
    );

    process.exitCode = 1;

    return;
  }

  if (process.env.NODE_ENV !== 'development') {
    console.error('Administrative operations require development environment');

    process.exitCode = 1;

    return;
  }

  let databaseUrl: URL;

  try {
    databaseUrl = new URL(process.env.DATABASE_URL ?? '');
  } catch {
    console.error('Invalid database configuration');

    process.exitCode = 1;

    return;
  }

  if (
    !['postgres:', 'postgresql:'].includes(databaseUrl.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(databaseUrl.hostname) ||
    databaseUrl.pathname !== '/identity_db'
  ) {
    console.error('Administrative operations require local identity_db');

    process.exitCode = 1;

    return;
  }

  let app: INestApplicationContext | undefined;

  try {
    const { AdminPermissionActivationModule } =
      await import('../src/modules/authorization/operations/admin-permission-activation.module.js');

    const { AdminPermissionActivationService } =
      await import('../src/modules/authorization/operations/admin-permission-activation.service.js');

    app = await NestFactory.createApplicationContext(
      AdminPermissionActivationModule,
      {
        logger: false,

        abortOnError: false,
      },
    );

    const service = app.get(AdminPermissionActivationService);

    const result = await service.execute(operation as AdminPermissionOperation);

    console.log(JSON.stringify(result, null, 2));
  } catch {
    console.error('Administrative permission operation failed');

    process.exitCode = 1;
  } finally {
    await app?.close();
  }
}

void main().catch(() => {
  console.error('Administrative operation terminated');

  process.exitCode = 1;
});
