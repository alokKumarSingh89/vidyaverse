import type {
  GuardianChildAuditAction,
  GuardianConsentAction,
} from '../../../generated/prisma/enums.js';

import type { GuardianActor } from '../services/guardian-authorization.service.js';

export interface GuardianHistoryInput {
  readonly actor: GuardianActor;
  readonly childUserId: string;
  readonly limit: number;
  readonly offset: number;
}

export interface GuardianHistoryPagination {
  readonly limit: number;
  readonly offset: number;
  readonly total: number;
  readonly hasMore: boolean;
}

export interface GuardianHistoryResult<T> {
  readonly items: readonly T[];
  readonly pagination: GuardianHistoryPagination;
}

export interface GuardianConsentHistoryItem {
  readonly recordId: string;
  readonly policyVersionId: string;
  readonly policyCode: string;
  readonly policyVersion: string;
  readonly documentHash: string;
  readonly action: GuardianConsentAction;
  readonly recordedAt: Date;
}

export interface GuardianAuditHistoryItem {
  readonly eventId: string;
  readonly action: GuardianChildAuditAction;
  readonly changed: boolean;
  readonly createdAt: Date;
}

export type GuardianConsentHistoryResult =
  GuardianHistoryResult<GuardianConsentHistoryItem>;

export type GuardianAuditHistoryResult =
  GuardianHistoryResult<GuardianAuditHistoryItem>;
