# Adult Account Transition

Status: Foundation only. Actual transition disabled.

## Required decisions

1. Applicable age and jurisdiction eligibility.
2. Independent identity verification method.
3. Guardian notification and dispute process.
4. Consent withdrawal and historical retention rules.
5. Verified email acquisition and credential establishment.
6. Existing guardian relationship termination or restriction.
7. Administrative review authority and independent permissions.
8. Cross-service authentication and authorization invalidation.

## Required invariants

- Preserve the existing User ID.
- Preserve learning and examination history.
- Preserve historical ChildProfile and relationship records.
- Never silently grant an administrative role.
- Never revive historical sessions or refresh tokens.
- Never remove child protection before verified conversion.
- Record the approved policy version and verification evidence
  when the production workflow is implemented.

## Current enforcement

- No public transition endpoint.
- No automatic age-based transition.
- No independent child credentials.
- Database rejects COMPLETED transition records.
- Application policy denies transition execution.

## Future implementation

A reviewed migration and coordinated authorization update
are required before actual account conversion.

The current authentication and administrative visibility
checks use ChildProfile existence as the protection boundary.
They must be updated atomically with the approved conversion
workflow before independent adult authentication is enabled.
