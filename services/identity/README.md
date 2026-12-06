# VidyaVerse Identity Service

Identity and access management service for the VidyaVerse
learning platform.

## Technology Stack

- NestJS
- TypeScript
- PostgreSQL
- Prisma ORM
- Redis
- Argon2id
- Vitest

## Features

- User registration
- Email verification
- Secure account activation
- Role-based access control
- Distributed rate limiting
- Transactional outbox
- Verification email recovery
- Database health monitoring

## Development

Run from the monorepo root:

    pnpm --filter @vidyaverse/identity dev

## Testing

    pnpm --filter @vidyaverse/identity test
    pnpm --filter @vidyaverse/identity test:integration
    pnpm --filter @vidyaverse/identity test:e2e

## Security

Never commit credentials, encryption keys, access tokens,
or environment-specific secrets.
