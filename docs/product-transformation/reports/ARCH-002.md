# ARCH-002 · Detect concurrent edits

- Date: 2026-12-14
- Status set: DONE
- Commits: the commit that adds this file

## What changed
Two people who edit the same memory or event at once no longer overwrite each other. The second to save is told, nothing is saved yet, and the form takes in what only the other changed. What both changed stays as it was written in the form, with what is in the journal shown under it and a button to use it instead.

- Server: `revision` on `memories` and `events`; `findToEdit` in `spaceScopedCrud.service.js` checks it in the transaction that saves; 409 with `details.code: 'edit_conflict'` and `details.current`.
- Client: `features/edits/` (`mergeEdits.js`, `useConcurrentEdit.js`, `EditConflict.jsx`), used by `MemoryForm` and `EventForm`. The chat asks before it moves an event that changed.

## Migrations and dependencies
`0017-revisions`: one column with a default on each table. Reversible. No dependency.

## Verification
- API: one saves and one is told, also when four save at the same moment; an app from before the update is a 400 and overwrites nothing; a stranger gets a 404 that says nothing; photos of a refused edit are untouched; the migration down and up again.
- Browser (Chromium, WebKit, Firefox): a clash and a choice, changed twice in a row, photos added by both, an event and the chat.

## Deviations from the spec
The user decides field by field, rather than between two whole versions: less is thrown away.

## Discovered
None.

## Pending
None.
