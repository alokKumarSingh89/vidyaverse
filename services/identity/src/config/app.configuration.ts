import {
  type INestApplication,
  RequestMethod,
  ValidationPipe,
} from '@nestjs/common';

import { JWKS_POLICY } from '../modules/token/constants/jwks.constants.js';

export function configureApplication(app: INestApplication): void {
  app.setGlobalPrefix('api/v1', {
    exclude: [
      {
        path: JWKS_POLICY.endpoint.replace(/^\//, ''),
        method: RequestMethod.GET,
      },
    ],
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

      validationError: {
        target: false,
        value: false,
      },
    }),
  );
}
