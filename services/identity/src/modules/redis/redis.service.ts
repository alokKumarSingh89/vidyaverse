import { Inject, Injectable, Logger } from '@nestjs/common';

import type { OnModuleInit, OnApplicationShutdown } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { Redis } from 'ioredis';

import { readRedisConfiguration } from '../../config/redis.configuration.js';

import type { RedisConfiguration } from '../../config/redis.configuration.js';

@Injectable()
export class RedisService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(RedisService.name);

  private readonly client: Redis;

  readonly configuration: RedisConfiguration;

  constructor(
    @Inject(ConfigService)
    config: ConfigService,
  ) {
    this.configuration = readRedisConfiguration({
      NODE_ENV: config.get('NODE_ENV'),

      REDIS_URL: config.get('REDIS_URL'),

      REDIS_CONNECT_TIMEOUT_MS: config.get('REDIS_CONNECT_TIMEOUT_MS'),

      REDIS_COMMAND_TIMEOUT_MS: config.get('REDIS_COMMAND_TIMEOUT_MS'),

      RATE_LIMIT_NAMESPACE: config.get('RATE_LIMIT_NAMESPACE'),

      PASSWORD_HASH_MAX_CONCURRENCY: config.get(
        'PASSWORD_HASH_MAX_CONCURRENCY',
      ),
    });

    this.client = new Redis(this.configuration.url, {
      lazyConnect: true,

      enableOfflineQueue: false,

      enableReadyCheck: true,

      maxRetriesPerRequest: 0,

      autoResendUnfulfilledCommands: false,

      connectTimeout: this.configuration.connectTimeoutMs,

      commandTimeout: this.configuration.commandTimeoutMs,

      retryStrategy: (attempt) => {
        const delay = Math.min(attempt * 200, 5000);

        return delay + Math.floor(Math.random() * 200);
      },
    });

    this.client.on('ready', () => {
      this.logger.log('Redis connection ready');
    });

    this.client.on('error', () => {
      // Never log the connection URL or credentials.
      this.logger.warn('Redis connection error');
    });

    this.client.on('reconnecting', () => {
      this.logger.warn('Redis reconnecting');
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.client.connect();
    } catch {
      this.logger.warn('Redis unavailable during startup');
    }
  }

  async onApplicationShutdown(): Promise<void> {
    this.client.disconnect();

    this.logger.log('Redis connection closed');
  }

  async ping(): Promise<boolean> {
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async evaluate(
    script: string,
    keys: string[],
    args: string[],
  ): Promise<unknown> {
    return this.client.eval(script, keys.length, ...keys, ...args);
  }
}
