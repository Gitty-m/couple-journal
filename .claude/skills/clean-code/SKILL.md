---
name: clean-code
description: Cleans up code in this project without changing what it does. Use when asked to tidy, simplify, refactor or split code, after a feature that left a function or a file too long, or when `npm run lint` complains about length, complexity or nesting. Not for new behavior, design changes or bug fixes.
---

# Clean code, same behavior

The goal is code that the next person understands faster, not fewer lines. What the app does, says and looks like stays exactly the same.

With an argument (a file, a folder, an area) work on that. Without one, work on what changed since the last commit, or in the last commit when nothing did.

## Before touching anything

1. `git status`. Uncommitted work that isn't yours stays as it is: stop and say so if it is in the files you need.
2. Read `CLAUDE.md` for the area (layers, names, existing classes and helpers). The project's way wins over your taste.
3. Read the code, who calls it, and its tests. A strange line usually has a reason: look for a comment, then `git log -S'<the line>'`. If you still can't say why it's there, leave it.
4. Check that tests cover what you are about to move. If they don't, write the test first, on the old code, and commit it with the change.

## What to look for, in this order

| Sign                                                | What to do                                                                                                                |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Dead code: exports, files, classes no one uses      | Delete, after searching for the name everywhere (class names are sometimes built: `tone-${type}`)                         |
| The same rule or block in two places                | One function, hook or component, in the layer it belongs to. Two similar lines aren't a duplicate                         |
| A component that loads, decides and draws           | State and actions into a `useSomething` hook, parts of the screen into components beside it. The page reads like its screen |
| A function over 80 lines, or with many branches     | Split by meaning, each part with a name that says what it does. A long `if` chain of the same shape becomes a table       |
| A condition inside a condition (`a ? b : c ? d : e`) | Early returns in a small function, or a lookup object                                                                     |
| More than 4 parameters, or a bare `true` in a call  | An options object                                                                                                         |
| A name that says `data`, `item2`, `handle2`         | A name from the product's world (memory, space, viewer)                                                                   |
| A comment that repeats the code                     | Delete it. Comments that say **why** stay                                                                                 |

## What not to do

- Don't change behavior, texts, class names that tests or styles use, API answers, or the order of effects and queries.
- Don't edit an existing test to make it pass. A test that fails says the behavior changed: go back. (Only an import path may follow a moved file.)
- Don't weaken error handling, validation, or anything in `audience.service.js`. Don't move a query out of the services.
- Don't edit an applied migration.
- Don't add a library, a layer or a "general" helper with one user.
- Don't split what is long but simple: a table of icons, a list of sentences, one clear sequence.
- Don't mix in a fix. A bug you find is reported, or gets its own commit with its own test.

## How to work

One step at a time, each small enough to review in a minute:

1. Make one change.
2. Run the tests of that area: `npm test -w client` or `npm test -w server`, and `npm run lint`.
3. Passed: go on. Failed: undo that step and think again. Never pile a second change on a failing one.
4. For anything on screen, also `npm run build` and the browser tests of the area (`npm run e2e -- <name> --project=chromium-phone --trace off`). Moving styles must keep their order, since a later rule wins.

## Finishing

1. `npm run format`, `npm run lint`, `npm test`, `npm run build`, then the browser tests that touch what moved.
2. Read the whole diff once more as a stranger. If a part isn't clearly easier to read than before, take it back.
3. If the structure that `CLAUDE.md` describes changed, update it.
4. One commit for each subject: `refactor(client): …`, with what was split and why. Never together with a feature.
5. Report briefly: what is simpler now, what you chose to leave and why, and bugs you noticed but didn't touch.
