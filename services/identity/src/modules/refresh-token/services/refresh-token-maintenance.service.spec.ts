import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../database/prisma.service.js';

import { RefreshTokenMaintenanceService } from './refresh-token-maintenance.service.js';

describe('RefreshTokenMaintenanceService', () => {
  let service: RefreshTokenMaintenanceService;

  const transaction = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();

    service = new RefreshTokenMaintenanceService({
      $transaction: transaction,
    } as unknown as PrismaService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([0, -1, 1.5, 1001, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid batch size %s',
    async (batchSize) => {
      await expect(service.processBatch(batchSize)).rejects.toThrow(RangeError);

      expect(transaction).not.toHaveBeenCalled();
    },
  );

  it('stops when no more records are available', async () => {
    const processBatch = vi.spyOn(service, 'processBatch').mockResolvedValue({
      synchronizedFamilies: 0,

      revokedTokens: 0,

      deletedFamilies: 0,
    });

    const result = await service.run();

    expect(result.stopReason).toBe('NO_MORE_AVAILABLE');

    expect(result.processedBatches).toBe(1);

    expect(processBatch).toHaveBeenCalledTimes(1);
  });

  it('aggregates results across batches', async () => {
    vi.spyOn(service, 'processBatch')
      .mockResolvedValueOnce({
        synchronizedFamilies: 2,

        revokedTokens: 2,

        deletedFamilies: 1,
      })
      .mockResolvedValueOnce({
        synchronizedFamilies: 1,

        revokedTokens: 1,

        deletedFamilies: 0,
      });

    const result = await service.run({
      batchSize: 2,
    });

    expect(result).toMatchObject({
      synchronizedFamilies: 3,

      revokedTokens: 3,

      deletedFamilies: 1,

      processedBatches: 2,

      stopReason: 'NO_MORE_AVAILABLE',
    });
  });

  it('respects the maximum batch count', async () => {
    vi.spyOn(
      service,

      'processBatch',
    ).mockResolvedValue({
      synchronizedFamilies: 10,

      revokedTokens: 10,

      deletedFamilies: 0,
    });

    const result = await service.run({
      batchSize: 10,

      maximumBatches: 3,
    });

    expect(result).toMatchObject({
      processedBatches: 3,

      synchronizedFamilies: 30,

      stopReason: 'BATCH_LIMIT',
    });
  });

  it('does not process batches after cancellation', async () => {
    const controller = new AbortController();

    controller.abort();

    const processBatch = vi.spyOn(
      service,

      'processBatch',
    );

    const result = await service.run({
      signal: controller.signal,
    });

    expect(result.stopReason).toBe('ABORTED');

    expect(result.processedBatches).toBe(0);

    expect(processBatch).not.toHaveBeenCalled();
  });

  it('stops between batches after cancellation', async () => {
    const controller = new AbortController();

    vi.spyOn(
      service,

      'processBatch',
    ).mockImplementation(async () => {
      controller.abort();

      return {
        synchronizedFamilies: 10,

        revokedTokens: 10,

        deletedFamilies: 0,
      };
    });

    const result = await service.run({
      batchSize: 10,

      signal: controller.signal,
    });

    expect(result.stopReason).toBe('ABORTED');

    expect(result.processedBatches).toBe(1);
  });

  it('rejects invalid maximum batches', async () => {
    await expect(
      service.run({
        maximumBatches: 0,
      }),
    ).rejects.toThrow(RangeError);
  });

  it('rejects invalid maximum runtime', async () => {
    await expect(
      service.run({
        maximumRuntimeMs: -1,
      }),
    ).rejects.toThrow(RangeError);
  });

  it('propagates database failures', async () => {
    vi.spyOn(
      service,

      'processBatch',
    ).mockRejectedValue(new Error('Database unavailable'));

    await expect(service.run()).rejects.toThrow('Database unavailable');
  });

  it('configures bounded transaction timeouts', async () => {
    transaction.mockResolvedValue({
      synchronizedFamilies: 0,

      revokedTokens: 0,

      deletedFamilies: 0,
    });

    await service.processBatch();

    expect(transaction).toHaveBeenCalledWith(
      expect.any(Function),

      {
        maxWait: 5_000,

        timeout: 10_000,
      },
    );
  });
});
