-- CreateEnum
CREATE TYPE "SecurityAuditAction" AS ENUM ('ROLE_ASSIGNED', 'ROLE_REVOKED', 'SUPER_ADMIN_PROVISIONED');

-- CreateEnum
CREATE TYPE "SecurityAuditOutcome" AS ENUM ('SUCCESS', 'NO_CHANGE');

-- CreateEnum
CREATE TYPE "SecurityAuditActorType" AS ENUM ('USER', 'SYSTEM');

-- CreateTable
CREATE TABLE "security_audit_events" (
    "id" UUID NOT NULL,
    "action" "SecurityAuditAction" NOT NULL,
    "outcome" "SecurityAuditOutcome" NOT NULL,
    "actor_type" "SecurityAuditActorType" NOT NULL,
    "actor_user_id" UUID,
    "actor_session_id" UUID,
    "target_user_id" UUID NOT NULL,
    "role_code" "RoleCode" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "security_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "security_audit_events_actor_user_id_created_at_idx" ON "security_audit_events"("actor_user_id", "created_at");

-- CreateIndex
CREATE INDEX "security_audit_events_target_user_id_created_at_idx" ON "security_audit_events"("target_user_id", "created_at");

-- CreateIndex
CREATE INDEX "security_audit_events_action_created_at_idx" ON "security_audit_events"("action", "created_at");

-- CreateIndex
CREATE INDEX "security_audit_events_created_at_idx" ON "security_audit_events"("created_at");


ALTER TABLE "security_audit_events"
ADD CONSTRAINT "security_audit_actor_consistency"
CHECK (
  (
    "actor_type" = 'USER'
    AND "actor_user_id" IS NOT NULL
    AND "actor_session_id" IS NOT NULL
  )
  OR
  (
    "actor_type" = 'SYSTEM'
    AND "actor_user_id" IS NULL
    AND "actor_session_id" IS NULL
  )
);

ALTER TABLE "security_audit_events"
ADD CONSTRAINT "security_audit_no_self_role_mutation"
CHECK (
  "actor_user_id" IS NULL
  OR "actor_user_id" <> "target_user_id"
);

ALTER TABLE "security_audit_events"
ADD CONSTRAINT "security_audit_provisioning_consistency"
CHECK (
  (
    "action" = 'SUPER_ADMIN_PROVISIONED'
    AND "actor_type" = 'SYSTEM'
    AND "role_code" = 'SUPER_ADMIN'
    AND "outcome" = 'SUCCESS'
  )
  OR
  (
    "action" IN (
      'ROLE_ASSIGNED',
      'ROLE_REVOKED'
    )
    AND "actor_type" = 'USER'
  )
);
