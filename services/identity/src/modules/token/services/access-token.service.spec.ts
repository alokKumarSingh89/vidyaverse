import { randomUUID } from 'node:crypto';

import {
  decodeJwt,
  decodeProtectedHeader,
  SignJWT,
  type JWTPayload,
  type JWTHeaderParameters,
} from 'jose';

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { Test, type TestingModule } from '@nestjs/testing';

import { TOKEN_POLICY } from '../constants/token.constants.js';

import { InvalidAccessTokenError } from '../errors/invalid-access-token.error.js';

import {
  SIGNING_KEY_PROVIDER,
  type SigningKeyProvider,
} from '../providers/signing-key.provider.js';

import { ACCESS_TOKEN_OPTIONS } from '../types/access-token.types.js';

import type { SigningKey } from '../types/signing-key.types.js';

import { generateRsaKeyPair } from '../utils/rsa-signature.util.js';

import {
  calculateKeyId,
  toVerificationKey,
} from '../utils/signing-key.util.js';

import { AccessTokenService } from './access-token.service.js';

const OPTIONS = {
  issuer: 'urn:vidyaverse:identity:test',
  audience: 'vidyaverse-api',
};

const NOW = 1_796_544_000;

const FIXED_DATE = new Date(NOW * 1000);

function createSigningKey(): SigningKey {
  const pair = generateRsaKeyPair();

  return {
    ...pair,
    algorithm: 'RS256',
    keyId: calculateKeyId(pair.publicKey),
  };
}

describe('AccessTokenService', () => {
  let primary: SigningKey;
  let secondary: SigningKey;

  let service: AccessTokenService;
  let moduleRef: TestingModule;

  let provider: SigningKeyProvider;

  const input = {
    userId: randomUUID(),
    sessionId: randomUUID(),
  };

  beforeAll(() => {
    primary = createSigningKey();
    secondary = createSigningKey();
  });

  beforeEach(async () => {
    vi.useFakeTimers({
      toFake: ['Date'],
    });

    vi.setSystemTime(FIXED_DATE);

    const verificationKey = toVerificationKey(primary);

    provider = {
      getActiveSigningKey: () => primary,

      getVerificationKey: (keyId) =>
        keyId === primary.keyId ? verificationKey : null,

      listVerificationKeys: () => [verificationKey],
    };

    moduleRef = await Test.createTestingModule({
      providers: [
        AccessTokenService,

        {
          provide: SIGNING_KEY_PROVIDER,
          useValue: provider,
        },

        {
          provide: ACCESS_TOKEN_OPTIONS,
          useValue: OPTIONS,
        },
      ],
    }).compile();

    service = moduleRef.get(AccessTokenService);
  });

  afterEach(async () => {
    try {
      await moduleRef?.close();
    } finally {
      vi.restoreAllMocks();
      vi.useRealTimers();
    }
  });

  async function signCustomToken(
    overrides: Partial<JWTPayload> = {},
    headerOverrides: Partial<JWTHeaderParameters> = {},
    signingKey = primary,
  ): Promise<string> {
    return new SignJWT({
      sub: input.userId,
      sid: input.sessionId,
      jti: randomUUID(),
      iss: OPTIONS.issuer,
      aud: OPTIONS.audience,
      iat: NOW,
      exp: NOW + 300,
      ...overrides,
    })
      .setProtectedHeader({
        alg: 'RS256',
        typ: 'at+jwt',
        kid: primary.keyId,
        ...headerOverrides,
      })
      .sign(signingKey.privateKey);
  }

  function modifySegment(
    token: string,
    index: number,
    overrides: Record<string, unknown>,
  ): string {
    const segments = token.split('.');

    const original = JSON.parse(
      Buffer.from(segments[index]!, 'base64url').toString('utf8'),
    );

    segments[index] = Buffer.from(
      JSON.stringify({
        ...original,
        ...overrides,
      }),
      'utf8',
    ).toString('base64url');

    return segments.join('.');
  }

  it('issues a compact JWT access token', async () => {
    const result = await service.issue(input);

    expect(result.accessToken.split('.')).toHaveLength(3);

    expect(result.tokenType).toBe('Bearer');

    expect(result.expiresIn).toBe(300);
  });

  it('uses the expected protected header', async () => {
    const { accessToken } = await service.issue(input);

    expect(decodeProtectedHeader(accessToken)).toEqual({
      alg: 'RS256',
      typ: 'at+jwt',
      kid: primary.keyId,
    });
  });

  it('issues only expected JWT claims', async () => {
    const { accessToken } = await service.issue(input);

    const payload = decodeJwt(accessToken);

    expect(Object.keys(payload).sort()).toEqual([
      'aud',
      'exp',
      'iat',
      'iss',
      'jti',
      'sid',
      'sub',
    ]);

    expect(payload.sub).toBe(input.userId);

    expect(payload.sid).toBe(input.sessionId);

    expect(payload.iat).toBe(NOW);

    expect(payload.exp).toBe(NOW + 300);
  });

  it('verifies a correctly signed access token', async () => {
    const { accessToken } = await service.issue(input);

    const principal = await service.verify(accessToken);

    expect(principal).toEqual({
      userId: input.userId,
      sessionId: input.sessionId,
      tokenId: expect.any(String),
      issuedAt: NOW,
      expiresAt: NOW + 300,
    });
  });

  it('generates a unique token identifier per issuance', async () => {
    const first = await service.issue(input);

    const second = await service.issue(input);

    expect(decodeJwt(first.accessToken).jti).not.toBe(
      decodeJwt(second.accessToken).jti,
    );
  });

  it.each(['userId', 'sessionId'] as const)(
    'rejects invalid issuance %s',
    async (field) => {
      await expect(
        service.issue({
          ...input,
          [field]: 'invalid-uuid',
        }),
      ).rejects.toThrow(RangeError);
    },
  );

  it('rejects a modified payload', async () => {
    const { accessToken } = await service.issue(input);

    const tampered = modifySegment(accessToken, 1, {
      sub: randomUUID(),
    });

    await expect(service.verify(tampered)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects a modified signature', async () => {
    const { accessToken } = await service.issue(input);

    const segments = accessToken.split('.');

    const signature = Buffer.from(segments[2]!, 'base64url');

    signature[0] = signature[0]! ^ 1;

    segments[2] = signature.toString('base64url');

    await expect(service.verify(segments.join('.'))).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects a token signed by an unrelated RSA key', async () => {
    const token = await signCustomToken({}, {}, secondary);

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects an unknown signing key identifier', async () => {
    const token = await signCustomToken(
      {},
      {
        kid: secondary.keyId,
      },
    );

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects an incorrect issuer', async () => {
    const token = await signCustomToken({
      iss: 'urn:untrusted:identity',
    });

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects an incorrect audience', async () => {
    const token = await signCustomToken({
      aud: 'untrusted-api',
    });

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects a validly signed array audience', async () => {
    const token = await signCustomToken({
      aud: [OPTIONS.audience, 'another-api'],
    });

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects an incorrect token type', async () => {
    const token = await signCustomToken(
      {},
      {
        typ: 'refresh+jwt',
      },
    );

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects a token after expiration tolerance', async () => {
    const token = await signCustomToken();

    vi.setSystemTime(new Date((NOW + 306) * 1000));

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('accepts a token within expiration tolerance', async () => {
    const token = await signCustomToken();

    vi.setSystemTime(new Date((NOW + 304) * 1000));

    await expect(service.verify(token)).resolves.toMatchObject({
      userId: input.userId,
    });
  });

  it('rejects a token at the expiration tolerance boundary', async () => {
    const token = await signCustomToken();

    vi.setSystemTime(new Date((NOW + 305) * 1000));

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects a token with excessive lifetime', async () => {
    const token = await signCustomToken({
      exp: NOW + 3600,
    });

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects future issuance beyond clock tolerance', async () => {
    const token = await signCustomToken({
      iat: NOW + 6,
      exp: NOW + 306,
    });

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects a future not-before claim', async () => {
    const token = await signCustomToken({
      nbf: NOW + 60,
    });

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it.each(['sub', 'sid', 'jti', 'iss', 'aud', 'iat', 'exp'] as const)(
    'rejects missing required claim %s',
    async (claim) => {
      const token = await signCustomToken({
        [claim]: undefined,
      });

      await expect(service.verify(token)).rejects.toThrow(
        InvalidAccessTokenError,
      );
    },
  );

  it('rejects a malformed session identifier', async () => {
    const token = await signCustomToken({
      sid: 'not-a-uuid',
    });

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects HS256 tokens', async () => {
    const token = await new SignJWT({
      sub: input.userId,
      sid: input.sessionId,
      jti: randomUUID(),
      iss: OPTIONS.issuer,
      aud: OPTIONS.audience,
      iat: NOW,
      exp: NOW + 300,
    })
      .setProtectedHeader({
        alg: 'HS256',
        typ: 'at+jwt',
        kid: primary.keyId,
      })
      .sign(new Uint8Array(32).fill(1));

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects unsigned tokens', async () => {
    const header = Buffer.from(
      JSON.stringify({
        alg: 'none',
        typ: 'at+jwt',
        kid: primary.keyId,
      }),
    ).toString('base64url');

    const payload = Buffer.from(
      JSON.stringify({
        sub: input.userId,
      }),
    ).toString('base64url');

    await expect(service.verify(`${header}.${payload}.`)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects a remote key URL in the protected header', async () => {
    const token = await signCustomToken(
      {},
      {
        jku: 'https://untrusted.example.com/jwks',
      },
    );

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects an embedded JWK', async () => {
    const token = await signCustomToken(
      {},
      {
        jwk: secondary.publicKey.export({
          format: 'jwk',
        }),
      },
    );

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it.each([
    '',
    'invalid-token',
    'one.two',
    'one.two.three.four',
    'a.b.c ',
    'a.b.c\n',
  ])('rejects malformed token: %j', async (token) => {
    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects oversized tokens', async () => {
    const token = 'a'.repeat(TOKEN_POLICY.maximumTokenLength + 1);

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('does not expose cryptographic failure details', async () => {
    const token = await signCustomToken({}, {}, secondary);

    await expect(service.verify(token)).rejects.toThrow(
      /^Invalid or expired access token$/,
    );
  });

  it('does not expose arbitrary claims in the principal', async () => {
    const token = await signCustomToken({
      role: 'ADMIN',
      password: 'unexpected-value',
    });

    const principal = await service.verify(token);

    expect(principal).not.toHaveProperty('role');

    expect(principal).not.toHaveProperty('password');
  });

  it('propagates unexpected provider failures', async () => {
    const token = await signCustomToken();

    vi.spyOn(provider, 'getVerificationKey').mockImplementation(() => {
      throw new Error('Signing key provider unavailable');
    });

    await expect(service.verify(token)).rejects.toThrow(
      'Signing key provider unavailable',
    );
  });

  it('propagates signing provider failures', async () => {
    vi.spyOn(provider, 'getActiveSigningKey').mockImplementation(() => {
      throw new Error('Signing key unavailable');
    });

    await expect(service.issue(input)).rejects.toThrow(
      'Signing key unavailable',
    );
  });
});
