import { describe, expect, it, vi } from 'vitest';

import { Test } from '@nestjs/testing';

import { PrismaService } from '../database/prisma.service.js';

import { ReadinessService } from './readiness.service.js';

describe('ReadinessService', () => {
  async function createService() {
    const prisma = {
      checkConnection: vi.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        ReadinessService,

        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    return {
      service: module.get(ReadinessService),
      prisma,
      module,
    };
  }

  it('reports readiness when PostgreSQL is available', async () => {
    const { service, prisma, module } = await createService();

    try {
      prisma.checkConnection.mockResolvedValue(undefined);

      const result = await service.getReadiness();

      expect(result).toMatchObject({
        status: 'ok',

        service: 'identity',

        checks: {
          database: {
            status: 'up',
            latencyMs: expect.any(Number),
          },
        },
      });

      expect(prisma.checkConnection).toHaveBeenCalledTimes(1);
    } finally {
      await module.close();
    }
  });

  it('reports unavailable when PostgreSQL fails', async () => {
    const { service, prisma, module } = await createService();

    try {
      prisma.checkConnection.mockRejectedValue(new Error('Connection refused'));

      const result = await service.getReadiness();

      expect(result.status).toBe('unavailable');

      expect(result.checks.database.status).toBe('down');
    } finally {
      await module.close();
    }
  });

  it('does not expose internal database errors', async () => {
    const { service, prisma, module } = await createService();

    try {
      prisma.checkConnection.mockRejectedValue(
        new Error('Sensitive internal database error'),
      );

      const result = await service.getReadiness();

      expect(JSON.stringify(result)).not.toContain(
        'Sensitive internal database error',
      );
    } finally {
      await module.close();
    }
  });
});
