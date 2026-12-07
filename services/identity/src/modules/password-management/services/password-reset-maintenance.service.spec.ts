import { beforeEach, describe, expect, it, vi } from 'vitest';

import { performance } from 'node:perf_hooks';

import type { PrismaService } from '../../database/prisma.service.js';

import { PasswordResetMaintenanceService } from './password-reset-maintenance.service.js';

describe('PasswordResetMaintenanceService', () => {
  const prisma = {
    $executeRaw: vi.fn(),
  };

  let service: PasswordResetMaintenanceService;

  beforeEach(() => {
    vi.restoreAllMocks();

    vi.resetAllMocks();

    prisma.$executeRaw.mockResolvedValue(0);

    service = new PasswordResetMaintenanceService(
      prisma as unknown as PrismaService,
    );
  });

  it('returns an empty maintenance result', async () => {
    const result = await service.run();

    expect(result).toMatchObject({
      deletedTokens: 0,

      processedBatches: 1,

      stopReason: 'NO_MORE_AVAILABLE',
    });
  });

  it('deletes records in bounded batches', async () => {
    prisma.$executeRaw
      .mockResolvedValueOnce(100)
      .mockResolvedValueOnce(100)
      .mockResolvedValueOnce(25);

    const result = await service.run();

    expect(result).toMatchObject({
      deletedTokens: 225,

      processedBatches: 3,

      stopReason: 'NO_MORE_AVAILABLE',
    });
  });

  it('supports custom batch sizes', async () => {
    prisma.$executeRaw.mockResolvedValueOnce(10).mockResolvedValueOnce(3);

    const result = await service.run({
      batchSize: 10,
    });

    expect(result).toMatchObject({
      deletedTokens: 13,

      processedBatches: 2,

      stopReason: 'NO_MORE_AVAILABLE',
    });
  });

  it('stops at the configured batch limit', async () => {
    prisma.$executeRaw.mockResolvedValue(10);

    const result = await service.run({
      batchSize: 10,

      maximumBatches: 2,
    });

    expect(result).toMatchObject({
      deletedTokens: 20,

      processedBatches: 2,

      stopReason: 'BATCH_LIMIT',
    });

    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
  });

  it('stops when the runtime budget is exhausted', async () => {
    const clock = vi.spyOn(
      performance,

      'now',
    );

    try {
      clock
        .mockReturnValueOnce(0)
        .mockReturnValueOnce(0)
        .mockReturnValueOnce(100)
        .mockReturnValue(100);

      prisma.$executeRaw.mockResolvedValue(10);

      const result = await service.run({
        batchSize: 10,

        maximumRuntimeMs: 50,
      });

      expect(result).toMatchObject({
        deletedTokens: 10,

        processedBatches: 1,

        stopReason: 'TIME_LIMIT',
      });
    } finally {
      clock.mockRestore();
    }
  });

  it('supports cancellation before execution', async () => {
    const controller = new AbortController();

    controller.abort();

    const result = await service.run({
      signal: controller.signal,
    });

    expect(result).toMatchObject({
      deletedTokens: 0,

      processedBatches: 0,

      stopReason: 'ABORTED',
    });

    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('supports cancellation between batches', async () => {
    const controller = new AbortController();

    prisma.$executeRaw.mockImplementationOnce(async () => {
      controller.abort();

      return 10;
    });

    const result = await service.run({
      batchSize: 10,

      signal: controller.signal,
    });

    expect(result).toMatchObject({
      deletedTokens: 10,

      processedBatches: 1,

      stopReason: 'ABORTED',
    });
  });

  it.each([0, -1, 1.5, 1001, NaN, Infinity])(
    'rejects invalid batch size %s',

    async (batchSize) => {
      await expect(
        service.run({
          batchSize,
        }),
      ).rejects.toThrow(RangeError);

      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    },
  );

  it.each([0, -1, 1.5, 101])(
    'rejects invalid maximum batches %s',

    async (maximumBatches) => {
      await expect(
        service.run({
          maximumBatches,
        }),
      ).rejects.toThrow(RangeError);
    },
  );

  it.each([0, -1, 1.5, 120_001])(
    'rejects invalid runtime limit %s',

    async (maximumRuntimeMs) => {
      await expect(
        service.run({
          maximumRuntimeMs,
        }),
      ).rejects.toThrow(RangeError);
    },
  );

  it('propagates database failures', async () => {
    prisma.$executeRaw.mockRejectedValueOnce(new Error('Database unavailable'));

    await expect(service.run()).rejects.toThrow('Database unavailable');
  });

  it('uses skip-locked database cleanup', async () => {
    await service.run();

    const sql = (
      prisma.$executeRaw.mock.calls[0]?.[0] as TemplateStringsArray
    ).join(' ');

    expect(sql).toContain('FOR UPDATE OF token SKIP LOCKED');

    expect(sql).toContain('DELETE FROM password_reset_tokens');

    expect(sql).toContain('token.expires_at <= cutoff.value');
  });

  it('returns a non-negative duration', async () => {
    const result = await service.run();

    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });
});
