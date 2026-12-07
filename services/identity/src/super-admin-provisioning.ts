import 'reflect-metadata';

import { HttpException, type INestApplicationContext } from '@nestjs/common';

import { NestFactory } from '@nestjs/core';

import { ConfigService } from '@nestjs/config';

import { SuperAdminProvisioningModule } from './super-admin-provisioning.module.js';

import { SuperAdminProvisioningService } from './modules/authorization/services/super-admin-provisioning.service.js';

import { normalizeResourceIdentifier } from './modules/authorization/utils/role-management-input.util.js';

function assertLocalDevelopmentDatabase(databaseUrl: string): void {
  const url = new URL(databaseUrl);

  const allowedHosts = ['localhost', '127.0.0.1', '[::1]'];

  if (
    !['postgresql:', 'postgres:'].includes(url.protocol) ||
    !allowedHosts.includes(url.hostname) ||
    url.pathname !== '/identity_db'
  ) {
    throw new Error(
      'Provisioning requires the local identity development database',
    );
  }
}

async function bootstrap(): Promise<void> {
  let application: INestApplicationContext | undefined;

  try {
    if (
      process.env.NODE_ENV === 'production' ||
      process.env.NODE_ENV === 'test'
    ) {
      throw new Error('This provisioning CLI is development-only');
    }

    const argumentsList = process.argv.slice(2);

    if (
      argumentsList.length !== 2 ||
      argumentsList[1] !== '--confirm-super-admin'
    ) {
      console.error(
        'Usage: super-admin-provisioning <user-id> --confirm-super-admin',
      );

      process.exitCode = 1;

      return;
    }

    const targetUserId = normalizeResourceIdentifier(argumentsList[0]);

    application = await NestFactory.createApplicationContext(
      SuperAdminProvisioningModule,

      {
        abortOnError: false,

        logger: ['error', 'warn'],
      },
    );

    const config = application.get(ConfigService);

    if (config.get<string>('NODE_ENV') !== 'development') {
      throw new Error('Development environment required');
    }

    assertLocalDevelopmentDatabase(config.getOrThrow<string>('DATABASE_URL'));

    const provisioning = application.get(SuperAdminProvisioningService);

    const result = await provisioning.provision({
      userId: targetUserId,
    });
    console.log(
      JSON.stringify({
        event: 'identity.super_admin.provisioning.completed',

        ...result,
      }),
    );

    process.exitCode = 0;
  } catch (error) {
    const status =
      error instanceof HttpException ? error.getStatus() : undefined;

    console.error(
      JSON.stringify({
        event: 'identity.super_admin.provisioning.failed',

        status,

        message:
          status === 400
            ? 'Invalid provisioning input'
            : status === 404
              ? 'Target user not found'
              : status === 409
                ? 'Provisioning eligibility or configuration conflict'
                : 'Provisioning failed',
      }),
    );

    process.exitCode = 1;
  } finally {
    if (application) {
      try {
        await application.close();
      } catch {
        process.exitCode = 1;
      }
    }
  }
}

void bootstrap();
