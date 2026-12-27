# Agent Guide

## Purpose

This file provides meta-context for coding agents working in this repo.

## Project snapshot

- Product: Tech Career Readiness, a self-paced learning app for students.
- Stack: Next.js (App Router) + TypeScript + Prisma + Postgres + NextAuth, with
  Upstash Redis for rate limiting and the shared lesson cache. Hosted on Vercel.
- Key docs: `README.md`, `docs/implementation-plan.md`,
  `docs/testing-strategy.md`, `docs/codex-instructions.md`,
  `docs/engineering-standards.md`, `docs/architecture.md`, `docs/environments.md`.

## Workflow expectations for agents

- Follow `docs/implementation-plan.md` in order and update its checklist.
- Create a new feature branch per request (e.g., `feature/<scope>` or
  `chore/<scope>`) unless told to work on `main`.
- Commit after each phase; run a pre-commit review for bugs/edge cases/cleanup.
- Add/update tests for features or bugfixes; avoid real network/OAuth in tests.
- State which tests were run or why they were not run.
- Update the matching doc when behavior changes (see `docs/system-design/README.md`).
- Use the installed Context7 MCP for up-to-date docs for all deps and packages.

## Key paths

- App routes and pages: `src/app`
- Shared UI: `src/components`
- Client hooks: `src/hooks`
- Server/lib logic: `src/lib`
- Request proxy (request IDs, CSP nonce): `src/proxy.ts`
- Prisma schema, migrations, and seed: `prisma/`
- Unit tests: `src/**/__tests__`, `scripts/__tests__`, `prisma/__tests__`
- Integration tests: `src/**/*.integration.test.ts`
- End-to-end tests: `e2e/`
- Setup, CI, and maintenance scripts: `scripts/`
- Tool config (ESLint, Vitest, Playwright, pa11y): `tooling/`

## Setup (local)

Requires Node.js 26, npm 11.9 or newer (below 12), and Docker.

```bash
npm install
npm run dev:local
```

## Testing

```bash
npm run typecheck
npm run lint
npm run test:unit              # one run; `npm run test` stays in watch mode
npm run test:integration:local # needs Docker
npm run test:e2e:local         # needs Docker and Playwright browsers
npm run test:a11y              # needs Docker
```

## Environment variables

- `APP_ENV` (`local`, `preview`, `production`, `test`) selects auth, rate limiting,
  and caching behavior.
- `DATABASE_URL` (required for Prisma)
- `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (Auth.js; Google is
  not used in local or test)
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (required in preview and
  production)
- Full list: `docs/environments.md`
