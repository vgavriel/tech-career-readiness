# Changelog

All notable changes since 1.0.0.

Since May 2026, every merge to `main` gets a date-based release tag
(`vYYYY.MM.DD.<short-sha>`) and a [GitHub release](https://github.com/vgavriel/tech-career-readiness/releases).
The entries below group the changes that matter to readers and maintainers by month.
Routine dependency updates are left out.

## December 2026

- Placed the lesson and navigator cards directly on the page background, and moved the
  desktop navigator button into its title row (#497).
- Combined the navigator into one panel and the lesson title and body into one card, so
  the two columns line up. Closing the navigator now gives the lesson the full width, with
  the button to reopen it inside the lesson card (#500).
- Kept the navigator closed or open, and its width, when moving to another lesson (#502).
- Held Prisma below version 8 until a planned migration (#496).
- Fixed lesson tables that were missing the line between the header and the content,
  and made row spacing and lines consistent on phones (#503).
- Made CI fall back to a second registry for its Postgres image when the first one is
  rate limited (#504).
- Refreshed the documentation across the project.

## November 2026

- Kept the space between words when a Google Doc puts it in its own link (#425).

## October 2026

- Added Google Analytics, shared with the Career Exploration Library (#412).
- Added an interactive recruiting timeline that opens at the current season (#392),
  with follow-up fixes (#407, #408).
- Matched Google Docs paragraph spacing in lessons (#406).
- Fixed lesson heading sizes, spacing, and boldness (#391).
- Rendered pages per request so the Content Security Policy works with newer Next.js
  versions (#381).

## September 2026

- Added dark mode with a header toggle (#331).
- Fixed lesson scrolling and alignment on phones (#338).
- Fixed links to headings inside lessons (#353).
- Widened automatic merging of dependency updates that pass CI (#333).

## May 2026

- Added date-based release versions, lesson loading states, and better lesson tables
  (#193), with follow-up loading fixes (#203, #204, #205).
- Linked the annotated resume lesson to its original Google Doc (#190).

## February 2026

- Removed unused components and simplified the roadmap logic (#115).

## [1.1.2] - 2026-02-01

- Fixed invalid page markup.

## [1.1.1] - 2026-02-01

- Reactivated the home page buttons shown after finishing the core lessons.
- Adjusted the first lesson's copy.
- Expanded the Codex student playbook.

## [1.1.0] - 2026-01-30

- Added next core lesson CTA flows and completion tracking.
- Refined mobile lesson spacing, navigator alignment, and header spacing.
- Added and refined the Codex student playbook and documentation.
- Introduced Gold Stars naming alignment and core-complete CTA states.
- Added CODEOWNERS and open-source security practices.
- Updated README and frontend UX docs.
- Updated GitHub Actions artifact upload version and added a favicon.

## [1.0.4] - 2026-01-29

- Bumped E2E expect timeout and added Speed Insights.

## [1.0.3] - 2026-01-29

- Removed unintended image render and incremented lesson cache version.

## [1.0.2] - 2026-01-29

- Switched lesson HTML parsing from jsdom to linkedom.
- Handled lesson HTML fragments correctly.
- Defaulted local dev to Webpack.

## [1.0.1] - 2026-01-29

- Fixed typing for admin analytics users.

## [1.0.0] - 2026-01-29

- Initial release.
