-- AlterTable
ALTER TABLE "account_lifecycle_audit_events" ADD COLUMN     "target_session_id" UUID;

ALTER TABLE "account_lifecycle_audit_events"
ADD CONSTRAINT "account_lifecycle_audit_valid_target_session"
CHECK (
  "target_session_id" IS NULL
  OR (
    "action" = 'SESSIONS_REVOKED'
    AND "revoked_sessions" BETWEEN 0 AND 1
  )
);
