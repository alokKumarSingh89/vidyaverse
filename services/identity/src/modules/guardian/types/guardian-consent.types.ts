import type { GuardianConsentAction } from '../../../generated/prisma/enums.js';

import type { GuardianActor } from '../services/guardian-authorization.service.js';

export interface GuardianConsentMutationInput {
  readonly actor: GuardianActor;
  readonly childUserId: string;
  readonly policyVersionId: string;
}

export interface GuardianConsentMutationResult {
  readonly recordId: string;
  readonly policyVersionId: string;
  readonly action: GuardianConsentAction;
  readonly recordedAt: Date;
  readonly changed: boolean;
}
