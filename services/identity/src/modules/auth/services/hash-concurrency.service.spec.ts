import { describe, expect, it } from 'vitest';

import { ConfigService } from '@nestjs/config';

import { ServiceUnavailableException } from '@nestjs/common';

import { HashConcurrencyService } from './hash-concurrency.service.js';

function createService(maximumConcurrency = 2) {
  return new HashConcurrencyService(
    new ConfigService({
      PASSWORD_HASH_MAX_CONCURRENCY: maximumConcurrency,
    }),
  );
}

describe('HashConcurrencyService', () => {
  it('executes an operation', async () => {
    const service = createService();

    await expect(service.execute(async () => 'completed')).resolves.toBe(
      'completed',
    );
  });

  it('releases capacity after success', async () => {
    const service = createService();

    await service.execute(async () => 'completed');

    expect(service.getActiveOperations()).toBe(0);
  });

  it('releases capacity after failure', async () => {
    const service = createService();

    await expect(
      service.execute(async () => {
        throw new Error('Hash failed');
      }),
    ).rejects.toThrow('Hash failed');

    expect(service.getActiveOperations()).toBe(0);
  });

  it('rejects work when capacity is exhausted', async () => {
    const service = createService(1);

    let release!: () => void;

    const pending = service.execute(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );

    try {
      expect(service.getActiveOperations()).toBe(1);

      await expect(
        service.execute(async () => 'second-operation'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    } finally {
      release();

      await pending;
    }

    expect(service.getActiveOperations()).toBe(0);
  });

  it('accepts work after capacity becomes available', async () => {
    const service = createService(1);

    await service.execute(async () => 'first');

    await expect(service.execute(async () => 'second')).resolves.toBe('second');
  });

  it('rejects invalid configuration', () => {
    expect(() => createService(0)).toThrow(
      'PASSWORD_HASH_MAX_CONCURRENCY is invalid',
    );
  });
});
