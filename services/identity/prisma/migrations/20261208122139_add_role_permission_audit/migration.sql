-- CreateTable
CREATE TABLE "role_permission_audit_events" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "actor_session_id" UUID NOT NULL,
    "role_code" "RoleCode" NOT NULL,
    "previous_permissions" TEXT[],
    "resulting_permissions" TEXT[],
    "added_permissions" TEXT[],
    "removed_permissions" TEXT[],
    "affected_users" INTEGER NOT NULL DEFAULT 0,
    "revoked_sessions" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permission_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "role_permission_audit_events_actor_user_id_created_at_idx" ON "role_permission_audit_events"("actor_user_id", "created_at");

-- CreateIndex
CREATE INDEX "role_permission_audit_events_role_code_created_at_idx" ON "role_permission_audit_events"("role_code", "created_at");

-- CreateIndex
CREATE INDEX "role_permission_audit_events_created_at_id_idx" ON "role_permission_audit_events"("created_at", "id");
