import { Logger } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';

import { configureApplication } from './config/app.configuration.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);

  const port = configService.getOrThrow<number>('PORT');

  const host = configService.getOrThrow<string>('HOST');

  configureApplication(app);

  app.enableShutdownHooks();

  await app.listen(port, host);

  Logger.log(`Identity Service running at http://${host}:${port}`, 'Bootstrap');
}

bootstrap().catch(() => {
  Logger.error('Identity Service failed to start', 'Bootstrap');

  process.exit(1);
});
