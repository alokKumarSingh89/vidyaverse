import 'reflect-metadata';

import { Logger } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';

import { configureApplication } from './config/app.configuration.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    abortOnError: false,
  });

  try {
    configureApplication(app);

    const config = app.get(ConfigService);

    const port = config.getOrThrow<number>('PORT');

    const host = config.getOrThrow<string>('HOST');

    await app.listen(port, host);

    Logger.log(`Curriculum Service listening on ${host}:${port}`, 'Bootstrap');
  } catch (error) {
    await app.close();

    throw error;
  }
}

void bootstrap().catch(() => {
  Logger.error('Curriculum Service failed to start', 'Bootstrap');

  process.exitCode = 1;
});
