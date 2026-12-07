import 'reflect-metadata';

import 'dotenv/config';

import { HttpException, type INestApplicationContext } from '@nestjs/common';

import { NestFactory } from '@nestjs/core';

import { SuperAdminCliModule } from './super-admin-cli.module.js';

import { SuperAdminProvisioningService } from '../modules/authorization/services/super-admin-provisioning.service.js';

import {
  assertSafeProvisioningEnvironment,
  parseSuperAdminArguments,
} from './super-admin-cli.util.js';

async function main(): Promise<void> {
  let app: INestApplicationContext | undefined;

  try {
    assertSafeProvisioningEnvironment(process.env);

    const input = parseSuperAdminArguments(process.argv.slice(2));

    app = await NestFactory.createApplicationContext(
      SuperAdminCliModule,

      {
        logger: false,

        abortOnError: false,
      },
    );

    const provisioning = app.get(SuperAdminProvisioningService);

    const result = await provisioning.provision(input);

    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    const message =
      error instanceof HttpException
        ? error.message
        : 'SUPER_ADMIN provisioning failed';

    process.stderr.write(`${message}\n`);

    process.exitCode = 1;
  } finally {
    if (app) {
      await app.close();
    }
  }
}

void main().catch(() => {
  process.stderr.write('SUPER_ADMIN provisioning terminated unexpectedly\n');

  process.exitCode = 1;
});
