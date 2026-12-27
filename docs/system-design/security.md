# Security and Abuse Prevention

## What it is

Security controls focus on preventing common web-app risks: CSRF, SSRF, XSS,
rate-limit abuse, and leaking sensitive data in logs.

## Why it exists

- The app is public and must defend against automated abuse.
- Lesson HTML is external content and must be sanitized.
- Logging must avoid leaking PII.

## Protections in place

### Request guard (CSRF protection)

State-changing routes enforce:

- JSON-only content type
- Origin/Referer allowlist: the request's own origin, `NEXTAUTH_URL`,
  `NEXT_PUBLIC_SITE_URL`, and `VERCEL_URL`

Where it lives:

- [`src/lib/request-guard.ts`](../../src/lib/request-guard.ts)

### Request validation

API routes limit the size of JSON bodies (16 KB by default) and validate them with
Zod before using them.

Where it lives:

- [`src/lib/api-helpers.ts`](../../src/lib/api-helpers.ts)

### Content Security Policy and headers

Each HTML response gets a Content Security Policy with a fresh nonce, so only the
app's own scripts and the Google tag can run. Other security headers are set for all
routes. See the [app shell architecture](../architecture.md) for why pages render per
request.

Where it lives:

- CSP: [`src/proxy.ts`](../../src/proxy.ts)
- Other headers: [`next.config.ts`](../../next.config.ts)

### Rate limiting

Upstash rate limiting is enabled in preview/production with per-bucket limits.
Signed-in requests are counted per user and anonymous requests per IP address; if the
IP is missing, a warning is logged.

| Bucket          | Requests per minute |
| --------------- | ------------------- |
| Client errors   | 30                  |
| Focus reads     | 60                  |
| Focus writes    | 30                  |
| Progress reads  | 60                  |
| Progress writes | 30                  |
| Progress merges | 10                  |
| Lesson content  | 30                  |

Where it lives:

- [`src/lib/rate-limit.ts`](../../src/lib/rate-limit.ts)

### Lesson fetch allowlist (SSRF mitigation)

Lesson HTML can only be fetched from allowlisted Google Doc hosts, including
redirect validation.

Where it lives:

- [`src/lib/lesson-content/fetch.ts`](../../src/lib/lesson-content/fetch.ts)

### HTML sanitization (XSS prevention)

Sanitization removes unsafe tags and attributes before rendering lesson HTML.

Where it lives:

- [`src/lib/lesson-content/sanitize.ts`](../../src/lib/lesson-content/sanitize.ts)

### Client error scrubbing (PII protection)

Client errors are scrubbed server-side before logging to avoid leaking PII
(e.g., URL query params, full user agent strings).

Where it lives:

- [`src/app/api/client-error/route.ts`](../../src/app/api/client-error/route.ts)
- [`src/lib/client-error-scrub.ts`](../../src/lib/client-error-scrub.ts)

### Session revocation

JWTs carry the user's `sessionVersion`. Incrementing the stored value signs that user
out everywhere without session tables. This is a manual database change; the app has
no button for it.

Where it lives:

- [`src/lib/auth.ts`](../../src/lib/auth.ts)
- [`src/lib/auth-user.ts`](../../src/lib/auth-user.ts)

## Tradeoffs and constraints

- CSRF protection depends on a tight origin allowlist.
- Lesson images still load from allowlisted Google hosts; if you need to avoid
  any third-party image requests, add an image proxy.

## Related docs

- [Auth and identity](./auth.md)
- [Content pipeline](./content-pipeline.md)
- [Observability](./observability.md)
