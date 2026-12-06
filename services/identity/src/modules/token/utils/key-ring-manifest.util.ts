import { readFileSync, realpathSync, statSync } from 'node:fs';

import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

import { JWKS_POLICY } from '../constants/jwks.constants.js';

import type {
  SigningKeyRingManifest,
  SigningKeyRingOptions,
} from '../types/key-rotation.types.js';

const MAXIMUM_MANIFEST_SIZE = 16 * 1024;

const ALLOWED_FIELDS = new Set([
  'version',
  'activePrivateKeyPath',
  'activePublicKeyPath',
  'additionalPublicKeyPaths',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidPath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    value.trim() === value &&
    !isAbsolute(value) &&
    !/[\p{Cc}]/u.test(value)
  );
}

export function validateKeyRingManifest(
  value: unknown,
): SigningKeyRingManifest {
  if (!isRecord(value)) {
    throw new Error('Invalid signing key ring manifest');
  }

  for (const field of Object.keys(value)) {
    if (!ALLOWED_FIELDS.has(field)) {
      throw new Error('Unsupported signing key ring manifest field');
    }
  }

  if (value.version !== 1) {
    throw new Error('Unsupported signing key ring manifest version');
  }

  if (!isValidPath(value.activePrivateKeyPath)) {
    throw new Error('Invalid active private key path');
  }

  if (
    value.activePublicKeyPath !== undefined &&
    !isValidPath(value.activePublicKeyPath)
  ) {
    throw new Error('Invalid active public key path');
  }

  if (
    !Array.isArray(value.additionalPublicKeyPaths) ||
    !value.additionalPublicKeyPaths.every(isValidPath)
  ) {
    throw new Error('Invalid additional public key paths');
  }

  if (
    value.additionalPublicKeyPaths.length + 1 >
    JWKS_POLICY.maximumPublishedKeys
  ) {
    throw new Error('Signing key ring exceeds maximum key count');
  }

  return Object.freeze({
    version: 1,

    activePrivateKeyPath: value.activePrivateKeyPath,

    ...(value.activePublicKeyPath !== undefined
      ? {
          activePublicKeyPath: value.activePublicKeyPath,
        }
      : {}),

    additionalPublicKeyPaths: Object.freeze([
      ...value.additionalPublicKeyPaths,
    ]),
  });
}

function resolveKeyPath(directory: string, keyPath: string): string {
  let resolvedPath: string;

  try {
    resolvedPath = realpathSync(resolve(directory, keyPath));
  } catch {
    throw new Error('Unable to resolve signing key path');
  }

  const relativePath = relative(directory, resolvedPath);

  if (
    relativePath === '' ||
    relativePath === '..' ||
    relativePath.startsWith(`..${sep}`) ||
    isAbsolute(relativePath)
  ) {
    throw new Error('Signing key path escapes manifest directory');
  }

  if (!statSync(resolvedPath).isFile()) {
    throw new Error('Signing key path must reference a file');
  }

  return resolvedPath;
}

export function loadKeyRingManifest(
  manifestPath: string,
): SigningKeyRingOptions {
  let canonicalPath: string;

  let content: string;

  try {
    canonicalPath = realpathSync(manifestPath);

    const stats = statSync(canonicalPath);

    if (!stats.isFile() || stats.size > MAXIMUM_MANIFEST_SIZE) {
      throw new Error();
    }

    content = readFileSync(canonicalPath, 'utf8');

    if (Buffer.byteLength(content, 'utf8') > MAXIMUM_MANIFEST_SIZE) {
      throw new Error();
    }
  } catch {
    throw new Error('Unable to read signing key ring manifest');
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error('Invalid signing key ring manifest JSON');
  }

  const manifest = validateKeyRingManifest(parsed);

  const directory = dirname(canonicalPath);

  return Object.freeze({
    activePrivateKeyPath: resolveKeyPath(
      directory,
      manifest.activePrivateKeyPath,
    ),

    ...(manifest.activePublicKeyPath !== undefined
      ? {
          activePublicKeyPath: resolveKeyPath(
            directory,
            manifest.activePublicKeyPath,
          ),
        }
      : {}),

    additionalVerificationKeys: Object.freeze(
      manifest.additionalPublicKeyPaths.map((publicKeyPath) =>
        Object.freeze({
          publicKeyPath: resolveKeyPath(directory, publicKeyPath),
        }),
      ),
    ),
  });
}
