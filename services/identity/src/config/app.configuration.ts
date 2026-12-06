import { INestApplication, ValidationPipe } from '@nestjs/common';

export function configureApplication(app: INestApplication): void {
  app.setGlobalPrefix('api/v1');

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,

      whitelist: true,

      forbidNonWhitelisted: true,

      forbidUnknownValues: true,

      transformOptions: {
        enableImplicitConversion: false,
      },

      validationError: {
        target: false,
        value: false,
      },
    }),
  );
}
