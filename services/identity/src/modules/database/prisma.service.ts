import { Inject, Injectable, Logger } from '@nestjs/common';

import type { OnModuleInit, OnApplicationShutdown } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../../generated/prisma/client.js';
import { resolvePostgresSchema } from './utils/postgres-schema.util.js';
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnApplicationShutdown
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(
    @Inject(ConfigService)
    configService: ConfigService,
  ) {
    const databaseUrl = configService.getOrThrow<string>('DATABASE_URL');

    const database = resolvePostgresSchema(databaseUrl);
    const adapter = new PrismaPg(
      {
        connectionString: database.connectionString,

        options: database.options,

        max: configService.getOrThrow<number>('DATABASE_POOL_MAX'),

        idleTimeoutMillis: configService.getOrThrow<number>(
          'DATABASE_POOL_IDLE_TIMEOUT_MS',
        ),

        connectionTimeoutMillis: configService.getOrThrow<number>(
          'DATABASE_CONNECTION_TIMEOUT_MS',
        ),

        statement_timeout: configService.getOrThrow<number>(
          'DATABASE_QUERY_TIMEOUT_MS',
        ),

        query_timeout: configService.getOrThrow<number>(
          'DATABASE_QUERY_TIMEOUT_MS',
        ),
      },
      {
        schema: database.schema,
      },
    );

    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();

      this.logger.log('Prisma client initialized');
    } catch {
      this.logger.warn(
        'Initial database connection failed; readiness checks will report availability',
      );
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.$disconnect();

    this.logger.log('Prisma client disconnected');
  }

  async checkConnection(): Promise<void> {
    await this.$queryRaw`SELECT 1`;
  }
}
