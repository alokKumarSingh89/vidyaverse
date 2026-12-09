import type { UserStatus } from '../../../generated/prisma/enums.js';

export interface AdminUserRestorationInput {
  readonly actor: {
    readonly userId: string;
    readonly sessionId: string;
  };

  readonly targetUserId: string;

  readonly reason: string;
}

export interface AdminUserRestorationResult {
  readonly success: true;

  readonly userId: string;

  readonly previousStatus: UserStatus;

  readonly status: UserStatus;

  readonly deletedAt: null;

  readonly changed: boolean;

  readonly verificationRequired: boolean;
}
