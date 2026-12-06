import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

@Injectable()
export class HashConcurrencyService {
  private activeOperations = 0;

  private readonly maximumConcurrency: number;

  constructor(
    @Inject(ConfigService)
    config: ConfigService,
  ) {
    const value = Number(config.get('PASSWORD_HASH_MAX_CONCURRENCY') ?? 4);

    if (!Number.isInteger(value) || value < 1 || value > 32) {
      throw new Error('PASSWORD_HASH_MAX_CONCURRENCY is invalid');
    }

    this.maximumConcurrency = value;
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.activeOperations >= this.maximumConcurrency) {
      throw new ServiceUnavailableException(
        'Authentication capacity is temporarily exhausted',
      );
    }

    this.activeOperations += 1;

    try {
      return await operation();
    } finally {
      this.activeOperations -= 1;
    }
  }

  getActiveOperations(): number {
    return this.activeOperations;
  }

  getMaximumConcurrency(): number {
    return this.maximumConcurrency;
  }
}
