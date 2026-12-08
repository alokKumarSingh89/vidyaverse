import { Inject, Injectable, type OnModuleInit, type OnModuleDestroy } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(
    @Inject(ConfigService)
    config: ConfigService,
  ) {
    const adapter = new PrismaPg({
      connectionString: config.getOrThrow<string>('DATABASE_URL'),

      max: config.getOrThrow<number>('DATABASE_POOL_MAX'),

      connectionTimeoutMillis: config.getOrThrow<number>('DATABASE_CONNECTION_TIMEOUT_MS'),

      idleTimeoutMillis: config.getOrThrow<number>('DATABASE_IDLE_TIMEOUT_MS'),

      statement_timeout: config.getOrThrow<number>('DATABASE_QUERY_TIMEOUT_MS'),

      application_name: 'vidyaverse-curriculum',
    });

    super({
      adapter,
      errorFormat: 'minimal',
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  async ping(): Promise<void> {
    await this.$queryRaw`SELECT 1`;
  }
}
