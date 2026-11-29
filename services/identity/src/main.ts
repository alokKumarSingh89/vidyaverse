import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const port = config.getOrThrow<number>('PORT');
  const host = config.getOrThrow<string>('HOST');
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();

  await app.listen(port, host);
  Logger.log(
    `Identity Service listening on http://${host}:${port}/api/v1`,
    'Bootstrap',
  );
}
bootstrap().catch((error: unknown) => {
  Logger.error(error, undefined, 'Bootstrap');
  process.exit(1);
});
