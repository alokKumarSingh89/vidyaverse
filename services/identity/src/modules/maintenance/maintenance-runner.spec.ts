import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { SessionMaintenanceResult } from '../session/services/session-maintenance.service.js';

import { MAINTENANCE_EXIT_CODE, runMaintenance } from './maintenance-runner.js';

describe('runMaintenance', () => {
  const result: SessionMaintenanceResult = {
    processedBatches: 3,

    expiredSessions: 250,

    durationMs: 120.5,

    stopReason: 'NO_MORE_AVAILABLE',
  };

  const run = vi.fn();

  const close = vi.fn();

  const createContext = vi.fn();

  const logger = {
    log: vi.fn(),

    error: vi.fn(),
  };

  let controller: AbortController;

  beforeEach(() => {
    vi.resetAllMocks();

    controller = new AbortController();

    run.mockResolvedValue(result);

    close.mockResolvedValue(undefined);

    createContext.mockResolvedValue({
      run,
      close,
    });
  });

  function execute() {
    return runMaintenance({
      createContext,

      logger,

      signal: controller.signal,
    });
  }

  it('returns success after maintenance completes', async () => {
    expect(await execute()).toBe(MAINTENANCE_EXIT_CODE.SUCCESS);

    expect(close).toHaveBeenCalledTimes(1);
  });

  it('passes the cancellation signal to maintenance', async () => {
    await execute();

    expect(run).toHaveBeenCalledWith({
      signal: controller.signal,
    });
  });

  it('passes maintenance configuration', async () => {
    await runMaintenance({
      createContext,

      logger,

      signal: controller.signal,

      maintenanceOptions: {
        batchSize: 50,

        maximumBatches: 5,

        maximumRuntimeMs: 10_000,
      },
    });

    expect(run).toHaveBeenCalledWith({
      batchSize: 50,

      maximumBatches: 5,

      maximumRuntimeMs: 10_000,

      signal: controller.signal,
    });
  });

  it('logs structured execution results', async () => {
    await execute();

    expect(logger.log).toHaveBeenCalledWith(
      JSON.stringify({
        event: 'SESSION_MAINTENANCE_COMPLETED',

        processedBatches: 3,

        expiredSessions: 250,

        durationMs: 121,

        stopReason: 'NO_MORE_AVAILABLE',
      }),
    );
  });

  it('does not bootstrap when already aborted', async () => {
    controller.abort();

    expect(await execute()).toBe(MAINTENANCE_EXIT_CODE.INTERRUPTED);

    expect(createContext).not.toHaveBeenCalled();

    expect(run).not.toHaveBeenCalled();

    expect(close).not.toHaveBeenCalled();
  });

  it('returns interrupted after cancellation', async () => {
    run.mockResolvedValue({
      ...result,

      stopReason: 'ABORTED',
    });

    expect(await execute()).toBe(MAINTENANCE_EXIT_CODE.INTERRUPTED);

    expect(close).toHaveBeenCalledTimes(1);
  });

  it('handles cancellation during execution', async () => {
    run.mockImplementation(async () => {
      controller.abort();

      return result;
    });

    expect(await execute()).toBe(MAINTENANCE_EXIT_CODE.INTERRUPTED);

    expect(close).toHaveBeenCalledTimes(1);
  });

  it('handles application bootstrap failures', async () => {
    createContext.mockRejectedValue(new Error('Bootstrap failure'));

    expect(await execute()).toBe(MAINTENANCE_EXIT_CODE.FAILURE);

    expect(run).not.toHaveBeenCalled();

    expect(close).not.toHaveBeenCalled();
  });

  it('closes the context after execution failure', async () => {
    run.mockRejectedValue(new Error('Database unavailable'));

    expect(await execute()).toBe(MAINTENANCE_EXIT_CODE.FAILURE);

    expect(close).toHaveBeenCalledTimes(1);
  });

  it('handles shutdown failures', async () => {
    close.mockRejectedValue(new Error('Shutdown failed'));

    expect(await execute()).toBe(MAINTENANCE_EXIT_CODE.FAILURE);

    expect(logger.error).toHaveBeenCalledWith(
      'SESSION_MAINTENANCE_SHUTDOWN_FAILED',
    );
  });

  it('does not log sensitive database errors', async () => {
    run.mockRejectedValue(
      new Error('postgresql://secret-user:secret-password@localhost'),
    );

    await execute();

    expect(logger.error).toHaveBeenCalledWith('SESSION_MAINTENANCE_FAILED');

    expect(JSON.stringify(logger.error.mock.calls)).not.toContain(
      'secret-password',
    );
  });

  it.each(['BATCH_LIMIT', 'TIME_LIMIT'] as const)(
    'treats bounded completion %s as successful',
    async (stopReason) => {
      run.mockResolvedValue({
        ...result,

        stopReason,
      });

      expect(await execute()).toBe(MAINTENANCE_EXIT_CODE.SUCCESS);

      expect(close).toHaveBeenCalledTimes(1);
    },
  );
});
