# Testing Strategy

## Goals

- High confidence that core user flows work end-to-end.
- Fast feedback from unit and integration tests.
- Low flake rates by eliminating real network calls and nondeterminism.

## Test pyramid and tooling

- Unit tests (majority): Vitest + @testing-library/react + jsdom.
- Integration tests: Vitest + Prisma against a test database, with `fetch` stubbed or
  lesson HTML mocked.
- End-to-end tests: Playwright against a built Next.js server.

## Test environments and data

- Use a dedicated test database and never reuse dev/prod data.
- If you use `.env.test`, include:
  - `APP_ENV=test`
  - `DATABASE_URL` pointing to the test database.
  - `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` as dummy values.
- Migrate and seed once per test run. Each integration test first deletes progress,
  progress events, and users, and test files run one at a time.
- Prefer fixtures and data builders over inline data to keep tests readable.

## Unit tests (fast, deterministic)

Target pure logic and UI rendering without hitting the DB or network.

- `src/lib/*`: env validation helpers, slug resolution, progress calculations.
- `src/components/*`: render states and interactions (e.g., signed-in vs signed-out header).
- Content extraction, sanitization, and caching logic.
- Slug aliases: old lesson slugs resolve to the current slug, and unknown ones return 404.

## Integration tests (API + DB)

Verify route handlers, DB access, and caching behavior with real data.

- Lesson content route:
  - fetch publishedUrl HTML through a stubbed `fetch`
  - sanitize output
  - cache hit/miss behavior and TTL handling
- Progress routes:
  - mark complete/incomplete
  - enforce unique `(userId, lessonId)`
  - merge guest progress on sign-in
- Focus route:
  - save, read, and clear a user's focus

## End-to-end tests (critical flows)

Run against the built app with a seeded test DB.

The `startup` project runs first and gates every browser project. Within a
30-second test budget, it checks home and lesson documents for CSP-authorized
inline scripts, fresh nonces on repeated requests, browser errors, and working
theme controls. A bootstrap/hydration failure stops the run with a diagnostic
trace instead of cascading into dozens of interaction timeouts. Run only this
check with `npm run test:e2e -- --project=startup` after building and seeding.

- Public browsing:
  - landing -> roadmap -> lesson page
  - lesson content renders without auth
- Auth + progress:
  - test auth provider (no real Google OAuth)
  - mark lesson complete, persist, and show progress percent
  - "Continue where you left off" navigates to next incomplete lesson
- Guest progress:
  - toggle progress while logged out (localStorage)
  - sign in and verify merge behavior
- Error handling:
  - unknown lesson slug shows 404
  - upstream content failure shows a friendly error state

## Mobile lesson layout regressions

`e2e/lesson-layout.spec.ts` runs in desktop Chromium and iPhone SE/15 WebKit
projects. It uses the real roadmap content and the existing mocked content for
the next lesson, with no Google Docs or OAuth requests.

- Measure the lesson pane against the visible viewport and reject extra scroll
  space in its ancestors or horizontal overflow.
- Scroll only the lesson pane to the end, then require the final paragraph and
  Next action to be fully visible with no large empty area below them.
- Tap Next by screen coordinates on mobile so Playwright cannot hide a scroll
  trap by automatically scrolling a locator into view. Verify navigation to the
  next lesson and its initial heading position.
- Measure list marker gutters and text bounds in light and dark themes.
- Scope content queries to the visible main region and wait for the content to
  render before measuring lists; hidden streaming fragments have no text bounds.
- Shrink/restore the viewport and rotate between portrait and landscape; verify
  Next and the navigator remain reachable after layout settles.
- Wait for the lesson shell to match the requested viewport before scrolling.
  Retry scrolling together with its measurements when layout changes; keep inner
  assertion waits shorter than the retry budget so they cannot prevent another
  scroll attempt.
- Save end-of-lesson/list screenshots, plus screenshots and traces on failure.
  These are review artifacts; geometry assertions provide the automated checks.

Run the focused suite locally (Docker is required for the test database):

```bash
PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=mac15-arm64 \
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers \
npm run test:e2e:local -- e2e/lesson-layout.spec.ts
```

The local helper installs Chromium and WebKit when either is missing. The E2E
workflow runs these checks on every PR targeting main, as well as main pushes.
WebKit uses the same production build as Chromium. Local servers with `APP_ENV=test`
permit HTTP assets; deployed production and preview builds retain CSP upgrades to HTTPS.

Device emulation does not reproduce the iOS Chrome toolbar, on-screen keyboard,
or native momentum/rubber-band scrolling. Before release, also check Chrome on
a physical iPhone: scroll a long lesson to its end, tap Next, rotate the phone,
and repeat with browser controls expanded and collapsed. Viewport resizing is
an automated approximation of changing available space, not a real toolbar test.

## Lesson heading navigation regressions

`e2e/lesson-heading-links.spec.ts` checks both course/job map routes in desktop
Chromium and iPhone SE/15 WebKit. The shared mock content includes the reported
Google Docs heading IDs and long sections so a broken jump cannot pass simply
because the heading was already visible. Checks cover keyboard activation, touch,
repeated clicks without a reload, saved deep links, reloads, Back/Forward, and
references to the other lesson. Assertions require the entire heading to be
visible near the reader's top while the document itself remains unscrolled.

Scope heading ID queries to the accessible main region. React can retain a
hidden streamed copy of lesson content outside the reader, so document-wide ID
queries can match both copies. A regression case deliberately retains hidden
duplicate content for each map and verifies the reader's heading and section
navigation without relaxing the viewport or scroll-position assertions.

Before activating heading links on mobile, wait for the reader's "Open navigator"
control as well as the enabled theme button. The header can hydrate while the
reader still has its desktop columns; its later mobile collapse can move a link
during a click. Cross-lesson navigation also runs with JavaScript delivery held
until the server-rendered link is visible, then released before waiting for the
reader. These checks use UI readiness rather than sleeps or click retries.

Component tests also cover delayed content insertion, client-side route changes,
encoded fragments, missing targets, external links, and modified clicks. These
tests use fixtures and mocks and make no Google Docs or OAuth requests.

## Recruiting timeline regressions

The ordinary E2E suite uses generic lesson HTML and cannot exercise the timeline
enhancement. `npm run test:e2e:recruiting` uses a separate Playwright configuration
and server run with the actual recruiting document fixture as
`LESSON_CONTENT_MOCK_HTML`. The fixture adds introductory guidance and a standalone
image to guard against silent content loss. Playwright fulfills the image request
locally; tests never fetch it or the document from Google.

The E2E workflow runs this suite after the normal suite, against the same built app
and seeded test database. The startup/CSP gate remains enabled. Desktop Chromium
and iPhone SE/15 WebKit cover source additions, keyboard season selection, the
current marker, one-click Back to now, source-heading navigation, actual browser
Back/Forward, resource geometry in both themes, and horizontal overflow. Unit
tests cover unsupported structures falling back to the complete source document.

To run with an isolated local test database:

```bash
PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=mac15-arm64 \
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers \
bash scripts/with-e2e-db.sh npm run test:e2e:recruiting
```

Use `PLAYWRIGHT_PORT` when the default port 3001 is occupied. The suite is excluded
from the generic configuration to prevent accidental testing of the fallback view.

## Lesson typography regressions

`e2e/lesson-typography.spec.ts` exercises the real lesson reader with deterministic
mock content in desktop Chromium, iPhone SE/15 WebKit, and iPad Mini WebKit at
768×1024 (portrait) and 1024×768 (landscape), in both themes. It checks
that H1–H3 decrease in size and section spacing, all heading levels render bold
without imported bold spans, and headings sit closer to the content they introduce.
Fixtures cover paragraphs, ordered/unordered lists, blockquotes, tables, consecutive
headings, and a long mobile heading. Checks also cover first-heading spacing with
and without a Google Docs wrapper, horizontal overflow, keyboard focus, and lesson
navigation. Table checks use the row groupings Google Docs exports, so the header
stays separated from the content in both the table and stacked phone layouts.
Screenshots document the rendered hierarchy; geometry assertions
provide the regression checks without platform-specific image baselines.

The iPad projects also run lesson layout and heading-link regressions. Rotation
crosses the reader's 960px sidebar breakpoint, checking both the overlay navigator
and persistent sidebar, visible Next actions, and scroll containment. Readiness
checks use viewport width rather than the device's `isMobile` flag, because tablets
can use either layout. Progress-flow tests identify the page title by name so H1
headings inside lesson content cannot make the title locator ambiguous.

## Accessibility checks (automated)

- Use pa11y-ci with WCAG AAA standard for key routes.
- Run locally with `npm run test:a11y:local` (server already running) or `npm run test:a11y` (build + start).
- CI runs `npm run test:a11y` against a seeded test database with mock lesson content.
- It then runs `npm run test:a11y:recruiting` on a separate server with the actual sanitized recruiting document fixture. This adds 36 checks: current season, all six selected seasons, a saved source heading, and Back to now, each in light/dark themes at desktop (1280px) and mobile (390px) widths. Every case waits for the hydrated calendar so generic HTML or the source fallback cannot silently bypass the interactive reader.
- The recruiting run uses the same WCAG AAA rules without new exclusions. CI reuses the production build with `A11Y_SKIP_BUILD=1` and uses port 3002 to isolate its fixture from the generic server. Run locally with `PORT=3002 npm run test:a11y:recruiting`; omit `A11Y_SKIP_BUILD` to build first. `A11Y_LESSON_FIXTURE` and `PA11Y_CONFIG` select the fixture and audit configuration in the shared runner.
- The accessibility workflow sets `PUPPETEER_SKIP_DOWNLOAD=true` during `npm ci` because `scripts/run-a11y-ci.sh` selects the runner's installed Chrome. This avoids an unused browser download failing before the audit starts; local installs keep Puppeteer's default download behavior.
- An npm override makes `pa11y-ci` use the directly declared `pa11y` version. The unit suite checks installed module resolution so a Pa11y upgrade cannot pass by auditing with an older nested copy.
- `npm run test:a11y` will auto-start the Dockerized test DB if `DATABASE_URL` is missing or unreachable (set `A11Y_SKIP_TEST_DB=1` to skip).

## Flake prevention checklist

- Do not hit real OAuth or external content URLs in tests.
- Mock all network calls with Vitest mocks or Playwright routing.
- Use `LESSON_CONTENT_MOCK_HTML` to bypass publishedUrl fetches in test runs.
- Fix time with `TZ=UTC` and fake timers when needed.
- Use role- and label-based queries instead of fragile selectors.
- Avoid arbitrary sleeps; rely on Playwright/Vitest auto-waits.
- Poll a position or size after an action changes the layout. `boundingBox()` reads it once,
  and with reduced motion WebKit can report the old layout until the next frame.
- Keep lesson navigation within one document to exercise the router cache. For
  delayed navigation, hold target requests (including prefetches) before loading
  the source page, wait for the navigator to hydrate, and assert no document reload.
- Keep seed data deterministic and stable across runs.

## Local integration + E2E quickstart

Requires Docker for the ephemeral Postgres test database.

```bash
npm run test:integration:local
```

```bash
npm run test:e2e:local
```

The E2E helper migrates and seeds the test database, builds the app with the test
environment, then runs Playwright against `next start`. Playwright starts a fresh
server on port `3001` and fails if that port is occupied; use `PLAYWRIGHT_PORT` to
choose another port. It does not reuse a development server, whose Fast Refresh
reloads can interrupt navigation tests.

When managing the test database yourself, run `npm run build` before
`npm run test:e2e`. Use the same test environment for both commands, including
`APP_ENV=test`, the mock lesson content, dummy auth credentials, and
`NEXTAUTH_URL` / `NEXT_PUBLIC_SITE_URL` matching the Playwright base URL. CI runs
the build as a separate step after seeding so build failures appear separately
from browser-test failures.

Use `KEEP_TEST_DB=1` to keep the container running after the command finishes.
`npm run test:integration` expects `DATABASE_URL` to be set (CI uses this).
The test database uses port `5434`, or the first free port from `5435` to `5445` if that
one is busy. If you set `TEST_DB_PORT` yourself, that port must be free.

## CI execution

- See [Dependency updates](dependency-updates.md) for the auto-merge policy and the CI coverage required for development-tool majors.
- `typecheck`, `lint`, and `test:coverage` (unit tests with coverage) on every PR.
- `test:integration` on every PR.
- The database-backed jobs start Postgres with `scripts/start-ci-postgres.sh`, which falls back to a second registry when the first refuses the pull (see [Operations](system-design/operations.md#ci-entry-points)).
- `test:e2e` on every PR targeting main and every main push, with manual runs available.
- `test:e2e:recruiting` after `test:e2e`, and `test:a11y:recruiting` after `test:a11y`.
- `test:a11y` on every Renovate PR, on the automated ESLint upgrade PR, on main, and through manual workflow dispatch.
- Unit coverage must stay at or above 90% of statements and lines, 75% of branches, and
  95% of functions (`tooling/vitest.config.ts`).
