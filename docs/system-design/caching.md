# Caching Strategy

## What it is

The app caches content at multiple layers to reduce DB and network load:

- Lesson HTML cache (memory + Upstash Redis)
- Public roadmap metadata in the Next.js Data Cache
- CDN caching for static assets and the lesson content API
- An in-memory map of Google Doc links to lesson pages

## Why it exists

- Lesson HTML fetch is slow and rate-limited by external hosts.
- Module/lesson metadata is low-churn and should not hit the DB on every request.
- Caching keeps costs low and reduces latency for learners.

## Layer 1: Lesson HTML cache

- In-memory cache per server instance, in every environment.
- Shared Upstash Redis cache in preview and production. Local and test don't use it.
- Entries last one hour. Redis keys include a version
  (`lesson-content:v5:<lesson id>`); raise it when the pipeline's output changes, so
  old HTML isn't served.
- Simultaneous requests for the same uncached lesson share one fetch.
- In local development, `/api/lesson-content?slug=<slug>&bypassCache=1` skips the cache.

Where it lives:

- Cache implementation: [`src/lib/lesson-content/cache.ts`](../../src/lib/lesson-content/cache.ts)
- Pipeline integration: [`src/lib/lesson-content/index.ts`](../../src/lib/lesson-content/index.ts)

## Layer 2: Public metadata cache

Module and lesson metadata use Next.js `unstable_cache` with a one-hour
revalidation interval. This data cache is shared across requests even though
HTML renders dynamically to support per-request CSP nonces. Session/user data
is not cached here. Cache Components and partial prerendering stay disabled;
see the [app shell architecture](../architecture.md).

Where it lives:

- Cached modules loader: [`src/lib/roadmap-modules.ts`](../../src/lib/roadmap-modules.ts)

## Layer 3: CDN cache for the lesson API

In preview and production, `/api/lesson-content` responses are cached with
`s-maxage=3600, stale-while-revalidate=600`. Elsewhere they are sent with `no-store`.
Lesson pages don't use this layer: they render per request and read the lesson HTML
cache directly.

Where it lives:

- API route: [`src/app/api/lesson-content/route.ts`](../../src/app/api/lesson-content/route.ts)

## Doc link map

The pipeline turns Google Doc links into lesson links using a map of doc IDs to
lesson slugs. Each server instance builds it from the database and keeps it in
memory for an hour.

Where it lives:

- [`src/lib/lesson-doc-link-map.ts`](../../src/lib/lesson-doc-link-map.ts)

## Tradeoffs and constraints

- In-memory caches are per-instance and are cleared on deploys or cold starts.
- The shared cache requires Redis credentials, and preview and production fail without them.
- An edit to a Google Doc can take an hour or more to appear, because the memory,
  Redis, and CDN layers each keep their own copy.

## Related docs

- [Content pipeline](./content-pipeline.md)
- [Operations](./operations.md)
- [Observability](./observability.md)
