# Engineering Standards

These standards keep the codebase consistent, safe, and easy to maintain.

## Type safety & build discipline

- Run `npm run typecheck` in CI and before larger refactors.
- Keep `"strict": true` in `tsconfig.json`.
- Avoid `any` and `ts-ignore` unless explicitly justified in a comment.

## Formatting & linting

- Prettier is the formatter of record: use `npm run format` or let `lint-staged` handle it.
- ESLint enforces import order (`simple-import-sort`) and unused exports (`import/no-unused-modules`) for `src/components`, `src/hooks`, and `src/app` (Next.js route exports are exempt). It does not check `src/lib`.
- Avoid server-only imports in client components: no `next/headers` or `next-auth` in `src/components` and `src/hooks`. The one exception is the server component `src/components/app-shell.tsx`.

## App Router boundaries and CSP

- Keep `cacheComponents` disabled while HTML uses per-request CSP nonces.
- `src/app/layout.tsx` must await `connection()` so framework scripts receive the request nonce.
- Keep session/user data in `src/components/app-shell.tsx`, inside the layout's streaming `<Suspense>` boundary.

## Caching & content rendering

- Lesson content caching layers:
  - In-memory cache (per server instance; the only layer in local and test).
  - Redis cache (shared in preview/production).
  - CDN cache for `/api/lesson-content` (s-maxage + SWR).
- Cache public roadmap metadata with `unstable_cache`; keep request APIs and user data outside cached helpers.
- When lesson content is updated, prefer explicit invalidation (version bump or key rotation).

## API and security conventions

- Validate request payloads with Zod.
- Enforce request size limits and rate limiting in public endpoints.
- Use `errorResponse` for consistent error shapes and log with `createRequestLogger`.
- Keep SSRF allowlists tight (Google Docs only).

## Security operations

- Maintainers must enable MFA on GitHub and keep recovery methods updated.
- Restrict write access; review collaborator access regularly.
- Require one approving review on `main` through repository rulesets. The rulesets don't require that review to come from a code owner; `CODEOWNERS` only controls who is asked for a review automatically.
- Enable GitHub security features: private vulnerability reporting, Dependabot alerts, and secret scanning with push protection. Renovate, not Dependabot, opens dependency and security update PRs (see [Dependency updates](dependency-updates.md)).
- Keep automated security checks in CI (CodeQL, dependency review) and update configs as risks evolve.
- Review new dependency licenses and adjust dependency-review allow/deny lists as needed.
- Keep security docs current: `SECURITY.md` and any repo-level security guidelines.

## Testing expectations

- Unit tests for pure logic and components.
- Integration tests for API/DB boundaries.
- E2E tests for critical user flows.
- No real network/OAuth calls in tests; use mocks or Playwright routing.

## Documentation

- Keep architectural rules in `docs/architecture.md`.
- Update `docs/implementation-plan.md` checklists as phases complete.
- Add or update docs when changing system behavior (caching, auth, logging).
