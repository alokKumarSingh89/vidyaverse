-- CreateEnum
CREATE TYPE "AccountLifecycleAction" AS ENUM ('ACCOUNT_SUSPENDED', 'ACCOUNT_REACTIVATED', 'SESSIONS_REVOKED');

-- CreateTable
CREATE TABLE "account_lifecycle_audit_events" (
    "id" UUID NOT NULL,
    "action" "AccountLifecycleAction" NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "actor_session_id" UUID NOT NULL,
    "target_user_id" UUID NOT NULL,
    "previous_status" "UserStatus" NOT NULL,
    "resulting_status" "UserStatus" NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "changed" BOOLEAN NOT NULL,
    "revoked_sessions" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_lifecycle_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "account_lifecycle_audit_events_actor_user_id_created_at_idx" ON "account_lifecycle_audit_events"("actor_user_id", "created_at");

-- CreateIndex
CREATE INDEX "account_lifecycle_audit_events_target_user_id_created_at_idx" ON "account_lifecycle_audit_events"("target_user_id", "created_at");

-- CreateIndex
CREATE INDEX "account_lifecycle_audit_events_action_created_at_idx" ON "account_lifecycle_audit_events"("action", "created_at");

-- CreateIndex
CREATE INDEX "account_lifecycle_audit_events_created_at_id_idx" ON "account_lifecycle_audit_events"("created_at", "id");


ALTER TABLE "account_lifecycle_audit_events"
ADD CONSTRAINT "account_lifecycle_audit_no_self_modification"
CHECK ("actor_user_id" <> "target_user_id");

ALTER TABLE "account_lifecycle_audit_events"
ADD CONSTRAINT "account_lifecycle_audit_valid_reason"
CHECK (
  char_length(btrim("reason")) BETWEEN 10 AND 500
  AND "reason" !~ '[[:cntrl:]]'
);

ALTER TABLE "account_lifecycle_audit_events"
ADD CONSTRAINT "account_lifecycle_audit_valid_session_count"
CHECK ("revoked_sessions" >= 0);

ALTER TABLE "account_lifecycle_audit_events"
ADD CONSTRAINT "account_lifecycle_audit_valid_transition"
CHECK (
  (
    "action" = 'ACCOUNT_SUSPENDED'
    AND "resulting_status" = 'SUSPENDED'
    AND (
      ("changed" = TRUE AND "previous_status" = 'ACTIVE')
      OR
      (
        "changed" = FALSE
        AND "previous_status" = 'SUSPENDED'
        AND "revoked_sessions" = 0
      )
    )
  )
  OR
  (
    "action" = 'ACCOUNT_REACTIVATED'
    AND "resulting_status" = 'ACTIVE'
    AND "revoked_sessions" = 0
    AND (
      ("changed" = TRUE AND "previous_status" = 'SUSPENDED')
      OR
      ("changed" = FALSE AND "previous_status" = 'ACTIVE')
    )
  )
  OR
  (
    "action" = 'SESSIONS_REVOKED'
    AND "previous_status" = "resulting_status"
    AND "changed" = ("revoked_sessions" > 0)
  )
);
