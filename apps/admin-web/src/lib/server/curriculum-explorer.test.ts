import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdminSession: vi.fn(),
  getVersion: vi.fn(),
  hasPermission: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NOT_FOUND');
  }),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({
  notFound: mocks.notFound,
}));

vi.mock('./session', () => ({
  requireAdminSession: mocks.requireAdminSession,
}));

vi.mock('./curriculum-client', () => ({
  getVersion: mocks.getVersion,
}));

vi.mock('@/lib/auth/permissions', () => ({
  ADMIN_PERMISSION: {
    CURRICULUM_READ: 'curriculum:read',
  },
  hasPermission: mocks.hasPermission,
}));

import {
  explorerSession,
  explorerPage,
  explorerRequest,
  ownedVersion,
} from './curriculum-explorer';

import { ServiceError } from './service-client';

const curriculumId = '11111111-1111-4111-8111-111111111111';

const versionId = '22222222-2222-4222-8222-222222222222';

describe('Curriculum explorer security', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.requireAdminSession.mockResolvedValue({
      token: 'test-token',
      principal: {
        permissions: ['curriculum:read'],
      },
    });

    mocks.hasPermission.mockReturnValue(true);

    mocks.getVersion.mockResolvedValue({
      id: versionId,
      curriculumId,
      curriculum: {
        id: curriculumId,
      },
    });
  });

  it('allows an authorized administrator', async () => {
    await expect(explorerSession(curriculumId)).resolves.toMatchObject({
      token: 'test-token',
    });
  });

  it('denies missing curriculum permission', async () => {
    mocks.hasPermission.mockReturnValue(false);

    await expect(explorerSession(curriculumId)).resolves.toBeNull();
  });

  it('rejects invalid identifiers', async () => {
    await expect(explorerSession('invalid-id')).rejects.toThrow('NOT_FOUND');
  });

  it('accepts a version owned by the curriculum', async () => {
    await expect(ownedVersion('test-token', curriculumId, versionId)).resolves.toMatchObject({
      id: versionId,
      curriculumId,
    });
  });

  it('rejects mismatched curriculum ownership', async () => {
    mocks.getVersion.mockResolvedValue({
      id: versionId,
      curriculumId: 'another-curriculum',
      curriculum: {
        id: 'another-curriculum',
      },
    });

    await expect(ownedVersion('test-token', curriculumId, versionId)).rejects.toThrow('NOT_FOUND');
  });

  it('rejects mismatched version identifiers', async () => {
    mocks.getVersion.mockResolvedValue({
      id: 'another-version',
      curriculumId,
      curriculum: {
        id: curriculumId,
      },
    });

    await expect(ownedVersion('test-token', curriculumId, versionId)).rejects.toThrow('NOT_FOUND');
  });

  it('maps forbidden responses to access denial', async () => {
    await expect(explorerRequest(Promise.reject(new ServiceError(403)))).resolves.toBeNull();
  });

  it('maps missing resources to not found', async () => {
    await expect(explorerRequest(Promise.reject(new ServiceError(404)))).rejects.toThrow(
      'NOT_FOUND',
    );
  });

  it('does not suppress service failures', async () => {
    await expect(explorerRequest(Promise.reject(new ServiceError(503)))).rejects.toBeInstanceOf(
      ServiceError,
    );
  });
});

describe('Curriculum explorer pagination', () => {
  it.each([undefined, '0', '-1', '1.5', 'invalid', '1001', ['1', '2']])(
    'defaults invalid page %s to one',
    (value) => {
      expect(explorerPage(value)).toBe(1);
    },
  );

  it('accepts valid page numbers', () => {
    expect(explorerPage('5')).toBe(5);
    expect(explorerPage('1000')).toBe(1000);
  });
});
