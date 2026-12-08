import type {
  RoleCode,
  StepUpOperation,
} from '../../../generated/prisma/enums.js';

export interface StepUpActor {
  readonly userId: string;
  readonly sessionId: string;
}

export interface CreateStepUpChallengeInput {
  readonly actor: StepUpActor;
  readonly targetUserId: string;
  readonly roleCode: RoleCode;
  readonly operation: StepUpOperation;
  readonly password: string;
  readonly requestDigest?: string;
}

export interface VerifyStepUpChallengeInput {
  readonly actor: StepUpActor;
  readonly challengeId: string;
  readonly otp: string;
}

export interface StepUpChallengeResult {
  readonly challengeId: string;
  readonly expiresAt: string;
}

export interface StepUpVerificationResult {
  readonly authorization: string;
  readonly expiresAt: string;
}
