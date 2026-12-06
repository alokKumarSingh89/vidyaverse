import type {
  RefreshToken,
  RefreshTokenFamily,
  Session,
} from '../../../generated/prisma/client.js';

import type { RotatedRefreshToken } from './refresh-token.types.js';

export interface RefreshTokenLocator {
  readonly tokenId: string;
  readonly familyId: string;
  readonly sessionId: string;
  readonly userId: string;
  readonly deviceId: string;
}

export interface LockedRefreshTokenContext {
  readonly token: RefreshToken;
  readonly family: RefreshTokenFamily;
  readonly session: Session;
  readonly now: Date;
  readonly eligible: boolean;
}

export interface CreateRefreshTokenRecordInput {
  readonly familyId: string;
  readonly tokenHash: string;
  readonly generation: number;
  readonly issuedAt: Date;
  readonly expiresAt: Date;
}

export type RefreshTokenRotationResult =
  | {
      readonly status: 'ROTATED';
      readonly value: RotatedRefreshToken;
    }
  | {
      readonly status: 'INVALID';
    }
  | {
      readonly status: 'REUSE_DETECTED';
    };
