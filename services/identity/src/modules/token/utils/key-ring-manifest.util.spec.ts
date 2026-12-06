import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';

import { tmpdir } from 'node:os';

import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { JWKS_POLICY } from '../constants/jwks.constants.js';

import {
  loadKeyRingManifest,
  validateKeyRingManifest,
} from './key-ring-manifest.util.js';

describe('key ring manifest', () => {
  let directory: string;

  let keyDirectory: string;

  let manifestPath: string;

  function createManifest(overrides: Record<string, unknown> = {}) {
    return {
      version: 1,

      activePrivateKeyPath: 'active.private.pem',

      activePublicKeyPath: 'active.public.pem',

      additionalPublicKeyPaths: ['next.public.pem'],

      ...overrides,
    };
  }

  function writeManifest(overrides: Record<string, unknown> = {}): void {
    writeFileSync(
      manifestPath,

      JSON.stringify(createManifest(overrides)),
    );
  }

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'vidyaverse-manifest-'));

    keyDirectory = join(directory, 'keys');

    mkdirSync(keyDirectory);

    manifestPath = join(keyDirectory, 'manifest.json');

    for (const name of [
      'active.private.pem',
      'active.public.pem',
      'next.public.pem',
    ]) {
      writeFileSync(join(keyDirectory, name), 'test-file');
    }

    writeManifest();
  });

  afterEach(() => {
    if (directory) {
      rmSync(directory, {
        recursive: true,
        force: true,
      });
    }
  });

  it('validates a valid manifest', () => {
    expect(validateKeyRingManifest(createManifest()).version).toBe(1);
  });

  it('loads and resolves manifest key paths', () => {
    const options = loadKeyRingManifest(manifestPath);

    expect(options.activePrivateKeyPath).toMatch(/active\.private\.pem$/);

    expect(options.additionalVerificationKeys).toHaveLength(1);
  });

  it('supports omitted active public key paths', () => {
    writeManifest({
      activePublicKeyPath: undefined,
    });

    expect(
      loadKeyRingManifest(manifestPath).activePublicKeyPath,
    ).toBeUndefined();
  });

  it('supports an empty additional key list', () => {
    writeManifest({
      additionalPublicKeyPaths: [],
    });

    expect(
      loadKeyRingManifest(manifestPath).additionalVerificationKeys,
    ).toEqual([]);
  });

  it.each([null, undefined, [], 'invalid', 123])(
    'rejects invalid manifest input %#',
    (value) => {
      expect(() => validateKeyRingManifest(value)).toThrow();
    },
  );

  it('rejects unsupported versions', () => {
    expect(() =>
      validateKeyRingManifest(
        createManifest({
          version: 2,
        }),
      ),
    ).toThrow();
  });

  it('rejects unknown fields', () => {
    expect(() =>
      validateKeyRingManifest(
        createManifest({
          unexpected: true,
        }),
      ),
    ).toThrow();
  });

  it('rejects absolute paths', () => {
    expect(() =>
      validateKeyRingManifest(
        createManifest({
          activePrivateKeyPath: '/tmp/private.pem',
        }),
      ),
    ).toThrow();
  });

  it('rejects empty paths', () => {
    expect(() =>
      validateKeyRingManifest(
        createManifest({
          activePrivateKeyPath: '',
        }),
      ),
    ).toThrow();
  });

  it('rejects invalid additional key lists', () => {
    expect(() =>
      validateKeyRingManifest(
        createManifest({
          additionalPublicKeyPaths: 'invalid',
        }),
      ),
    ).toThrow();
  });

  it('rejects excessive key counts', () => {
    expect(() =>
      validateKeyRingManifest(
        createManifest({
          additionalPublicKeyPaths: Array.from(
            {
              length: JWKS_POLICY.maximumPublishedKeys,
            },

            (_, index) => `key-${index}.pem`,
          ),
        }),
      ),
    ).toThrow();
  });

  it('rejects malformed JSON', () => {
    writeFileSync(manifestPath, '{invalid');

    expect(() => loadKeyRingManifest(manifestPath)).toThrow(
      'Invalid signing key ring manifest JSON',
    );
  });

  it('rejects oversized manifests', () => {
    writeFileSync(manifestPath, 'a'.repeat(17000));

    expect(() => loadKeyRingManifest(manifestPath)).toThrow();
  });

  it('rejects missing key files', () => {
    writeManifest({
      activePrivateKeyPath: 'missing.pem',
    });

    expect(() => loadKeyRingManifest(manifestPath)).toThrow();
  });

  it('rejects paths escaping the manifest directory', () => {
    writeFileSync(join(directory, 'outside.pem'), 'test');

    writeManifest({
      activePrivateKeyPath: '../outside.pem',
    });

    expect(() => loadKeyRingManifest(manifestPath)).toThrow(
      'Signing key path escapes manifest directory',
    );
  });

  it('rejects symlinks escaping the manifest directory', () => {
    const outsidePath = join(directory, 'outside.pem');

    writeFileSync(outsidePath, 'test');

    symlinkSync(outsidePath, join(keyDirectory, 'linked.pem'));

    writeManifest({
      activePrivateKeyPath: 'linked.pem',
    });

    expect(() => loadKeyRingManifest(manifestPath)).toThrow(
      'Signing key path escapes manifest directory',
    );
  });

  it('returns immutable configuration', () => {
    const options = loadKeyRingManifest(manifestPath);

    expect(Object.isFrozen(options)).toBe(true);

    expect(Object.isFrozen(options.additionalVerificationKeys)).toBe(true);
  });
});
