# Environments

This project supports two local workflows:

- Local: tmpfs Postgres, dev auth, no-op rate limiting. No cloud accounts needed.
- Preview: real Neon DB, Google OAuth, Upstash rate limiting.

Both workflows use `APP_ENV` to control behavior. When it isn't set, the app falls
back to `production`, `test`, or `local` based on `NODE_ENV`.
Env files: `.env.local` is auto-loaded by Next.js, `.env.preview` is loaded by
`npm run dev:preview`. This repo does not use `.env`.
Templates: `.env.example` is the local template and `.env.preview.example` is
the preview template.

## Local (APP_ENV=local)

Use this for everyday development and onboarding.

```bash
npm run dev:local
```

What it does:

- Creates `.env.local` if missing (from `.env.example`).
- Forces `APP_ENV=local`.
- Generates a `NEXTAUTH_SECRET` if the file still has the placeholder.
- Starts a tmpfs-backed Postgres container on port `5435`, or on the first free port
  from `5436` to `5445`, and writes that port and `DATABASE_URL` to `.env.local`.
- Runs `prisma migrate deploy`, `prisma generate`, and `prisma db seed`.
- Starts the dev server.

If the dev database container is already running, the script reuses it (and its
port) so you can restart the app without re-creating the DB. The database lives in
memory, so its data is lost when the container stops.

Lesson pages still fetch their content from published Google Docs, so they need an
internet connection. To work offline, set `LESSON_CONTENT_MOCK_HTML` in
`.env.local`; every fetched lesson then shows that HTML. It is ignored in preview
and production.

If you only want to refresh the env file without starting Docker:

```bash
npm run env:local
```

If you want to prep the local DB without starting the server:

```bash
npm run dev:setup
```

Auth, rate limiting, and caching:

- Uses a dev-only credentials provider (no Google OAuth).
- Rate limiting is disabled.
- Lesson HTML is cached in memory only, not in Redis.

## Preview (APP_ENV=preview)

Use this when you need real integrations (Neon, Google OAuth, Upstash).

```bash
npm run env:preview # creates .env.preview and sets APP_ENV=preview
# edit .env.preview with real credentials
npm run dev:preview:setup
npm run dev:preview
```

Requirements:

- `DATABASE_URL` for Neon.
- `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET`.
- `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`.
- `NEXTAUTH_URL` set to the local dev URL (or your deployed preview URL).

Notes:

- `APP_ENV=preview` disables dev auth and requires Google OAuth.
- Preview and production need the Upstash variables: rate limiting and the shared
  lesson cache throw an error at startup without them.
- `npm run dev:preview` will warn if migrations or seed data look out of date.
- Use `npm run dev:preview:setup` to migrate + seed the preview database.

## Tests (APP_ENV=test)

Test runners set `APP_ENV=test` automatically.
Auth uses the dev credentials provider, and lesson content can be mocked with
`LESSON_CONTENT_MOCK_HTML`. See [Testing strategy](testing-strategy.md).

## Environment variables

`src/lib/env.ts` parses these. "Required" means the app or the listed feature fails
without the value.

| Variable                                             | Used for                                                                                      | Required                                |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------- |
| `APP_ENV`                                            | `local`, `preview`, `production`, or `test`                                                   | No; falls back based on `NODE_ENV`      |
| `DATABASE_URL`                                       | Postgres connection string                                                                    | Always                                  |
| `NEXTAUTH_SECRET`                                    | Signing session tokens                                                                        | Always                                  |
| `NEXTAUTH_URL`                                       | Base URL for auth; also an allowed request origin                                             | Everywhere except Vercel                |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`           | Google sign-in                                                                                | Preview and production                  |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limiting and the shared lesson cache                                                     | Preview and production                  |
| `NEXT_PUBLIC_SITE_URL`                               | Extra allowed request origin                                                                  | No                                      |
| `VERCEL_URL`, `VERCEL_ENV`                           | Set by Vercel: an allowed request origin, and turning Google Analytics off in Vercel previews | No                                      |
| `ADMIN_EMAILS`                                       | Comma-separated admin emails in local, preview, and test                                      | No; ignored in production               |
| `DEV_AUTH_EMAIL`, `DEV_AUTH_NAME`                    | The dev sign-in user in local and test                                                        | No                                      |
| `MAX_JSON_BODY_BYTES`                                | JSON request size limit                                                                       | No; default `16384`                     |
| `LESSON_CONTENT_MOCK_HTML`                           | Replaces fetched lesson content in local and test                                             | No                                      |
| `LOG_LEVEL`, `LOG_SAMPLE_RATE`                       | Log verbosity and sampling; see [Observability](observability.md#configuration)               | No                                      |
| `NEXT_PUBLIC_ANALYTICS_ENABLED`                      | Vercel Analytics and Speed Insights                                                           | No; on in preview and production        |
| `GOOGLE_ANALYTICS_ENABLED`                           | `false` turns Google Analytics off in production                                              | No                                      |
| `NEXT_PUBLIC_APP_VERSION`, `APP_VERSION`             | Overrides the computed version                                                                | No; see [below](#deployment-versioning) |

These are read only by scripts and test tools:

| Variable            | Used for                                                                 |
| ------------------- | ------------------------------------------------------------------------ |
| `DEV_DB_PORT`       | Port for the local dev database (default `5435`)                         |
| `TEST_DB_PORT`      | Port for the test database (default `5434`, or a free port up to `5445`) |
| `AUTO_START_DOCKER` | `0` stops the test database scripts from starting Docker for you         |
| `KEEP_TEST_DB`      | `1` keeps the test database container running after the command finishes |
| `PLAYWRIGHT_PORT`   | Port for the E2E server (default `3001`)                                 |
| `A11Y_SKIP_BUILD`   | `1` reuses the existing build for the accessibility audit                |
| `A11Y_SKIP_TEST_DB` | `1` stops the accessibility audit from starting a test database          |

## Deployment versioning

Production builds use a date-based app version in the format
`YYYY.MM.DD.<short-sha>`, for example `2026.05.11.abcdef0`.

The build command runs `scripts/with-build-version.mjs`, which computes the
version from the current commit date and SHA, then exposes it as:

- the Next.js build id,
- the `X-App-Version` response header,
- `NEXT_PUBLIC_APP_VERSION` for client/server code,
- `GET /api/version` for smoke tests and support checks.

The wrapper only applies when the build runs through `npm run build`. A build that
calls `next build` directly has no computed version and reports `dev`.

**Known gap:** on December 27, 2026, the production site still reported `dev`. The
wrapper never produces that value itself, so either the Vercel project's build command
skips `npm run build`, or a version variable there is set to `dev`. Until that is fixed,
don't rely on `X-App-Version` or `/api/version` in production.

Every push to `main` also runs `.github/workflows/version.yml`, which creates
the matching `vYYYY.MM.DD.<short-sha>` Git tag and GitHub release. Local builds
can override the computed value with `NEXT_PUBLIC_APP_VERSION`.
