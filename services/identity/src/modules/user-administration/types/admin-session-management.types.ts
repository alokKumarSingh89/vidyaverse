import type {
  SessionStatus,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type { SuspendAccountInput } from './account-lifecycle.types.js';

export interface AdminSessionListInput {
  readonly actor: SuspendAccountInput['actor'];
  readonly targetUserId: string;
  readonly limit: number;
  readonly offset: number;
}

export interface AdminSessionItem {
  readonly id: string;
  readonly deviceId: string;
  readonly status: SessionStatus;
  readonly createdAt: Date;
  readonly expiresAt: Date;
  readonly absoluteExpiresAt: Date;
  readonly revokedAt: Date | null;
}

export interface AdminSessionListResult {
  readonly items: readonly AdminSessionItem[];
  readonly pagination: {
    readonly limit: number;
    readonly offset: number;
    readonly total: number;
    readonly hasMore: boolean;
  };
}

export interface AdminSessionRevocationInput extends SuspendAccountInput {
  readonly sessionId?: string;
}

export interface AdminSessionRevocationResult {
  readonly success: true;
  readonly userId: string;
  readonly sessionId: string | null;
  readonly previousStatus: UserStatus;
  readonly status: UserStatus;
  readonly changed: boolean;
  readonly revokedSessions: number;
}
