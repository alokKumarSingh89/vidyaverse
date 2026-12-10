# Guardian Privacy Contract

## Authentication

- Guardian operations require an independently authenticated account.
- Protected child accounts cannot authenticate as guardians.
- Parent role alone does not grant access.
- Every operation requires its registered permission.

## Ownership

- Child-specific operations require an active guardian-child relationship.
- Relationship identifiers are resolved server-side.
- A supplied child identifier does not establish ownership.
- Administrative roles do not bypass guardian ownership.
- Ended relationships cannot authorize guardian operations.

## Response minimization

- Return explicitly selected response fields.
- Never serialize complete User, Credential, Session or RefreshToken records.
- Never expose another guardian's identity or consent history.
- Consent and audit history are scoped to the requesting relationship.
- Internal administrative deletion metadata is not exposed.

## Lifecycle

- Child accounts remain protected after soft deletion.
- Ended relationships do not remove child-account protection.
- Guardian restoration must respect deletion provenance.
- Historical records must remain preserved.

## Consent

- Relationship existence does not establish legally valid consent.
- Consent declaration is not publicly exposed until policy approval.
- Withdrawal must not silently delete historical consent records.

## Adult transition

- Independent authentication remains prohibited.
- No automatic age-based transition is permitted.
- Actual conversion requires an approved verification policy.
