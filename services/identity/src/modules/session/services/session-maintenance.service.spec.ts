import { performance } from 'node:perf_hooks';

import { Test } from '@nestjs/testing';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionExpirationService } from './session-expiration.service.js';

import { SessionMaintenanceService } from './session-maintenance.service.js';

describe('SessionMaintenanceService', () => {
  let service: SessionMaintenanceService;

  const expireBatch = vi.fn<
    (batchSize: number) => Promise<{
      expiredSessions: number;
    }>
  >();

  beforeEach(async () => {
    expireBatch.mockReset();

    const module = await Test.createTestingModule({
      providers: [
        SessionMaintenanceService,
        {
          provide: SessionExpirationService,
          useValue: { expireBatch },
        },
      ],
    }).compile();

    service = module.get(SessionMaintenanceService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stops when no expired sessions are available', async () => {
    expireBatch.mockResolvedValue({
      expiredSessions: 0,
    });

    const result = await service.run();

    expect(result).toMatchObject({
      processedBatches: 1,
      expiredSessions: 0,
      stopReason: 'NO_MORE_AVAILABLE',
    });

    expect(expireBatch).toHaveBeenCalledTimes(1);
  });

  it('processes multiple batches', async () => {
    expireBatch
      .mockResolvedValueOnce({
        expiredSessions: 100,
      })
      .mockResolvedValueOnce({
        expiredSessions: 100,
      })
      .mockResolvedValueOnce({
        expiredSessions: 25,
      });

    const result = await service.run();

    expect(result).toMatchObject({
      processedBatches: 3,
      expiredSessions: 225,
      stopReason: 'NO_MORE_AVAILABLE',
    });
  });

  it('respects the batch size', async () => {
    expireBatch.mockResolvedValue({
      expiredSessions: 0,
    });

    await service.run({ batchSize: 50 });

    expect(expireBatch).toHaveBeenCalledWith(50);
  });

  it('stops at the maximum batch limit', async () => {
    expireBatch.mockResolvedValue({
      expiredSessions: 100,
    });

    const result = await service.run({
      maximumBatches: 3,
    });

    expect(result).toMatchObject({
      processedBatches: 3,
      expiredSessions: 300,
      stopReason: 'BATCH_LIMIT',
    });

    expect(expireBatch).toHaveBeenCalledTimes(3);
  });

  it('stops when the runtime budget is exhausted', async () => {
    let currentTime = 0;

    vi.spyOn(performance, 'now').mockImplementation(() => currentTime);

    expireBatch.mockImplementation(async () => {
      currentTime += 100;

      return { expiredSessions: 100 };
    });

    const result = await service.run({
      maximumRuntimeMs: 250,
    });

    expect(result).toMatchObject({
      processedBatches: 3,
      expiredSessions: 300,
      durationMs: 300,
      stopReason: 'TIME_LIMIT',
    });
  });

  it('does not start when already aborted', async () => {
    const controller = new AbortController();

    controller.abort();

    const result = await service.run({
      signal: controller.signal,
    });

    expect(result).toMatchObject({
      processedBatches: 0,
      expiredSessions: 0,
      stopReason: 'ABORTED',
    });

    expect(expireBatch).not.toHaveBeenCalled();
  });

  it('stops after the current batch when aborted', async () => {
    const controller = new AbortController();

    expireBatch.mockImplementation(async () => {
      controller.abort();

      return { expiredSessions: 100 };
    });

    const result = await service.run({
      signal: controller.signal,
    });

    expect(result).toMatchObject({
      processedBatches: 1,
      expiredSessions: 100,
      stopReason: 'ABORTED',
    });

    expect(expireBatch).toHaveBeenCalledTimes(1);
  });

  it('propagates database failures', async () => {
    expireBatch.mockRejectedValue(new Error('Database unavailable'));

    await expect(service.run()).rejects.toThrow('Database unavailable');

    expect(expireBatch).toHaveBeenCalledTimes(1);
  });

  it('does not start further batches after a failure', async () => {
    expireBatch
      .mockResolvedValueOnce({
        expiredSessions: 100,
      })
      .mockRejectedValueOnce(new Error('Database unavailable'));

    await expect(service.run()).rejects.toThrow('Database unavailable');

    expect(expireBatch).toHaveBeenCalledTimes(2);
  });

  it.each([
    { batchSize: 0 },
    { batchSize: 1001 },
    { batchSize: 1.5 },
    { maximumBatches: 0 },
    { maximumBatches: 101 },
    { maximumRuntimeMs: 0 },
    { maximumRuntimeMs: 120001 },
    { maximumRuntimeMs: Number.NaN },
  ])('rejects invalid options %j', async (options) => {
    await expect(service.run(options)).rejects.toThrow(
      'Invalid session maintenance configuration',
    );

    expect(expireBatch).not.toHaveBeenCalled();
  });
});
