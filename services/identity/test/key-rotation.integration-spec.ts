import { generateKeyPairSync, randomUUID } from 'node:crypto';

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';

import { tmpdir } from 'node:os';

import { join } from 'node:path';

import { Test } from '@nestjs/testing';

import { decodeProtectedHeader } from 'jose';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { InvalidAccessTokenError } from '../src/modules/token/errors/invalid-access-token.error.js';

import { KeyRingSigningKeyProvider } from '../src/modules/token/providers/key-ring-signing-key.provider.js';

import { SIGNING_KEY_PROVIDER } from '../src/modules/token/providers/signing-key.provider.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { JwksService } from '../src/modules/token/services/jwks.service.js';

import { ACCESS_TOKEN_OPTIONS } from '../src/modules/token/types/access-token.types.js';

import { calculateKeyId } from '../src/modules/token/utils/signing-key.util.js';

interface KeyFixture {
  readonly keyId: string;

  readonly privateKeyPath: string;

  readonly publicKeyPath: string;
}

describe('Signing key rotation integration', () => {
  let directory: string;

  let first: KeyFixture;

  let second: KeyFixture;

  const userId = randomUUID();

  const sessionId = randomUUID();

  const options = {
    issuer: 'urn:vidyaverse:identity:test',

    audience: 'vidyaverse-api',
  };

  function createKey(name: string): KeyFixture {
    const pair = generateKeyPairSync('rsa', {
      modulusLength: 2048,
    });

    const privateKeyPath = join(directory, `${name}.private.pem`);

    const publicKeyPath = join(directory, `${name}.public.pem`);

    writeFileSync(
      privateKeyPath,

      pair.privateKey.export({
        format: 'pem',
        type: 'pkcs8',
      }),

      {
        mode: 0o600,
      },
    );

    writeFileSync(
      publicKeyPath,

      pair.publicKey.export({
        format: 'pem',
        type: 'spki',
      }),
    );

    return {
      keyId: calculateKeyId(pair.publicKey),

      privateKeyPath,

      publicKeyPath,
    };
  }

  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), 'vidyaverse-rotation-'));

    first = createKey('first');

    second = createKey('second');
  });

  afterAll(() => {
    if (directory) {
      rmSync(directory, {
        recursive: true,
        force: true,
      });
    }
  });

  async function createServices(
    active: KeyFixture,

    additional: readonly KeyFixture[] = [],
  ) {
    const provider = new KeyRingSigningKeyProvider({
      activePrivateKeyPath: active.privateKeyPath,

      activePublicKeyPath: active.publicKeyPath,

      additionalVerificationKeys: additional.map((key) => ({
        publicKeyPath: key.publicKeyPath,
      })),
    });

    const moduleRef = await Test.createTestingModule({
      providers: [
        AccessTokenService,

        JwksService,

        {
          provide: SIGNING_KEY_PROVIDER,

          useValue: provider,
        },

        {
          provide: ACCESS_TOKEN_OPTIONS,

          useValue: options,
        },
      ],
    }).compile();

    return {
      tokens: moduleRef.get(AccessTokenService),

      jwks: moduleRef.get(JwksService),

      close: () => moduleRef.close(),
    };
  }

  it('signs tokens with the active key', async () => {
    const services = await createServices(first);

    try {
      const issued = await services.tokens.issue({
        userId,
        sessionId,
      });

      expect(decodeProtectedHeader(issued.accessToken).kid).toBe(first.keyId);
    } finally {
      await services.close();
    }
  });

  it('prepublishes the next public key', async () => {
    const services = await createServices(first, [second]);

    try {
      const document = services.jwks.getDocument();

      expect(document.body.keys.map((key) => key.kid).sort()).toEqual(
        [first.keyId, second.keyId].sort(),
      );
    } finally {
      await services.close();
    }
  });

  it('continues signing with the old key during prepublication', async () => {
    const services = await createServices(first, [second]);

    try {
      const issued = await services.tokens.issue({
        userId,
        sessionId,
      });

      expect(decodeProtectedHeader(issued.accessToken).kid).toBe(first.keyId);
    } finally {
      await services.close();
    }
  });

  it('signs new tokens with the activated key', async () => {
    const services = await createServices(second, [first]);

    try {
      const issued = await services.tokens.issue({
        userId,
        sessionId,
      });

      expect(decodeProtectedHeader(issued.accessToken).kid).toBe(second.keyId);
    } finally {
      await services.close();
    }
  });

  it('verifies old tokens after activating the new key', async () => {
    const previous = await createServices(first);

    const current = await createServices(second, [first]);

    try {
      const issued = await previous.tokens.issue({
        userId,
        sessionId,
      });

      await expect(
        current.tokens.verify(issued.accessToken),
      ).resolves.toMatchObject({
        userId,
        sessionId,
      });
    } finally {
      await previous.close();

      await current.close();
    }
  });

  it('verifies new tokens on prepublished instances', async () => {
    const previous = await createServices(first, [second]);

    const current = await createServices(second, [first]);

    try {
      const issued = await current.tokens.issue({
        userId,
        sessionId,
      });

      await expect(
        previous.tokens.verify(issued.accessToken),
      ).resolves.toMatchObject({
        userId,
        sessionId,
      });
    } finally {
      await previous.close();

      await current.close();
    }
  });

  it('preserves the JWKS ETag when only the active signer changes', async () => {
    const previous = await createServices(first, [second]);

    const current = await createServices(second, [first]);

    try {
      expect(previous.jwks.getDocument().etag).toBe(
        current.jwks.getDocument().etag,
      );
    } finally {
      await previous.close();

      await current.close();
    }
  });

  it('changes the JWKS ETag after retiring a key', async () => {
    const previous = await createServices(second, [first]);

    const current = await createServices(second);

    try {
      expect(previous.jwks.getDocument().etag).not.toBe(
        current.jwks.getDocument().etag,
      );
    } finally {
      await previous.close();

      await current.close();
    }
  });

  it('rejects tokens signed by a retired key', async () => {
    const previous = await createServices(first);

    const current = await createServices(second);

    try {
      const issued = await previous.tokens.issue({
        userId,
        sessionId,
      });

      await expect(current.tokens.verify(issued.accessToken)).rejects.toThrow(
        InvalidAccessTokenError,
      );
    } finally {
      await previous.close();

      await current.close();
    }
  });

  it('continues verifying tokens signed by the current key after retirement', async () => {
    const previous = await createServices(second, [first]);

    const current = await createServices(second);

    try {
      const issued = await previous.tokens.issue({
        userId,
        sessionId,
      });

      await expect(
        current.tokens.verify(issued.accessToken),
      ).resolves.toMatchObject({
        userId,
        sessionId,
      });
    } finally {
      await previous.close();

      await current.close();
    }
  });

  it('supports rollback while retaining both verification keys', async () => {
    const activated = await createServices(second, [first]);

    const rollback = await createServices(first, [second]);

    try {
      const issued = await activated.tokens.issue({
        userId,
        sessionId,
      });

      await expect(
        rollback.tokens.verify(issued.accessToken),
      ).resolves.toMatchObject({
        userId,
        sessionId,
      });

      const rollbackToken = await rollback.tokens.issue({
        userId,
        sessionId,
      });

      expect(decodeProtectedHeader(rollbackToken.accessToken).kid).toBe(
        first.keyId,
      );
    } finally {
      await activated.close();

      await rollback.close();
    }
  });
});
