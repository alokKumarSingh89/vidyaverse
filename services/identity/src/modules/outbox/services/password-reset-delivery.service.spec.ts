import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfigService } from '@nestjs/config';

import type { OutboxEvent } from '../../../generated/prisma/client.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { EmailService } from '../../email/email.service.js';

import { generatePasswordResetToken } from '../../password-management/utils/password-reset-token.util.js';

import { OUTBOX_EVENT_TYPE } from '../constants/outbox.constants.js';

import { OutboxEncryptionService } from './outbox-encryption.service.js';

import { PasswordResetDeliveryService } from './password-reset-delivery.service.js';

describe('PasswordResetDeliveryService', () => {
  const userId = 'c0a80101-0000-4000-8000-000000000001';

  const tokenId = 'c0a80101-0000-4000-8000-000000000002';

  const emailAddress = 'student@example.test';

  const generated = generatePasswordResetToken();

  const encryption = new OutboxEncryptionService(
    new ConfigService({
      OUTBOX_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
    }),
  );

  const prisma = {
    passwordResetToken: {
      findUnique: vi.fn(),
    },
  };

  const email = {
    sendPasswordResetEmail: vi.fn(),
  };

  const context = [
    OUTBOX_EVENT_TYPE.PASSWORD_RESET_REQUESTED,

    userId,

    tokenId,
  ].join(':');

  let service: PasswordResetDeliveryService;

  let event: OutboxEvent;

  function createRecord() {
    const passwordChangedAt = new Date(Date.now() - 60_000);

    return {
      id: tokenId,

      userId,

      tokenHash: generated.tokenHash,

      passwordChangedAt,

      consumedAt: null,

      revokedAt: null,

      expiresAt: new Date(Date.now() + 900_000),

      user: {
        email: emailAddress,

        status: 'ACTIVE',

        emailVerifiedAt: new Date(),

        childProfile: null,

        credential: {
          passwordChangedAt,
        },
      },
    };
  }

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.passwordResetToken.findUnique.mockResolvedValue(createRecord());

    email.sendPasswordResetEmail.mockResolvedValue(undefined);

    event = {
      eventType: OUTBOX_EVENT_TYPE.PASSWORD_RESET_REQUESTED,

      aggregateId: userId,

      payload: {
        passwordResetTokenId: tokenId,

        encryptedToken: encryption.encrypt(
          generated.token,

          context,
        ),
      },
    } as unknown as OutboxEvent;

    service = new PasswordResetDeliveryService(
      prisma as unknown as PrismaService,

      email as unknown as EmailService,

      encryption,
    );
  });

  it('decrypts and delivers a valid reset token', async () => {
    await service.deliver(event);

    expect(email.sendPasswordResetEmail).toHaveBeenCalledWith(
      emailAddress,

      generated.token,
    );
  });

  it('ignores deleted tokens', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce(null);

    await service.deliver(event);

    expect(email.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('ignores expired tokens', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce({
      ...createRecord(),

      expiresAt: new Date(Date.now() - 1),
    });

    await service.deliver(event);

    expect(email.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('ignores revoked tokens', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce({
      ...createRecord(),

      revokedAt: new Date(),
    });

    await service.deliver(event);

    expect(email.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('ignores consumed tokens', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce({
      ...createRecord(),

      consumedAt: new Date(),
    });

    await service.deliver(event);

    expect(email.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('ignores suspended accounts', async () => {
    const record = createRecord();

    record.user.status = 'SUSPENDED';

    prisma.passwordResetToken.findUnique.mockResolvedValueOnce(record);

    await service.deliver(event);

    expect(email.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('ignores tokens issued before a password change', async () => {
    const record = createRecord();

    record.user.credential.passwordChangedAt = new Date();

    prisma.passwordResetToken.findUnique.mockResolvedValueOnce(record);

    await service.deliver(event);

    expect(email.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('ignores mismatched aggregate ownership', async () => {
    event.aggregateId = 'c0a80101-0000-4000-8000-000000000003';

    await service.deliver(event);

    expect(email.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('rejects malformed payloads', async () => {
    event.payload = {};

    await expect(service.deliver(event)).rejects.toMatchObject({
      kind: 'PERMANENT',

      code: 'INVALID_EVENT_PAYLOAD',
    });
  });

  it('rejects unsupported event types', async () => {
    event.eventType = 'unsupported';

    await expect(service.deliver(event)).rejects.toMatchObject({
      kind: 'PERMANENT',

      code: 'UNSUPPORTED_EVENT_TYPE',
    });
  });

  it('rejects incorrect encryption context', async () => {
    const encryptedToken = encryption.encrypt(
      generated.token,
      'incorrect-context',
    );

    event.payload = {
      passwordResetTokenId: tokenId,

      encryptedToken: {
        version: encryptedToken.version,
        iv: encryptedToken.iv,
        ciphertext: encryptedToken.ciphertext,
        authTag: encryptedToken.authTag,
      },
    };

    await expect(service.deliver(event)).rejects.toMatchObject({
      kind: 'INFRASTRUCTURE',
      code: 'TOKEN_DECRYPTION_FAILED',
    });
  });
  it('rejects decrypted tokens with incorrect hashes', async () => {
    const record = createRecord();

    record.tokenHash = 'a'.repeat(64);

    prisma.passwordResetToken.findUnique.mockResolvedValueOnce(record);

    await expect(service.deliver(event)).rejects.toMatchObject({
      kind: 'PERMANENT',

      code: 'INVALID_EVENT_PAYLOAD',
    });

    expect(email.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('classifies database failures', async () => {
    prisma.passwordResetToken.findUnique.mockRejectedValueOnce(
      new Error('Database unavailable'),
    );

    await expect(service.deliver(event)).rejects.toMatchObject({
      kind: 'INFRASTRUCTURE',

      code: 'DATABASE_UNAVAILABLE',
    });
  });

  it('classifies temporary SMTP failures', async () => {
    email.sendPasswordResetEmail.mockRejectedValueOnce({
      responseCode: 451,
    });

    await expect(service.deliver(event)).rejects.toMatchObject({
      kind: 'TRANSIENT',

      code: 'SMTP_TEMPORARY_FAILURE',
    });
  });

  it('classifies permanent SMTP failures', async () => {
    email.sendPasswordResetEmail.mockRejectedValueOnce({
      responseCode: 550,
    });

    await expect(service.deliver(event)).rejects.toMatchObject({
      kind: 'PERMANENT',

      code: 'SMTP_PERMANENT_FAILURE',
    });
  });
});
