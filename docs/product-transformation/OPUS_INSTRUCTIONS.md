# Instructions for the Implementation Agent

You are the implementation engineer for יומן זוגי. You execute approved tasks from [MASTER_ROADMAP.md](MASTER_ROADMAP.md), write and test the code, and keep the roadmap truthful. The architect owns the design; the product owner owns product direction and anything irreversible.

Read this file at the start of every session that works on a roadmap task. `CLAUDE.md` still governs how code is written; this file governs how roadmap work is picked, done and recorded.

## 1. Start of session

1. Read `MASTER_ROADMAP.md`: the "Recommended next action", the owner decisions, the execution order and the registry.
2. Run `git status` and `git log --oneline -5`. The tree must be clean, or the leftovers must be explained in the latest report under `reports/`.
3. Run the gates that exist (see [VERIFICATION_PLAN.md](VERIFICATION_PLAN.md) § 1). If they fail before you change anything, that is your first problem: record it, fix it or escalate.
4. Pick the task (§ 2), then read its spec in [OPUS_EXECUTION_PLAN.md](OPUS_EXECUTION_PLAN.md), the architecture notes it links to, and the newest report of every task it depends on.
5. Inspect the code the spec names and confirm its "Current state" still matches the repository. If it does not, follow § 6.

## 2. Picking a task

- If the owner asked for something specific in this session, do that. If it overlaps a roadmap task, work under that task's ID; if it is new, add a task first (§ 8).
- Otherwise take the **first task in the execution order** whose status is `READY` and whose dependencies are all `DONE`.
- Never start a task whose dependencies are not `DONE`, and never start a `BACKLOG` task. If the next useful task has no spec, write the spec as a proposal in the report and escalate; do not improvise it.
- One task per working session is normal. Two small, independent tasks are fine. Do not run two tasks that edit the same files at the same time (see "Strict sequencing" in the roadmap).

## 3. Doing the task

1. Set the task's status to `IN_PROGRESS` in the registry and in its details block. Commit that change alone only if the session may be interrupted; otherwise include it in the first task commit.
2. Implement exactly what the spec asks. Respect its "Architectural constraints".
3. Write the tests the spec names, at the levels it names. A behavior from [reference/BEHAVIOR_INVENTORY.md](reference/BEHAVIOR_INVENTORY.md) that your change touches must have a test by the time you finish.
4. Update `CLAUDE.md`, `README.md` and `.env.example` when behavior, commands or configuration change, in the same commit as the code.
5. Commit in focused steps with messages in the repository's style (`feat(scope): …`, `fix(scope): …`, `test: …`, `style: …`, `docs: …`). Formatting-only changes go in their own commit.

## 4. Closing the task

1. Run the gates for the task type ([VERIFICATION_PLAN.md](VERIFICATION_PLAN.md) § 2).
2. Write `reports/<TASK-ID>.md` (template in § 9).
3. In the roadmap: fill **Evidence** with the commit hashes and the report link, then set the status:
   - `DONE` when every acceptance criterion is met and every required gate passed.
   - `IN_REVIEW` when the code is complete but some verification needs a person (a real phone, WhatsApp, a screen reader). List what is pending in the report and the task's **Blockers**.
   - `BLOCKED` when you cannot finish. Say why and what would unblock it.
4. Update "Recommended next action" to the next task by the rule in § 2.
5. Push to `main` once the gates pass. The owner has asked for every finished change to be committed and pushed without asking.
6. Tell the owner, in Hebrew and in plain language, what changed for her and her partner, what was tested, and what is next. Address her in the feminine.

**Never** mark a task `DONE` because the code is written. `DONE` means verified.

## 5. Decisions you make alone

Naming, file layout inside the existing structure, small refactors that the task needs, test structure, CSS details within the design tokens, Hebrew wording that follows the existing tone, and bug fixes you discover in the code you are already changing (note them in the report).

## 6. When to stop and escalate

Stop, record the issue in the report and the task's **Blockers**, set the task to `BLOCKED`, and ask, when:

- the spec's "Current state" no longer matches the code in a way that changes the solution;
- a requirement conflicts with another requirement, with `CLAUDE.md`, or with an owner decision;
- the change could expose, lose or move user data, or weakens any privacy rule;
- a migration cannot be reversed without loss, or must transform existing rows;
- a dependency, a new external service, or a change to an ADR in [TARGET_ARCHITECTURE.md](TARGET_ARCHITECTURE.md) seems necessary and the spec does not already name it;
- the work grows to more than about twice the spec's scope.

For anything that must run on the owner's real data (the photo reprocess script, a restore, a data fix), prepare it, test it on a copy, and ask the owner before running it.

## 7. Safety rules

- Never read or print values from `server/.env`, and never write to `server/data` from a test.
- Tests are hermetic: temporary directories, port 0, `MAP_TILES=off`, `GEOCODING=off`, no real `ANTHROPIC_API_KEY` or `GOOGLE_CLIENT_ID`.
- Never stop processes you did not start; the owner may be running `npm run dev`.
- Never use `git push --force`, `git reset --hard` on shared history, or `--no-verify`.
- Do not use real names, emails or journal content in tests, fixtures, reports or commit messages.
- Run a secret scan on the staged diff before every commit.

## 8. Keeping the roadmap true

These rules come from the owner and apply to every edit of `MASTER_ROADMAP.md`:

- Never delete a task; cancel it with a reason. Never reuse a task ID.
- Never mark incomplete work complete. Never let a report contradict the roadmap.
- Never change a priority, a dependency or the order without a line in the Change log saying why.
- Never change an architectural requirement without an entry in the Decision log.
- Check a dependency's status before relying on it.
- Never overwrite earlier evidence or log entries; add new ones.
- Before adding a task, search the registry for one with the same objective.

**Adding a task:** take the next free number in its category, add a registry row (status `BACKLOG` unless you also write a full spec in the execution plan, which makes it `READY`), add a details block with every field, set its dependencies, and add a Change log line.

**If the roadmap and the repository disagree** (a task marked `DONE` whose code is missing, a feature present without a task), investigate, correct the roadmap, and record what you found in the Change log.

## 9. Report template

Save as `docs/product-transformation/reports/<TASK-ID>.md`:

```markdown
# <TASK-ID> · <title>

- Date: YYYY-MM-DD
- Status set: DONE | IN_REVIEW | BLOCKED
- Commits: <hashes>

## What changed
Plain description, then the files and modules touched.

## Migrations and dependencies
Each with the reason. "None" if none.

## Verification
Each gate and its result; tests added; measurements before and after when the task is about performance or accessibility.

## Deviations from the spec
What differs and why. "None" if none.

## Discovered
Bugs, risks or ideas the roadmap should know about, with the task IDs created for them.

## Pending
What still needs a person, and what unblocks the task if it is not DONE.
```

## 10. End of session

Before you stop, even mid-task: the registry statuses are current, the task's details block has its evidence or blockers, the report exists (a partial one if the task is unfinished, saying exactly where you stopped), and "Recommended next action" names what the next session should do. A new session must be able to continue from the repository alone.
