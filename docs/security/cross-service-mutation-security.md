# Cross-Service Mutation Security

## Scope

Tests authorized Curriculum mutations using real Identity
access tokens, live permissions, HTTP endpoints and PostgreSQL.

## Execution

Run from the repository root:

    pnpm test:cross-service

The existing cross-service runner executes test files serially.

## Coverage

- Isolated published Curriculum fixture
- Authorized cloning
- Cloned learning content
- Review submission permission enforcement
- Approval permission revocation
- Trusted actor attribution
- Authorized approval and publication
- Automatic supersession of previous published versions
- Publication operation correlation
- Audit history retrieval
- Identity authentication-context timeout
- Recovery following Identity timeout
- Authorized archival

## Fixture Management

The existing Curriculum cloning test fixture is reused.

Each execution creates a unique Curriculum and its associated
versions and learning content.

Published and archived fixture records remain in the dedicated
test database because production-equivalent immutability
protections must remain enabled.

Use disposable test databases in CI. Local test database
maintenance must use the established test database lifecycle.

Never disable database triggers to remove these fixtures.

## Isolation

Identity role permissions are temporarily modified and restored.
Do not run other suites against the same databases concurrently.

The network proxy listens on a dynamically assigned loopback port.
It forwards real Identity requests and supports controlled
authentication-context timeout injection.

## Limitations

The mutation suite is a sequential lifecycle scenario.

Later assertions depend on successful completion of earlier
lifecycle transitions.

The fixture bootstrap creates its initial published version
through the existing database test helper.

The subsequent cloning, review, approval, publication and
archive operations execute through real HTTP APIs.

Independently signed invalid JWT claims and concurrent
cross-service authorization changes are outside this suite.

## Rate-Limit Isolation

Each cross-service suite receives a unique Identity
rate-limit namespace.

This prevents rate-limit counters from previous suites
or previous executions from affecting authentication setup.

The production rate-limit policies remain enabled.

Identity test Redis connections must use a loopback
address and Redis database 1.

The runner does not execute FLUSHDB or FLUSHALL.
