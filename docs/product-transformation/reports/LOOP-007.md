# LOOP-007 · Hebrew calendar

- Date: 2026-12-13
- Status set: IN_PROGRESS. Three commits by the spec: the Hebrew dates (done), the yearly events, the holidays
- Commits: the one that adds this report is the first

## What changed
**1. Hebrew dates.** The month shows the Hebrew day with each number and the Hebrew months under its title. The week, the day and the event form show the Hebrew date. "תאריכים עבריים" in the settings switches them off, on that device only.

## Migrations and dependencies
None so far.

## Verification
- `utils/hebrewDate.js` gives what `Intl` gives for every day from 1950 to 2100, and comes back to the same day. 6 unit tests.
- A browser test in four projects: the month, the week and the form, and the switch, which is remembered.
- The accessibility tests pass with the Hebrew dates on. Looked at the month and the week at 360px and 1440px, and at the settings.

## Deviations from the spec
- On phones the Hebrew day is under the number rather than beside it: a cell is about 41px wide.

## Pending
Parts 2 and 3.
