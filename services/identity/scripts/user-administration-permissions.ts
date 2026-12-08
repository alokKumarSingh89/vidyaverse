import 'reflect-metadata';
import 'dotenv/config';

import type { INestApplicationContext } from '@nestjs/common';

import {
  assertActivationEnvironment,
  parseActivationArguments,
} from '../src/modules/user-administration/utils/user-administration-activation.util.js';

async function main(): Promise<void> {
  let application: INestApplicationContext | undefined;

  try {
    const operation = parseActivationArguments(process.argv.slice(2));

    assertActivationEnvironment(process.env.NODE_ENV, process.env.DATABASE_URL);

    const { NestFactory } = await import('@nestjs/core');

    const { UserAdministrationActivationModule } =
      await import('../src/modules/user-administration/operations/user-administration-activation.module.js');

    const { UserAdministrationActivationService } =
      await import('../src/modules/user-administration/operations/user-administration-activation.service.js');

    application = await NestFactory.createApplicationContext(
      UserAdministrationActivationModule,
      {
        logger: false,
        abortOnError: false,
      },
    );

    const service = application.get(UserAdministrationActivationService);

    const result = await service.execute(operation);

    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error(
        '[UserAdministrationActivation]',
        error instanceof Error ? error.name : 'UnknownError',
      );

      if (error instanceof Error) {
        const message = error.message.replace(
          /postgres(?:ql)?:\/\/[^\s"'`]+/gi,
          '[REDACTED_DATABASE_URL]',
        );

        console.error(message);
      }
    }

    process.stderr.write(
      'User administration permission operation rejected or unavailable.\n',
    );

    process.exitCode = 1;
  } finally {
    if (application) {
      await application.close();
    }
  }
}

void main().catch(() => {
  process.stderr.write('User administration permission operation failed.\n');

  process.exitCode = 1;
});
