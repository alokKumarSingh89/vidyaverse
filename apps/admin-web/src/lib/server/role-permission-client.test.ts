import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

vi.mock('./service-client', () => ({
  serviceRequest: vi.fn(),
  readServiceJson: vi.fn(),
  ServiceError: class extends Error {},
}));

import { serviceRequest, readServiceJson } from './service-client';

import { verifyAndUpdatePermissions } from './role-permission-client';

const challengeId = '11111111-1111-4111-8111-111111111111';

const input = {
  roleCode: 'ADMIN',
  expectedPermissions: ['curriculum.read'],
  permissions: ['curriculum.create', 'curriculum.read'],
  challengeId,
  otp: '012345',
};

const authorization = 'a'.repeat(43);

describe('Role permission client', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    vi.mocked(serviceRequest).mockResolvedValue(new Response(null, { status: 200 }));

    vi.mocked(readServiceJson)
      .mockResolvedValueOnce({
        authorization,
        expiresAt: new Date(Date.now() + 120000).toISOString(),
      })
      .mockResolvedValueOnce({
        roleCode: 'ADMIN',
        changed: true,
        permissions: input.permissions,
        added: ['curriculum.create'],
        removed: [],
        affectedUsers: 2,
        revokedSessions: 3,
      });
  });

  it('interpolates the real challenge identifier', async () => {
    await verifyAndUpdatePermissions('test-token', input);

    expect(serviceRequest).toHaveBeenNthCalledWith(
      1,
      'identity',
      '/api/v1/admin/step-up/challenges/' + challengeId + '/verify',
      {
        method: 'POST',
        token: 'test-token',
        body: {
          otp: '012345',
        },
      },
    );
  });

  it('interpolates the actual role code', async () => {
    await verifyAndUpdatePermissions('test-token', input);

    expect(serviceRequest).toHaveBeenNthCalledWith(
      2,
      'identity',
      '/api/v1/admin/roles/ADMIN/permissions',
      {
        method: 'PUT',
        token: 'test-token',
        stepUpAuthorization: authorization,
        body: {
          expectedPermissions: input.expectedPermissions,
          permissions: input.permissions,
        },
      },
    );
  });

  it('does not return the step-up authorization to the browser', async () => {
    const result = await verifyAndUpdatePermissions('test-token', input);

    expect(result).not.toHaveProperty('authorization');
    expect(result).not.toHaveProperty('token');
    expect(result.revokedSessions).toBe(3);
  });
});
