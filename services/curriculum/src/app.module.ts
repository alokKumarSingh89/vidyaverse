import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { environmentValidationSchema } from './config/environment.validation.js';

import { HealthModule } from './modules/health/health.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,

      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',

      validate: (configuration: Record<string, unknown>) => {
        const { error, value } = environmentValidationSchema.validate(configuration);

        if (error) {
          throw new Error(`Environment validation failed: ${error.message}`);
        }

        return value;
      },
    }),

    HealthModule,
  ],
})
export class AppModule {}
