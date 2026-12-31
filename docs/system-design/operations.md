# Operations, Environments, and Tooling

## What it is

This document covers the operational scaffolding: environment setup, scripts,
pre-commit hooks, and CI entry points.

## Why it exists

- Keeps developer onboarding consistent.
- Prevents regressions with automated linting and typechecks.
- Ensures CI behaves like local development.

## Environments

The app distinguishes between local, preview, test, and production. Secrets are
read from `.env.local` or `.env.preview` during setup.

Where it lives:

- Environment helpers: [`src/lib/env.ts`](../../src/lib/env.ts)
- Environment docs: [`docs/environments.md`](../environments.md)

## Scripts and tooling

- Typecheck wrapper (ensures Prisma client exists):
  [`scripts/typecheck.sh`](../../scripts/typecheck.sh)
- Postinstall hooks: [`scripts/postinstall.sh`](../../scripts/postinstall.sh)
- Pre-commit hook: [`.husky/pre-commit`](../../.husky/pre-commit)
- Command catalog: [`package.json`](../../package.json)

## CI entry points

Workflows live in [`.github/workflows`](../../.github/workflows).

| Workflow                              | What it runs                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------- |
| `ci.yml`, `unit` job                  | `npm run typecheck`, `npm run lint`, `npm run test:coverage`                    |
| `ci.yml`, `integration` job           | Start, migrate, and seed Postgres, then `npm run test:integration`              |
| `e2e.yml`                             | `npm run build`, `npm run test:e2e`, `npm run test:e2e:recruiting`              |
| `a11y.yml`                            | `npm run test:a11y`, `npm run test:a11y:recruiting`                             |
| `codeql.yml`, `dependency-review.yml` | Security scanning and dependency license checks                                 |
| `version.yml`                         | Tags and releases each push to `main`                                           |
| `repository-email-notifications.yml`  | Emails the owner about merged Renovate PRs and CI problems                      |
| `*-major-compatibility.yml`           | Weekly checks for whether held-back npm, ESLint, and TypeScript majors work yet |

Jobs that need a database start it with
[`scripts/start-ci-postgres.sh`](../../scripts/start-ci-postgres.sh) instead of a
GitHub Actions service container, which can only pull from one registry. The script
pulls the official Postgres image from ECR Public, falls back to Docker Hub, and
retries both before failing. It then starts
[`docker/docker-compose.test.yml`](../../docker/docker-compose.test.yml), the same
database the local helpers use, on port 5432 and waits until it is ready.

To run the database-backed suites locally, use the helpers that start a test database
for you: `npm run test:integration:local`, `npm run test:e2e:local`, or
`npm run test:all:local`. The pre-commit hook runs `lint-staged` and
`npm run typecheck`.

## Release versions

`npm run build` wraps `next build` with `scripts/with-build-version.mjs`. The
wrapper computes a date-based deploy version (`YYYY.MM.DD.<short-sha>`) and
passes it into Next.js as the build id and `NEXT_PUBLIC_APP_VERSION`.

On every push to `main`, `.github/workflows/version.yml` creates the matching
Git tag and GitHub release (`vYYYY.MM.DD.<short-sha>`). Deployed versions can be
checked with the `X-App-Version` response header or `GET /api/version`. These report
`dev` when a build bypasses `npm run build`; see
[Deployment versioning](../environments.md#deployment-versioning) for the current
production status.

## Related docs

- [Testing strategy](./testing.md)
- [Engineering standards](../engineering-standards.md)
- [Dependency updates](../dependency-updates.md)
- [Implementation plan](../implementation-plan.md)
