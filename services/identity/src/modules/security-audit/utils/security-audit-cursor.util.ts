import { BadRequestException } from '@nestjs/common';

import {
  SECURITY_AUDIT_ERROR,
  SECURITY_AUDIT_POLICY,
} from '../constants/security-audit.constants.js';

import type { SecurityAuditCursor } from '../types/security-audit-read.types.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface EncodedCursor {
  v: number;

  id: string;

  createdAt: string;
}

export function encodeSecurityAuditCursor(cursor: SecurityAuditCursor): string {
  const payload: EncodedCursor = {
    v: 1,

    id: cursor.id,

    createdAt: cursor.createdAt.toISOString(),
  };

  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeSecurityAuditCursor(value: string): SecurityAuditCursor {
  try {
    if (
      typeof value !== 'string' ||
      value.length === 0 ||
      value.length > SECURITY_AUDIT_POLICY.maximumCursorLength ||
      !/^[A-Za-z0-9_-]+$/.test(value)
    ) {
      throw new Error('Invalid encoding');
    }

    const buffer = Buffer.from(value, 'base64url');

    if (buffer.toString('base64url') !== value) {
      throw new Error('Noncanonical encoding');
    }

    const payload: unknown = JSON.parse(buffer.toString('utf8'));

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('Invalid payload');
    }

    const cursor = payload as Partial<EncodedCursor>;

    if (
      Object.keys(payload).length !== 3 ||
      cursor.v !== 1 ||
      typeof cursor.id !== 'string' ||
      !UUID_PATTERN.test(cursor.id) ||
      typeof cursor.createdAt !== 'string'
    ) {
      throw new Error('Invalid cursor fields');
    }

    const createdAt = new Date(cursor.createdAt);

    if (
      !Number.isFinite(createdAt.getTime()) ||
      createdAt.toISOString() !== cursor.createdAt
    ) {
      throw new Error('Invalid timestamp');
    }

    return {
      id: cursor.id.toLowerCase(),

      createdAt,
    };
  } catch {
    throw new BadRequestException(SECURITY_AUDIT_ERROR.INVALID_CURSOR);
  }
}
