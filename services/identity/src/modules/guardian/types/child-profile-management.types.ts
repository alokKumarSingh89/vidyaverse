import type {
  GuardianChildRelationshipStatus,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type { GuardianActor } from '../services/guardian-authorization.service.js';

export interface ChildProfileSummary {
  readonly userId: string;
  readonly displayName: string;
  readonly status: UserStatus;
  readonly relationshipId: string;
  readonly relationshipStatus: GuardianChildRelationshipStatus;
  readonly createdAt: Date;
}

export interface ListChildProfilesInput {
  readonly actor: GuardianActor;
  readonly limit: number;
  readonly offset: number;
}

export interface ChildProfileListResult {
  readonly items: readonly ChildProfileSummary[];

  readonly pagination: {
    readonly limit: number;
    readonly offset: number;
    readonly total: number;
    readonly hasMore: boolean;
  };
}

export interface GetChildProfileInput {
  readonly actor: GuardianActor;
  readonly childUserId: string;
}

export interface UpdateChildProfileInput extends GetChildProfileInput {
  readonly displayName: string;
}

export interface ChildProfileUpdateResult extends ChildProfileSummary {
  readonly changed: boolean;
}
