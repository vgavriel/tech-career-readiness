# Frontend UX and Accessibility

## What it is

The UI is built with TailwindCSS and a component-driven approach. It emphasizes
readability, responsive layouts, and focus management for key interactions.

## Why it exists

- Students consume lessons on mobile and desktop.
- Focus selection and progress updates must be easy to reach and understand.
- Accessibility (keyboard, focus, labels) is part of the product definition.

## WCAG accessibility explainer

We run automated tests to check for **WCAG AAA** conformance. If you're new to accessibility,
this explainer is a good starting point:
https://www.w3.org/WAI/WCAG21/Understanding/conformance

## Key UI systems

### Focus menu and picker

The focus system allows learners to filter content by priority. A focus shows only
its modules, in the usual course order. For signed-in users the choice is saved to
their account. A guest's choice lasts until the page reloads. The header menu is
hidden on the home page, which has its own picker.

Where it lives:

- Focus menu: [`src/components/focus-menu.tsx`](../../src/components/focus-menu.tsx)
- Focus picker: [`src/components/focus-picker.tsx`](../../src/components/focus-picker.tsx)
- Focus state: [`src/components/focus-provider.tsx`](../../src/components/focus-provider.tsx)
- Focus options: [`src/lib/focus-options.ts`](../../src/lib/focus-options.ts)

### Lesson reader layout

The lesson page has a module navigator beside the lesson content. Each is one card
placed directly on the page background, with their top edges level.

- The navigator card holds the progress totals, the list of modules, and the sync
  note. Only the module list scrolls. Module and lesson checks share one column.
- The lesson card holds the title, the progress button, and the lesson body, with a
  line between the title and the body.
- On wide screens the navigator takes 20–34% of the width and can be resized by mouse
  or keyboard. A button in its title row collapses it.
- While collapsed, the lesson card takes the full width and holds the button that
  reopens the navigator (`NavigatorExpandButton`). Once that button scrolls out of
  view, a small tab at the card's left edge does the same.
- On wide screens the navigator stays closed or open, at the same width, in the next
  lesson and on the next visit. The choice is a browser-only cookie (`tcr-navigator`),
  so the server can send the page already laid out; it isn't tied to an account.
- At 960px and below, the navigator opens as an overlay from an "Open navigator"
  button. While closed it is hidden and can't receive focus.
- The lesson content and the Next button scroll together inside the reader.

Where it lives:

- Layout: [`src/components/navigator-layout.tsx`](../../src/components/navigator-layout.tsx)
- Navigator: [`src/components/lesson-navigator.tsx`](../../src/components/lesson-navigator.tsx)
- Saved navigator state: [`src/lib/navigator-state.ts`](../../src/lib/navigator-state.ts)
- Browser coverage: [`e2e/lesson-layout.spec.ts`](../../e2e/lesson-layout.spec.ts)

### Lesson heading hierarchy

The lesson page title uses the display typeface at 24px below 768px, 30px from
768px, and 36px from 1024px, using rem-based type utilities.

The reader owns heading typography so exported Google Docs formatting cannot
leave an otherwise valid heading unbolded. H1–H3 share the body typeface and use
20/18/17px sizes, with 32/28/24px before each new section at the default root size.
H1 keeps 10px before its following content; H2–H6 keep 8px. H4–H6 remain bold at
16px with 20px before them. Values use rem units and apply at all viewport widths.

These gaps apply to paragraphs, lists, tables, and other following blocks.
Consecutive headings use a compact 12px gap. The first heading has no extra top
margin, including when Google Docs leaves a wrapper around the content. Heading
IDs and levels remain intact for accessibility and saved lesson links.

- Styles: [`src/app/globals.css`](../../src/app/globals.css)
- Browser coverage: [`e2e/lesson-typography.spec.ts`](../../e2e/lesson-typography.spec.ts)

### Responsive lesson tables

Lesson content includes tables that are reflowed into stacked cards at 640px and
below.

Where it lives:

- Global styles: [`src/app/globals.css`](../../src/app/globals.css)

### Header navigation

From 1280px wide, the header shows every link, including Privacy and sign-in. Below
that, the site title, theme button, and Menu button stay visible and everything else
moves into the menu.

Where it lives:

- Header: [`src/components/site-header.tsx`](../../src/components/site-header.tsx)

### Browser theme preference

The round header button shows a moon in light mode and a sun in dark mode,
indicating the mode it switches to. It remains visible alongside the mobile menu.
Light is the default. The preference is stored only in `localStorage` under
`tcr-theme`; signing in or out does not change it, and no database field or API
request is involved. Other tabs in the same browser respond to storage changes.
When storage is blocked, switching still works for the current visit.

The root layout applies the stored theme before first paint using a small static
script. The proxy permits its exact SHA-256 hash under the existing CSP, so the
script needs no nonce and arbitrary inline scripts stay blocked. Shared CSS
variables style both themes, including native controls and focus indicators.
The button waits for hydration before becoming interactive. Header sign-in and
sign-out actions also wait for auth-provider readiness so early clicks are not
lost while an authenticated page loads.

The global error document imports the same styles and pre-paint script because
it replaces the root layout. On client-side failures it captures the applied
theme before React removes the old document attributes, then restores it before
paint. Both documents use the same initializer so the choice also survives
error recovery, including when it could not be saved to browser storage.
Unchecked lesson completion controls use a dedicated `--control-outline` token
with at least 3:1 contrast against both ordinary and selected lesson rows in
either theme. Decorative dividers retain the softer border tokens.

- Toggle: [`src/components/theme-toggle.tsx`](../../src/components/theme-toggle.tsx)
- Preference and initializer: [`src/lib/theme.ts`](../../src/lib/theme.ts)
- Document lifecycle: [`src/components/theme-initializer.tsx`](../../src/components/theme-initializer.tsx)
- Browser coverage: [`e2e/theme.spec.ts`](../../e2e/theme.spec.ts)
- `npm run test:a11y:local` audits the key pages and focus states in both themes.

## Related docs

- [Progress tracking](./progress.md)
- [Content pipeline](./content-pipeline.md)
- [Testing strategy](./testing.md)
