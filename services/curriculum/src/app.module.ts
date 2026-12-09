import { AcademicCatalogModule } from './modules/academic-catalog/academic-catalog.module.js';
import { PublishingModule } from './modules/publishing/publishing.module.js';
import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { environmentValidationSchema } from './config/environment.validation.js';

import { DatabaseModule } from './modules/database/database.module.js';

import { HealthModule } from './modules/health/health.module.js';

import { CurriculumQueryModule } from './modules/curriculum-query/curriculum-query.module.js';

@Module({
  imports: [
    PublishingModule,
    CurriculumQueryModule,
    AcademicCatalogModule,
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,

      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',

      validationSchema: environmentValidationSchema.prefs({
        allowUnknown: true,
        abortEarly: false,
      }),
    }),

    DatabaseModule,
    HealthModule,
  ],
})
export class AppModule {}
