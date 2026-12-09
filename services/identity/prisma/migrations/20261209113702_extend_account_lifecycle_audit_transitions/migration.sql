-- Extend account lifecycle audit transitions.
-- Preserve all existing transition rules.
-- Existing audit records must remain valid.

BEGIN;

ALTER TABLE "account_lifecycle_audit_events"
DROP CONSTRAINT "account_lifecycle_audit_valid_transition";

ALTER TABLE "account_lifecycle_audit_events"
ADD CONSTRAINT "account_lifecycle_audit_valid_transition"
CHECK (
  (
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
  )
  OR
  (
(
    "action" = 'ACCOUNT_INVITED'
    AND "previous_status" = 'PENDING_VERIFICATION'
    AND "resulting_status" = 'PENDING_VERIFICATION'
    AND "changed" = TRUE
    AND "revoked_sessions" = 0
  )
  OR
  (
    "action" = 'ACCOUNT_UPDATED'
    AND "previous_status" = "resulting_status"
    AND "revoked_sessions" = 0
  )
  OR
  (
    "action" = 'ACCOUNT_DELETED'
    AND "resulting_status" = 'DEACTIVATED'
    AND (
      "changed" = TRUE
      OR
      (
        "changed" = FALSE
        AND "previous_status" = 'DEACTIVATED'
        AND "revoked_sessions" = 0
      )
    )
  )
  OR
  (
    "action" = 'ACCOUNT_RESTORED'
    AND "revoked_sessions" = 0
    AND (
      (
        "changed" = TRUE
        AND "previous_status" = 'DEACTIVATED'
      )
      OR
      (
        "changed" = FALSE
        AND "previous_status" = "resulting_status"
      )
    )
  )
  )
);

COMMIT;
