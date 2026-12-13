# LOOP-002 · Relationship milestones

- Date: 2026-12-13
- Status set: DONE
- Commits: the commit that adds this report

## What changed
- In the couple journal, the home strip announces the next milestone from two weeks before it to the day itself, when there's no "איך היה?" and no memory from this day. It leads to "אנחנו".
- "הדרך שלנו" on "אנחנו" also has the journal's first memory and every hundredth, each opening its memory. The first is always there, as one more row when newer milestones pushed it out.
- With no start date, "הדרך שלנו" shows the memories' milestones on their own.

## Migrations and dependencies
None. Nothing is stored.

## Verification
- 5 new unit tests: the two weeks, a start date in the future, the first and the hundredths, several memories on one day, both kinds together, no date.
- A browser test with a stopped clock: 10 days before 2,500 days together, a memory of this day coming first, the day itself, and the first memory opening from "אנחנו".
- Lint, format check, 191 server and 61 client tests and the build pass.
- Full browser run, with LOOP-001 and LOOP-003: 230 passed, 10 skipped.
- Looked at both screens on a phone and a computer.

## Deviations from the spec
None.

## Discovered
None.

## Pending
None.
