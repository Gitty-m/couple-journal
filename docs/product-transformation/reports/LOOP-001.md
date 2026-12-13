# LOOP-001 · "היום לפני…" strip

- Date: 2026-12-13
- Status set: DONE
- Commits: the commit that adds this report

## What changed
- Between the map and the calendar, the home page shows one memory from this day in an earlier year, or from exactly six months or a month ago. Tapping it opens the memory. On other days there is nothing there.
- `utils/onThisDay.js` chooses, from the memories the page already loaded. Nothing is stored or asked of the server.

## Migrations and dependencies
None.

## Verification
- 5 unit tests with fixed dates: every rule, 29 February both ways, 31 August minus six months, today and the future.
- A browser test with the browser's clock stopped: nothing the day after, and on the day the memory with the photo, in its place, opening its page.
- The accessibility tests now have the strip on the home page. Home and accessibility in four projects: 86 passed, 2 skipped.
- Looked at on a phone and a computer, with a photo, with an emoji and with a very long title.
- Lint, format check, 186 server and 52 client tests and the build pass. The last full browser run was before this task (see `SEC-004.md`).

## Deviations from the spec
- A memory with no photo and no mood shows a heart on the tile.

## Discovered
None.

## Pending
None.
