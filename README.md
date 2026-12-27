[![E2E](https://github.com/vgavriel/tech-career-readiness/actions/workflows/e2e.yml/badge.svg?branch=main)](https://github.com/vgavriel/tech-career-readiness/actions/workflows/e2e.yml)
[![A11y (WCAG AAA)](https://github.com/vgavriel/tech-career-readiness/actions/workflows/a11y.yml/badge.svg?branch=main)](https://github.com/vgavriel/tech-career-readiness/actions/workflows/a11y.yml)

# Tech Career Readiness

Tech Career Readiness is a self-paced learning app built for Brown University students.
The app itself is intentionally simple; the **engineering scaffolding** around
it is not. This repo is viewable for students who want to see how production
systems are designed and why those choices matter. This app was created with
GPT-5.2-Codex.

Each document explains **what a system does**, **why it exists**, and
**where the code lives**.

## Start here (student-friendly)

- [System design guide](docs/system-design/README.md)
- [Architecture overview](docs/architecture.md)
- [Environments and environment variables](docs/environments.md)
- [Implementation plan](docs/implementation-plan.md)
- [OpenAI Codex playbook (prompts + checkpoints)](docs/codex-playbook/README.md)

## System design map

These docs are intentionally thorough and cross-linked:

- [Auth and identity](docs/system-design/auth.md)
- [Data model](docs/system-design/data-model.md)
- [Content pipeline (Google Docs → HTML)](docs/system-design/content-pipeline.md)
- [Caching strategy](docs/system-design/caching.md)
- [Progress tracking and guest merge](docs/system-design/progress.md)
- [Security and abuse prevention](docs/system-design/security.md)
- [Observability and error reporting](docs/system-design/observability.md)
- [Testing strategy and tooling](docs/system-design/testing.md)
- [Frontend UX and accessibility](docs/system-design/frontend-ux.md)
- [Operations, environments, and tooling](docs/system-design/operations.md)
- [Privacy and licensing](docs/system-design/privacy-legal.md)

## Project reference

- [Engineering standards](docs/engineering-standards.md)
- [Testing strategy (coverage and CI details)](docs/testing-strategy.md)
- [Dependency updates (Renovate policy)](docs/dependency-updates.md)
- [Curriculum plan](docs/curriculum-plan.md)
- [Changelog](CHANGELOG.md)
- [Security policy](SECURITY.md)
- [Guide for coding agents](AGENTS.md)

## Quickstart

You need Node.js 26, npm 11.9 or newer (but below 12), and Docker for the local
database and tests. `package.json` lists the supported versions under `engines`.

### Local (recommended)

```bash
npm install
npm run dev:local
```

This uses a tmpfs-backed Postgres container, dev credentials auth, and no-op
rate limiting. It will create `.env.local` from `.env.example` if needed. The app
runs at `http://localhost:3000`. Lesson pages still load their content from
published Google Docs, so they need an internet connection.

### Preview-like (real services)

```bash
npm install
npm run env:preview
# fill in .env.preview
npm run dev:preview:setup # migrate and seed the preview database
npm run dev:preview
```

See [Environments](docs/environments.md) for the full workflow.

## Environment variables

- `APP_ENV` controls behavior (`local`, `preview`, `production`, `test`).
- Local dev uses `.env.local` (auto-loaded by Next.js).
- Preview dev uses `.env.preview` (loaded by `npm run dev:preview`).
- Only commit `.env.example` and `.env.preview.example`.
- Never commit real secrets.

Additional configuration:

- `ADMIN_EMAILS` (comma-separated) to bootstrap admin access in local/preview/test.
- `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` for rate limiting and the
  shared lesson cache. Required in preview and production.
- `MAX_JSON_BODY_BYTES` (optional) for JSON payload limits.
- `GOOGLE_ANALYTICS_ENABLED=false` (optional) turns Google Analytics off in production.

The [full list](docs/environments.md#environment-variables) covers all of the
app's variables and their defaults.

## Analytics

Page views, lesson views, and link clicks inside lessons go to the Center for
Career Exploration's Google Analytics 4 property, shared with the Career
Exploration Library and tagged with `site_name: "tech-career-readiness"`.
Analytics run only in production and stay off for local development, tests,
Vercel previews, and URLs with `?analytics=off`. See
[Observability](docs/observability.md#google-analytics-ga4) for the events and the
launch checklist.

## Testing

See [Testing strategy](docs/testing-strategy.md) for the full plan, and
[Testing strategy and tooling](docs/system-design/testing.md) for the overview.

Fast checks, no Docker needed:

```bash
npm run typecheck
npm run lint
npm run test:unit
```

Local unit + integration + E2E quickstart (requires Docker):

```bash
npm run test:all:local
```

The test database uses port `5434`, or the first free port from `5435` to `5445` if
that one is busy. Set `TEST_DB_PORT` to choose a port yourself.
