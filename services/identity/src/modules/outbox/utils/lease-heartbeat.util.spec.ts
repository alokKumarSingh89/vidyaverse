import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LeaseHeartbeat } from './lease-heartbeat.util.js';

describe('LeaseHeartbeat', () => {
  let heartbeat: LeaseHeartbeat | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(async () => {
    await heartbeat?.stop();

    heartbeat = undefined;

    vi.useRealTimers();
  });

  it('rejects an invalid heartbeat interval', () => {
    expect(
      () =>
        new LeaseHeartbeat({
          intervalMs: 0,
          renew: async () => true,
        }),
    ).toThrow(RangeError);
  });

  it('does not renew before the interval', async () => {
    const renew = vi.fn(async () => true);

    heartbeat = new LeaseHeartbeat({
      intervalMs: 1000,
      renew,
    });

    heartbeat.start();

    await vi.advanceTimersByTimeAsync(999);

    expect(renew).not.toHaveBeenCalled();
  });

  it('renews the lease after the interval', async () => {
    const renew = vi.fn(async () => true);

    heartbeat = new LeaseHeartbeat({
      intervalMs: 1000,
      renew,
    });

    heartbeat.start();

    await vi.advanceTimersByTimeAsync(1000);

    expect(renew).toHaveBeenCalledTimes(1);

    expect(heartbeat.hasLostOwnership()).toBe(false);
  });

  it('continues renewing an owned lease', async () => {
    const renew = vi.fn(async () => true);

    heartbeat = new LeaseHeartbeat({
      intervalMs: 1000,
      renew,
    });

    heartbeat.start();

    await vi.advanceTimersByTimeAsync(3000);

    expect(renew).toHaveBeenCalledTimes(3);
  });

  it('does not start duplicate timers', async () => {
    const renew = vi.fn(async () => true);

    heartbeat = new LeaseHeartbeat({
      intervalMs: 1000,
      renew,
    });

    heartbeat.start();
    heartbeat.start();

    await vi.advanceTimersByTimeAsync(1000);

    expect(renew).toHaveBeenCalledTimes(1);
  });

  it('stops renewing when ownership is lost', async () => {
    const renew = vi.fn(async () => false);

    heartbeat = new LeaseHeartbeat({
      intervalMs: 1000,
      renew,
    });

    heartbeat.start();

    await vi.advanceTimersByTimeAsync(5000);

    expect(renew).toHaveBeenCalledTimes(1);

    expect(heartbeat.hasLostOwnership()).toBe(true);
  });

  it('treats renewal failure as unconfirmed ownership', async () => {
    const renew = vi.fn(async () => {
      throw new Error('Database unavailable');
    });

    heartbeat = new LeaseHeartbeat({
      intervalMs: 1000,
      renew,
    });

    heartbeat.start();

    await vi.advanceTimersByTimeAsync(5000);

    expect(renew).toHaveBeenCalledTimes(1);

    expect(heartbeat.hasLostOwnership()).toBe(true);
  });

  it('cancels future renewals when stopped', async () => {
    const renew = vi.fn(async () => true);

    heartbeat = new LeaseHeartbeat({
      intervalMs: 1000,
      renew,
    });

    heartbeat.start();

    await heartbeat.stop();

    await vi.advanceTimersByTimeAsync(5000);

    expect(renew).not.toHaveBeenCalled();
  });

  it('prevents overlapping renewal operations', async () => {
    let completeRenewal!: (value: boolean) => void;

    const pendingRenewal = new Promise<boolean>((resolve) => {
      completeRenewal = resolve;
    });

    const renew = vi.fn(() => pendingRenewal);

    heartbeat = new LeaseHeartbeat({
      intervalMs: 1000,
      renew,
    });

    heartbeat.start();

    try {
      await vi.advanceTimersByTimeAsync(5000);

      expect(renew).toHaveBeenCalledTimes(1);
    } finally {
      completeRenewal(true);

      await heartbeat.stop();
    }
  });

  it('waits for an active renewal before stopping', async () => {
    let completeRenewal!: (value: boolean) => void;

    const pendingRenewal = new Promise<boolean>((resolve) => {
      completeRenewal = resolve;
    });

    const renew = vi.fn(() => pendingRenewal);

    heartbeat = new LeaseHeartbeat({
      intervalMs: 1000,
      renew,
    });

    heartbeat.start();

    await vi.advanceTimersByTimeAsync(1000);

    let stopped = false;

    const stopping = heartbeat.stop().then(() => {
      stopped = true;
    });

    try {
      await Promise.resolve();

      expect(stopped).toBe(false);
    } finally {
      completeRenewal(true);

      await stopping;
    }

    expect(stopped).toBe(true);

    await vi.advanceTimersByTimeAsync(5000);

    expect(renew).toHaveBeenCalledTimes(1);
  });
});
