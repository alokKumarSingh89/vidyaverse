-- CreateEnum
CREATE TYPE "StepUpOperation" AS ENUM ('ASSIGN_ROLE', 'REVOKE_ROLE');

-- CreateEnum
CREATE TYPE "StepUpChallengeStatus" AS ENUM ('PENDING', 'VERIFIED', 'CONSUMED', 'EXPIRED', 'LOCKED', 'CANCELLED');

-- CreateTable
CREATE TABLE "step_up_challenges" (
    "id" UUID NOT NULL,
    "actorUserId" UUID NOT NULL,
    "actorSessionId" UUID NOT NULL,
    "targetUserId" UUID NOT NULL,
    "roleCode" "RoleCode" NOT NULL,
    "operation" "StepUpOperation" NOT NULL,
    "status" "StepUpChallengeStatus" NOT NULL DEFAULT 'PENDING',
    "otpHash" TEXT NOT NULL,
    "authorizationHash" TEXT,
    "failedAttempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "authorizationExpiresAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "step_up_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "step_up_challenges_authorizationHash_key" ON "step_up_challenges"("authorizationHash");

-- CreateIndex
CREATE INDEX "step_up_challenges_actorUserId_actorSessionId_status_idx" ON "step_up_challenges"("actorUserId", "actorSessionId", "status");

-- CreateIndex
CREATE INDEX "step_up_challenges_targetUserId_idx" ON "step_up_challenges"("targetUserId");

-- CreateIndex
CREATE INDEX "step_up_challenges_expiresAt_idx" ON "step_up_challenges"("expiresAt");

-- CreateIndex
CREATE INDEX "step_up_challenges_status_authorizationExpiresAt_idx" ON "step_up_challenges"("status", "authorizationExpiresAt");
