import { ClientType } from '../../../generated/prisma/enums.js';

import type {
  NormalizedDeviceInput,
  RegisterDeviceInput,
} from '../types/device.types.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CLIENT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const CONTROL_CHARACTER_PATTERN = /\p{Cc}/u;

const MAX_DISPLAY_NAME_LENGTH = 150;

const SUPPORTED_CLIENT_TYPES = new Set<string>(Object.values(ClientType));

function normalizeUserId(value: string): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new RangeError('Invalid user identifier');
  }

  return value.toLowerCase();
}

function normalizeClientId(value: string): string {
  if (typeof value !== 'string' || !CLIENT_ID_PATTERN.test(value)) {
    throw new RangeError('Invalid client identifier');
  }

  return value.toLowerCase();
}

function normalizeClientType(value: ClientType): ClientType {
  if (!SUPPORTED_CLIENT_TYPES.has(value)) {
    throw new RangeError('Unsupported client type');
  }

  return value;
}

export function normalizeDeviceDisplayName(
  value: string | undefined,
): string | null {
  if (value === undefined) {
    return null;
  }

  if (typeof value !== 'string') {
    throw new RangeError('Invalid device display name');
  }

  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new RangeError('Device display name contains invalid characters');
  }

  const normalized = value.normalize('NFC').trim();

  if (!normalized) {
    return null;
  }

  if (Array.from(normalized).length > MAX_DISPLAY_NAME_LENGTH) {
    throw new RangeError('Device display name is too long');
  }

  return normalized;
}

export function normalizeDeviceInput(
  input: RegisterDeviceInput,
): NormalizedDeviceInput {
  return {
    userId: normalizeUserId(input.userId),
    clientId: normalizeClientId(input.clientId),
    clientType: normalizeClientType(input.clientType),
    displayName: normalizeDeviceDisplayName(input.displayName),
  };
}
