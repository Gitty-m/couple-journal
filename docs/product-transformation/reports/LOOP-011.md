# LOOP-011 · "הפעילות שלי" and bookmarks

- Date: 2026-12-15
- Status set: DONE
- Commits: the commit that adds this file

## What changed
- A new screen with four lists, last first, each line leading to its memory: "צפיתי", "אהבתי", "שיתפתי", "שמרתי". It's linked from "עוד", the settings and the bottom of the sidebar.
- A bookmark button on every memory: the card, its page in the journal, and the community's post. What was pressed shows at once, and goes back with an explanation if it didn't reach the server.
- A view is listed when a memory's page is opened, never from a list or a refresh, and once for each memory. It can be switched off, for the account on every device, and cleared; likes and bookmarks stay.
- The lists belong to the person. The partner's answers are the same whether something was saved or not.
- Every list is checked against what the person may see now: a memory that became private, was deleted, hidden, blocked, or is in a couple journal that was disconnected isn't mentioned.

## Migrations and dependencies
`0021-activity`: the table `user_memories`, `memory_likes.user_id` and `users.keep_views`. Reversible, and a test runs it down and up. Likes from a personal journal got the name of its only owner. No new dependency.

## Verification
- API: `activity.test.js` (16 tests), and the new lists were added to the places `trash.test.js` and `reports.test.js` check.
- Browser, in four engines: `activity.spec.js`, and the screen in the accessibility and "can't load" checks of every screen.

## Deviations from the spec
None.

## Not obvious
- Likes a couple's profile gave before this have no known presser, so they're in neither partner's list.
- A memory written straight into the couple journal isn't a "share"; one that was brought to it, or opened to others, is.

## Discovered
The test of the community's reading limit failed when the minute it counts began again in the middle. Fixed.
