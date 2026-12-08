# Cross-Service Authentication Tests

## Scope

Verify authentication and authorization between the Identity
and Curriculum services using real HTTP requests.

## Requirements

- Identity test PostgreSQL database
- Curriculum test PostgreSQL database
- Test Redis instance
- Generated Prisma clients
- Applied database migrations
- Seeded authorization and curriculum data
- Built Identity and Curriculum applications

## Execution

Run from the repository root:

    pnpm test:cross-service

## Isolation

The test runner requires test-mode environment files and
loopback PostgreSQL connections to explicitly named test databases.

Identity listens on port 33101.
Curriculum listens on port 33102.

The runner creates a temporary verified Identity user.
Existing role permissions are snapshotted and restored.

Do not execute other test suites against these databases
concurrently. An interrupted or forcibly terminated test run
may require reseeding the test permission catalog.

## Security Coverage

- Real credential verification
- Real JWT issuance
- Public JWKS verification
- JWT signature and payload tampering
- Missing and malformed credentials
- Live permission resolution
- Permission revocation and restoration
- Session logout and revocation
- Account eligibility
- Unauthorized curriculum mutation denial
- Database integrity after denied mutations
- Audit permission enforcement
- Identity service outage handling

## Limitations

Account eligibility tests simulate lifecycle state changes directly
in the test database. They do not replace administrative lifecycle
API tests.

Authorization is checked at request time. These tests do not
establish atomic authorization across independent service databases.

Successful curriculum cloning and publication, trusted actor
attribution, signed invalid-claim tokens, and network timeout
fault injection require additional isolated fixtures.
