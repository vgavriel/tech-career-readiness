# Curriculum Plan: Brown-Specific Tech Career Roadmap

## Goals

- Keep Brown-specific resources and context as the primary USP.
- Use existing Google Doc content as-is; do not edit source docs yet.
- Support short attention spans with UI layering, not content edits.
- Preserve autonomy by offering focuses and an open Role Library.

## Constraints (current)

- Lesson content comes from published Google Docs (docx copies are mirrors).
- Missing resources remain external links, not first-class lessons.
- No word count caps yet; track as a future optimization.

## Entry points

- Quick picker on landing plus an "Explore Tech Roles" link in the header, which opens
  the Role Library (`/roles`). On narrower screens the link is in the header menu.
- Picker options (each filters the course to the modules that matter most):
  - Just starting
  - Applying soon
  - Interviewing soon
  - Offer in hand

## Curriculum structure

Note: Core lessons count toward progress. Extra credit lessons are optional and tracked separately.

The course has 9 modules and 46 lessons: 20 core and 26 extra credit, 23 of which are
role deep dives. Module numbers match the ones shown in the app. The seeded data in
`prisma/seed.js` sets titles and order, and `src/lib/lesson-classification.ts` marks
lessons as core, extra credit, or a role deep dive.

### Module 1: Start Here

- [Core] Start to Finish: The Roadmap to a Tech Internship or Job
- [Core] Tech Recruiting Timeline
- [Extra] 3 Short Stories to Illustrate the Tech Career Exploration Journey at Brown University

### Module 2: Explore Roles (Role Library)

- [Core] Explore Various Technology Jobs and Fields
- [Core] Popular Tech Roles
- [Core] Map of CS Courses to Job Titles
- [Core] Map of Job Titles to CS Courses
- [Extra] Role deep dives (all roles visible):
  - Learn about AI Engineering
  - Learn about AR/VR Engineering
  - Learn about Backend Engineering
  - Learn about Blockchain Engineering
  - Learn about Computer Vision Engineering
  - Learn about Cybersecurity Analysts/Specialists
  - Learn about Cybersecurity Engineering
  - Learn about Data Engineering
  - Learn about Data Science
  - Learn about DevOps Engineering
  - Learn about Embedded Engineering
  - Learn about Forward Deployed Engineering (FDE)
  - Learn about Frontend Engineering
  - Learn about Full-Stack Engineering
  - Learn about Game Development
  - Learn about Machine Learning (ML) Engineering
  - Learn about Mobile App Engineering
  - Learn about Product Management
  - Learn about Quant Developers
  - Learn about Quant Traders
  - Learn about Site Reliability Engineering (SRE)
  - Learn about UI/UX Design
  - Learn about Web Development

### Module 3: Build Experience

- [Core] Build Experience to Get Tech Internships and New-Grad Jobs

### Module 4: Find Opportunities & Network

- [Core] Tech Internship and Job Boards
- [Core] Informational Interviewing & Networking Tipsheet for Tech
- [Core] Is Networking Worth It For Tech Jobs?
- [Core] How to Network With Tech Recruiters
- [Extra] Tracking spreadsheets (resources, not lessons):
  - Spreadsheet to track Tech Job/Internship Applications
  - Spreadsheet to track Networking and Informational Interviews

### Module 5: Research Companies

- [Core] Researching Tech Companies and Understanding Core Values

### Module 6: Applications

- [Core] Craft Winning Tech Job and Internship Applications
- [Core] Tech Resume Example with Annotations
- [Core] Examples: Quantify Impact on Tech Resumes
- [Extra] External-only links (not lessons):
  - Resume tipsheet and template (linked from docs)
  - Cover letter tipsheet and samples (linked from docs)

### Module 7: Interviews

- [Core] Ace the Tech Interview: Your Ultimate Prep Timeline
- [Core] Ace the Tech Interview: Solve Coding Challenges with Confidence
- [Core] Ace the Tech Interview: Stand Out with Smart Questions
- [Extra] External-only link (not a lesson):
  - Ace the Tech Interview: Send Thank You Notes

### Module 8: Offers

- [Core] Tech Job Offer Evaluation and Negotiation
- [Core] Tech Job Offer Evaluation and Negotiation Checklist

### Module 9: Internship Success (post-offer)

- [Extra] Tech Internship Success Handbook
- [Extra] Tech Internship Success Checklist

## Focuses (quick picker output)

Each focus shows a subset of the modules, in the usual course order. It is not a
separate curriculum. The mapping lives in `src/lib/focus-order.ts`.

| Focus             | Modules shown                                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Just starting     | 1 Start Here, 2 Explore Roles, 3 Build Experience, 4 Find Opportunities & Network, 5 Research Companies, 6 Applications |
| Applying soon     | 1 Start Here, 4 Find Opportunities & Network, 5 Research Companies, 6 Applications, 7 Interviews                        |
| Interviewing soon | 1 Start Here, 5 Research Companies, 6 Applications, 7 Interviews                                                        |
| Offer in hand     | 8 Offers, 9 Internship Success                                                                                          |

## Progress model

- Core progress: percent = completed core lessons / total core lessons.
- Extra credit progress: percent = completed extra credit lessons / total extra credit lessons.
- Roadmap completion is defined by core completion only; extra credit is motivational.

## Focus UX rules (tracked)

- Focus progress shows focus completion alongside overall core progress to avoid misleading percentages.
- Continue behavior uses the next incomplete lesson within the focus when one is selected, otherwise the next one in the whole course.
- Core/extra credit and role-deep-dive flags are a source-of-truth mapping for progress and gold stars.

## Gamification (no streaks)

Use lesson completion events to award lightweight gold stars:

- Pathfinder: complete the Module 1 core lessons (Start Here)
- Explorer: complete the Module 2 core lessons + any 3 role deep dives
- Connector: complete the Module 4 core lessons
- Applicant: complete the Module 6 core lessons
- Interview Ready: complete the Module 7 core lessons
- Offer Confident: complete the Module 8 core lessons
- Internship Ready: complete Module 9 (all extra credit)
- Extra Credit Collector: complete at least 50% of extra credit lessons

## Short-attention UX layer (future, no doc edits)

- Lesson snapshot at the top: 3 takeaways, 1 common mistake, 1 next action.
- Optional 60-second skim mode before full content.
- Generate from lesson HTML and cache by content hash.

## Lightweight assessments + success metrics (future)

- LLM-generated 3-5 self-check questions or reflection prompts.
- Cache by lesson content hash; regenerate on content change.
- Use assessment completion to suggest personal success metrics (self-marked).

## Feature backlog (tracked)

- Lesson snapshots (summary/takeaways/pitfall/action) with content-hash caching.
- Lightweight assessments with content-hash caching.
- Success-metric suggestions aligned to lesson content and assessments.
- Action cards surfaced outside of doc content.
- Word count and readability optimization pass (when doc edits are allowed).

Done:

- Focus-aware progress messaging + continue behavior rules.
- Lesson classification mapping for core/extra credit + role deep dives to support gold stars.
