# craftyverse-crm-api

This is the BFF API for Craftyverse CRM.

## Environment

Environment variables are loaded from `.env.<NODE_CONFIG_ENV>` first, then `.env`.
Real shell environment variables take precedence over values from dotenv files.

For local development, `pnpm run dev:local` sets `NODE_CONFIG_ENV=local`, so the app
loads `.env.local`.

Example files:

- `.env.local` for local development
- `.env.staging` when `NODE_CONFIG_ENV=staging`
- `.env.production` when `NODE_CONFIG_ENV=production`

Copy `.env.example` to `.env.local` and replace its placeholder values before
starting the server.

## Scripts

- `pnpm run dev:local` starts the local Fastify server on port `3020` by default.
- `pnpm run build` compiles TypeScript into `dist`.
- `pnpm run typecheck` runs TypeScript without emitting files.
- `pnpm test` runs Vitest.
- `pnpm run lint` runs ESLint.
