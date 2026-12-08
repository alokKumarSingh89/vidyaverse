import type { UserStatus } from '../../../generated/prisma/enums.js';

import type { UserAdministrationActor } from './user-administration.types.js';

export interface SuspendAccountInput {
  readonly actor: UserAdministrationActor;
  readonly targetUserId: string;
  readonly reason: string;
}

export interface AccountLifecycleResult {
  readonly success: true;
  readonly userId: string;
  readonly previousStatus: UserStatus;
  readonly status: UserStatus;
  readonly changed: boolean;
  readonly revokedSessions: number;
}
