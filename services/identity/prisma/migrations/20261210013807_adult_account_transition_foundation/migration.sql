-- CreateEnum
CREATE TYPE "AdultAccountTransitionStatus" AS ENUM ('REQUESTED', 'REJECTED', 'CANCELLED', 'COMPLETED');

-- CreateTable
CREATE TABLE "adult_account_transitions" (
    "id" UUID NOT NULL,
    "child_user_id" UUID NOT NULL,
    "status" "AdultAccountTransitionStatus" NOT NULL DEFAULT 'REQUESTED',
    "requested_by_user_id" UUID NOT NULL,
    "requested_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),
    "resolved_by_user_id" UUID,
    "resolution_reason" VARCHAR(500),

    CONSTRAINT "adult_account_transitions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "adult_account_transitions_child_user_id_requested_at_idx" ON "adult_account_transitions"("child_user_id", "requested_at");

-- CreateIndex
CREATE INDEX "adult_account_transitions_status_requested_at_idx" ON "adult_account_transitions"("status", "requested_at");

-- AddForeignKey
ALTER TABLE "adult_account_transitions" ADD CONSTRAINT "adult_account_transitions_child_user_id_fkey" FOREIGN KEY ("child_user_id") REFERENCES "child_profiles"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Only one unresolved transition per child.
CREATE UNIQUE INDEX "adult_transition_one_pending_per_child"
ON "adult_account_transitions" ("child_user_id")
WHERE "status" = 'REQUESTED';

-- Resolution metadata must agree with the transition status.
ALTER TABLE "adult_account_transitions"
ADD CONSTRAINT "adult_transition_valid_resolution"
CHECK (
  (
    "status" = 'REQUESTED'
    AND "resolved_at" IS NULL
    AND "resolved_by_user_id" IS NULL
    AND "resolution_reason" IS NULL
  )
  OR
  (
    "status" IN ('REJECTED', 'CANCELLED', 'COMPLETED')
    AND "resolved_at" IS NOT NULL
    AND "resolved_at" >= "requested_at"
    AND "resolved_by_user_id" IS NOT NULL
    AND "resolution_reason" IS NOT NULL
    AND length(btrim("resolution_reason")) > 0
  )
);

-- Actual conversion remains disabled pending approved policy.
ALTER TABLE "adult_account_transitions"
ADD CONSTRAINT "adult_transition_completion_disabled"
CHECK ("status" <> 'COMPLETED');
