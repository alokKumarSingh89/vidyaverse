# Administrator Access Management

## Purpose

Routine platform access management must be available
through Admin Web rather than command-line utilities.

## Initial provisioning

The first Super Administrator is provisioned using
the existing controlled bootstrap mechanism.

Public registration must never grant administrative roles.

## Super Administrator permissions

Recovery permissions are explicitly enumerated.

Curriculum permissions are explicitly enumerated.

New application permissions must not be granted
automatically merely because they are registered.

## Ordinary administrators

Existing ordinary administrator permissions are preserved.

Delegated permissions will be managed through the
authorized Access Management workspace.

## Session security

Permission changes must invalidate affected authorization
versions and active sessions.

Sensitive runtime changes require step-up authentication
and security audit events.

## Future permission management

The permission management API must protect recovery
permissions and prevent unauthorized privilege escalation.

Mutable permissions must not be silently restored by
subsequent seed executions.

## Current limitations

Role permission mutation APIs and their corresponding
Admin Web screens are not implemented in this increment.

Existing role assignment policies remain unchanged.

Database migration verification and end-to-end
authorization tests are required before production use.
