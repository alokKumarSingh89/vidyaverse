import type {
  GuardianChildRelationshipStatus,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type { GuardianActor } from '../services/guardian-authorization.service.js';

export interface CreateChildProfileInput {
  readonly actor: GuardianActor;
  readonly displayName: string;
}

export interface ChildProfileCreationResult {
  readonly userId: string;
  readonly displayName: string;
  readonly status: UserStatus;
  readonly relationshipId: string;
  readonly relationshipStatus: GuardianChildRelationshipStatus;
  readonly createdAt: Date;
}
