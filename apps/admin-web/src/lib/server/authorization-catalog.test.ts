import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  serviceRequest: vi.fn(),
  readServiceJson: vi.fn(),
  requireAdminSession: vi.fn(),
  notFound: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({
  notFound: mocks.notFound,
}));

vi.mock('./session', () => ({
  requireAdminSession: mocks.requireAdminSession,
}));

vi.mock('./service-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./service-client')>();

  return {
    ...actual,
    serviceRequest: mocks.serviceRequest,
    readServiceJson: mocks.readServiceJson,
  };
});

import { getRole, listPermissions, listRoles } from './authorization-catalog-client';

import { catalogRequest, requireCatalogAccess } from './authorization-catalog-access';

import { ServiceError } from './service-client';

const id = '11111111-1111-4111-8111-111111111111';

const role = {
  id,
  code: 'ADMIN',
  name: 'Administrator',
  description: null,
  permissions: [],
};

describe('Authorization catalog server integration', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.notFound.mockImplementation(() => {
      throw new Error('TEST_NOT_FOUND');
    });
  });

  it('requests roles using the server-side token', async () => {
    mocks.readServiceJson.mockResolvedValue({
      items: [role],
    });

    await expect(listRoles('server-token')).resolves.toEqual({
      items: [role],
    });

    expect(mocks.serviceRequest).toHaveBeenCalledWith('identity', '/api/v1/admin/roles', {
      token: 'server-token',
    });
  });

  it('requests registered permissions', async () => {
    mocks.readServiceJson.mockResolvedValue({
      items: [],
    });

    await listPermissions('server-token');

    expect(mocks.serviceRequest).toHaveBeenCalledWith('identity', '/api/v1/admin/permissions', {
      token: 'server-token',
    });
  });

  it('rejects malformed service responses', async () => {
    mocks.readServiceJson.mockResolvedValue({
      items: 'invalid',
    });

    await expect(listRoles('server-token')).rejects.toMatchObject({
      status: 503,
    });
  });

  it('rejects invalid role paths before HTTP requests', async () => {
    await expect(getRole('server-token', '../ADMIN')).rejects.toMatchObject({
      status: 404,
    });

    expect(mocks.serviceRequest).not.toHaveBeenCalled();
  });

  it('rejects mismatched role responses', async () => {
    mocks.readServiceJson.mockResolvedValue(role);

    await expect(getRole('server-token', 'SUPER_ADMIN')).rejects.toMatchObject({
      status: 503,
    });
  });

  it('denies access without the required permission', async () => {
    mocks.requireAdminSession.mockResolvedValue({
      principal: {
        permissions: ['curriculum.read'],
      },
    });

    await expect(requireCatalogAccess('identity.role.read')).resolves.toBeNull();
  });

  it('returns an authorized session', async () => {
    const session = {
      token: 'server-token',
      principal: {
        permissions: ['identity.role.read'],
      },
    };

    mocks.requireAdminSession.mockResolvedValue(session);

    await expect(requireCatalogAccess('identity.role.read')).resolves.toEqual(session);
  });

  it('handles backend permission denial', async () => {
    await expect(
      catalogRequest(async () => {
        throw new ServiceError(403);
      }),
    ).resolves.toBeNull();
  });

  it('handles missing role records', async () => {
    await expect(
      catalogRequest(async () => {
        throw new ServiceError(404);
      }),
    ).rejects.toThrow('TEST_NOT_FOUND');
  });

  it('does not hide service availability failures', async () => {
    await expect(
      catalogRequest(async () => {
        throw new ServiceError(503);
      }),
    ).rejects.toMatchObject({
      status: 503,
    });
  });
});
