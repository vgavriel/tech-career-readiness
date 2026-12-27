# Progress Tracking and Guest Merge

## What it is

Progress is tracked for both anonymous and authenticated users.

- Anonymous progress lives in localStorage.
- Authenticated progress is stored in the database.
- On sign-in, guest progress is merged into the user's account automatically.

## Why it exists

- Keeps the product usable without forcing login.
- Preserves progress across devices after sign-in.
- Enables "continue where you left off" UX.

## How it works

1. UI reads progress from the `ProgressProvider`.
2. When unauthenticated, progress is read/written from localStorage.
3. When authenticated, progress is read/written via `/api/progress`.
4. If guest progress exists at sign-in, the app sends it to `/api/progress/merge`
   without asking. The browser's copy is cleared only after the merge succeeds.

## Where it lives (code)

- Client-side state management:
  [`src/components/progress-provider.tsx`](../../src/components/progress-provider.tsx)
- Guest storage utilities:
  [`src/lib/guest-progress.ts`](../../src/lib/guest-progress.ts)
- Progress API:
  [`src/app/api/progress/route.ts`](../../src/app/api/progress/route.ts)
- Merge API:
  [`src/app/api/progress/merge/route.ts`](../../src/app/api/progress/merge/route.ts)
- Progress events and types:
  [`prisma/schema.prisma`](../../prisma/schema.prisma)

## Tradeoffs and constraints

- Guest progress is per-browser and can be cleared by the user.
- The merge is tried once per page load. If it fails, the guest copy stays in the
  browser and the next page load tries again.
- One merge accepts up to 200 lessons and 32 KB of JSON.
- Merged lessons get the merge time as their completion time, because guest progress
  doesn't record one.

## Related docs

- [Auth and identity](./auth.md)
- [Data model](./data-model.md)
- [Frontend UX](./frontend-ux.md)
