# Observability and Error Reporting

## What it is

Observability in this app centers on structured logs, request IDs, and client
error reporting. The goal is to debug production issues quickly without logging
sensitive data.

## Why it exists

- The app is public and needs visibility into failures.
- Client-side errors are invisible to the server unless captured.
- Structured logs enable search and alerting in hosted logs.

## Logging and request IDs

The request proxy gives every page and API request an `x-request-id`, or keeps the one
it arrived with, and returns it on the response.

Where it lives:

- Logger implementation: [`src/lib/logger.ts`](../../src/lib/logger.ts)
- Log constants: [`src/lib/log-constants.ts`](../../src/lib/log-constants.ts)
- Request proxy: [`src/proxy.ts`](../../src/proxy.ts)
- Request ID resolution: [`src/lib/request-id.ts`](../../src/lib/request-id.ts)

## Client error ingestion

Client errors are captured and sent to `/api/client-error`. Payloads are
scrubbed to remove query params and hash user agent strings.

Where it lives:

- Client reporter: [`src/lib/client-error.ts`](../../src/lib/client-error.ts)
- Server route: [`src/app/api/client-error/route.ts`](../../src/app/api/client-error/route.ts)
- Scrubber: [`src/lib/client-error-scrub.ts`](../../src/lib/client-error-scrub.ts)

## Usage analytics

Vercel Analytics and Speed Insights record page views and performance in preview and
production. Google Analytics 4 records lesson views, link clicks, and completions in
production only. The [Observability reference](../observability.md) lists the events
and settings.

## Related docs

- [Observability reference](../observability.md)
- [Security](./security.md)
- [Testing strategy](./testing.md)
- [Observability plan](../observability-plan.md)
