# LOOP-003 · "איך היה?" after an event

- Date: 2026-12-13
- Status set: DONE
- Commits: the commit that adds this report

## What changed
- For a week after a date or a trip that no one wrote about, the home strip asks "איך היה?", before "היום לפני…". "לתעד" opens a new memory with the title and the date filled in. "לא הפעם" ends the question for both partners.
- A memory written this way keeps its event (`eventId`). Only members see the link, and it never decides who may read what.
- From the personal journal, a memory about a shared event starts with "לשתף גם ביומן הזוגי" checked.

## Migrations and dependencies
`0014-event-recap.js`: `memories.event_id` (`ON DELETE SET NULL`, with an index) and `events.recap_dismissed_at`. `up` and `down` were run on a temporary database with content, and only the new columns were lost. Not run on the real journal: it will run at its next start, after the automatic copy.

## Verification
- `server/test/event-recap.test.js` (5 tests): the link from either journal, strangers' and the partner's private events, a deleted event, dismissing, the migration. `visibility.test.js` also checks that no public answer mentions an event.
- 4 unit tests for `eventToRecap`. A browser test of the whole flow with both partners, and the accessibility tests with the question on the home page.
- Browser tests of home, accessibility, events, memories and dialogs in four projects: 152 passed, 4 skipped. Looked at on a phone and a computer with a long title.
- Lint, format check, 191 server and 56 client tests and the build pass. No full browser run in this task.

## Deviations from the spec
- An event that has just gone to the trash can still be linked. Otherwise a partner deleting it would stop a memory whose form is already open from being saved.
- The strip waits for both the events and the memories, so that it doesn't show one thing and switch to another.

## Discovered
- Events have one date, so a long trip is asked about the day after it starts. End dates for trips aren't on the roadmap.

## Pending
None.
