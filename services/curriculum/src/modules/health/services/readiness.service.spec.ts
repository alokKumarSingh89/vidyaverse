import { ServiceUnavailableException } from '@nestjs/common';

import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../database/prisma.service.js';

import { ReadinessService } from './readiness.service.js';

describe('ReadinessService', () => {
  function setup() {
    const ping = vi.fn<() => Promise<void>>();

    const service = new ReadinessService({
      ping,
    } as unknown as PrismaService);

    return { service, ping };
  }

  it('returns readiness when PostgreSQL is available', async () => {
    const { service, ping } = setup();

    ping.mockResolvedValue(undefined);

    expect(await service.readiness()).toMatchObject({
      status: 'ok',
      service: 'curriculum',
      checks: {
        database: 'up',
      },
    });

    expect(ping).toHaveBeenCalledOnce();
  });

  it('returns 503 when PostgreSQL is unavailable', async () => {
    const { service, ping } = setup();

    ping.mockRejectedValue(new Error('Connection refused'));

    await expect(service.readiness()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('does not expose database error details', async () => {
    const { service, ping } = setup();

    ping.mockRejectedValue(new Error('Sensitive connection details'));

    try {
      await service.readiness();

      throw new Error('Expected readiness failure');
    } catch (error) {
      expect(error).toBeInstanceOf(ServiceUnavailableException);

      const response = (error as ServiceUnavailableException).getResponse();

      expect(response).toEqual({
        status: 'unavailable',
        service: 'curriculum',
        checks: {
          database: 'down',
        },
      });

      expect(JSON.stringify(response)).not.toContain('Sensitive connection details');
    }
  });

  it('recovers when database connectivity returns', async () => {
    const { service, ping } = setup();

    ping.mockRejectedValueOnce(new Error('Unavailable'));

    ping.mockResolvedValueOnce(undefined);

    await expect(service.readiness()).rejects.toThrow();

    expect(await service.readiness()).toMatchObject({
      status: 'ok',
    });
  });
});
