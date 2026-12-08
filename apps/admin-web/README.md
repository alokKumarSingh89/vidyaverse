# VidyaVerse Admin

Academic administration workspace.

## Development

From the repository root:

    pnpm --filter @vidyaverse/admin-web dev

Open http://localhost:3003.

Identity and Curriculum services must be running.

Copy .env.example to .env.local if required.

## Checks

    pnpm --filter @vidyaverse/admin-web lint
    pnpm --filter @vidyaverse/admin-web typecheck
    pnpm --filter @vidyaverse/admin-web test
    pnpm --filter @vidyaverse/admin-web build

## Security

Never store access tokens or refresh tokens in browser
localStorage or sessionStorage.

Do not commit .env.local.
