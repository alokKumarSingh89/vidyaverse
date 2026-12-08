import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAccessToken: vi.fn(),
  getAuthenticationContext: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('./session', () => ({
  getAccessToken: mocks.getAccessToken,
}));

vi.mock('./identity-client', () => ({
  getAuthenticationContext: mocks.getAuthenticationContext,
}));

import { authorizeStepUp } from './step-up-request';

import type { RoleOperation } from '@/lib/auth/step-up.validation';

const actorId = '11111111-1111-4111-8111-111111111111';

const targetId = '22222222-2222-4222-8222-222222222222';

const operation: RoleOperation = {
  targetUserId: targetId,
  roleCode: 'CONTENT_MANAGER',
  operation: 'ASSIGN_ROLE',
};

function permissions(values: string[]) {
  mocks.getAuthenticationContext.mockResolvedValue({
    userId: actorId,
    permissions: values,
  });
}

describe('Step-up BFF authorization', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.getAccessToken.mockResolvedValue('test-access-token');

    permissions(['curriculum.read', 'identity.role.assign', 'identity.role.revoke']);
  });

  it('rejects missing authentication', async () => {
    mocks.getAccessToken.mockResolvedValue(null);

    await expect(authorizeStepUp(operation)).rejects.toMatchObject({ status: 401 });

    expect(mocks.getAuthenticationContext).not.toHaveBeenCalled();
  });

  it('rejects missing administration access', async () => {
    permissions(['identity.role.assign']);

    await expect(authorizeStepUp(operation)).rejects.toMatchObject({ status: 403 });
  });

  it('rejects missing assignment permission', async () => {
    permissions(['curriculum.read', 'identity.role.revoke']);

    await expect(authorizeStepUp(operation)).rejects.toMatchObject({ status: 403 });
  });

  it('rejects missing revocation permission', async () => {
    permissions(['curriculum.read', 'identity.role.assign']);

    await expect(
      authorizeStepUp({
        ...operation,
        operation: 'REVOKE_ROLE',
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('rejects self-role modification', async () => {
    await expect(
      authorizeStepUp({
        ...operation,
        targetUserId: actorId,
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('allows authorized assignment', async () => {
    await expect(authorizeStepUp(operation)).resolves.toBe('test-access-token');
  });

  it('allows authorized revocation', async () => {
    await expect(
      authorizeStepUp({
        ...operation,
        operation: 'REVOKE_ROLE',
      }),
    ).resolves.toBe('test-access-token');
  });

  it('fails closed when Identity is unavailable', async () => {
    mocks.getAuthenticationContext.mockRejectedValue(new Error('Identity unavailable'));

    await expect(authorizeStepUp(operation)).rejects.toThrow('Identity unavailable');
  });
});
