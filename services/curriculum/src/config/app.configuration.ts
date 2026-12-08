import { ValidationPipe, type INestApplication } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import helmet from 'helmet';

export function configureApplication(app: INestApplication): void {
  const config = app.get(ConfigService);

  const prefix = config.getOrThrow<string>('API_PREFIX');

  const origins = config
    .getOrThrow<string>('CORS_ORIGINS')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  for (const origin of origins) {
    const url = new URL(origin);

    const isHttpProtocol = url.protocol === 'http:' || url.protocol === 'https:';

    if (!isHttpProtocol || url.origin !== origin) {
      throw new Error('Invalid CORS origin configuration');
    }
  }

  app.setGlobalPrefix(prefix);

  app.use(helmet());

  app.enableCors({
    origin: origins,
    credentials: false,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept-Language', 'X-Request-Id'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      transformOptions: {
        enableImplicitConversion: false,
      },
    }),
  );

  app.enableShutdownHooks();
}
