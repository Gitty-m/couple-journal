# Execution Plan: Task Specifications

Detailed, executable specifications for every task marked `READY` in [MASTER_ROADMAP.md](MASTER_ROADMAP.md). The roadmap decides status, priority and order; this file says exactly what each task must deliver. Read [OPUS_INSTRUCTIONS.md](OPUS_INSTRUCTIONS.md) first.

`BACKLOG` tasks have no spec here yet. Their outline lives in the roadmap entry and in the documents it links to. A task moves to `READY` only when its spec is added to this file.

## Rules that apply to every task

- Follow `CLAUDE.md`: the server layers, one zod schema per body and query, `AppError` for expected failures, schema changes only through a new numbered migration, Hebrew for every user-facing string, existing CSS classes before new ones.
- Visibility rules are written only in `server/src/services/audience.service.js`.
- A task changes only what its spec names. If something else must change, note it in the completion report; if it is architectural, escalate (see the instructions).
- Every behavior change ships with a test at the right level: API test for server behavior, unit test for pure functions, e2e for a user flow.
- Before a task is `DONE`, the standard gates in [VERIFICATION_PLAN.md](VERIFICATION_PLAN.md) must pass.

**Standard completion report** (every task): files changed; commits; migrations added; dependencies added, with the reason; tests added and their result; gates run and their result; deviations from the spec and why; anything discovered that the roadmap should know.

Evidence tags used below: **[tested]** confirmed by running the product, **[observed]** seen in the running UI or a screenshot, **[code]** read in the code.

---

# Stage 0 · Safety net

<a id="qa-001"></a>
## QA-001 · API test harness and baseline API tests

**Objective.** Give the repository its first automated tests: a way to boot the real server against a throwaway database, and baseline API tests for the behavior that must never regress.

**Current state.** No test files, no test runner, no test script **[code]**. The 390 checks used during development live outside the repository; their list is in [reference/BEHAVIOR_INVENTORY.md](reference/BEHAVIOR_INVENTORY.md). `server/src/config/index.js` reads the environment once at import and loads `server/.env` through `dotenv`, which never overrides a variable that is already set.

**Required result.** `npm test` at the repository root runs server API tests and client unit tests with Vitest and exits 0. Tests are hermetic: no network, no real `.env` values, no files outside a temporary directory.

**Implementation guidance.**
1. Add `vitest` as a dev dependency of both workspaces. Root scripts: `"test": "npm test -w server && npm test -w client"`. Each workspace: `"test": "vitest run"`, `"test:watch": "vitest"`.
2. `server/vitest.config.js`: `pool: 'forks'` (the `sqlite3` native module), `fileParallelism: true`, `testTimeout: 15000`, `include: ['test/**/*.test.js']`.
3. `server/test/helpers/app.js` exports `startApp()`: create a temp directory with `fs.mkdtemp`; set `NODE_ENV=test`, `JWT_SECRET`, `SQLITE_STORAGE`, `UPLOADS_DIR`, `MAP_TILES_DIR` inside it, and `MAP_TILES=off`, `GEOCODING=off`, `ANTHROPIC_API_KEY=''`, `GOOGLE_CLIENT_ID=''`, `DATABASE_URL=''` **before** a dynamic `import()` of `src/app.js`, `src/db/migrator.js` and `src/models/index.js`; run `migrator.up()`; listen on port 0; return `{ baseUrl, close }`. `close` stops the server, closes Sequelize and removes the directory.
4. `server/test/helpers/client.js`: a small `api(cookie, method, path, body)` on `fetch` that returns `{ status, data, cookie }`, plus `register(email, profile)`, `pair(a, b)` and `uploadPhoto(cookie, spaceId, file, meta)`.
5. `server/test/fixtures/`: two tiny JPEGs (under 20 kB each), one with GPS EXIF, one without. Generate them once and commit the files.
6. Baseline test files, one per area, each booting its own app:
   - `auth.test.js`: register, duplicate email (409), login, wrong password (401), `GET /users/me` with and without the cookie, logout, validation messages in Hebrew.
   - `spaces.test.js`: a personal space is created with the user; another user's space is 404; a non-UUID id is 404.
   - `couple.test.js`: invite, join, own code rejected, expired or unknown code, already paired (409), disconnect hides the space for both, reconnect restores it, names and start date gathered on pairing.
   - `content.test.js`: CRUD for events, memories, ideas; the personal journal lists couple content; `move` shares to the couple space; another user cannot read, update or delete.
   - `photos.test.js`: upload, serve to a member, 404 to a non-member, delete, staged photo not attached to anything.
   - `visibility.test.js`: private, link and public memories as seen by anonymous, a stranger, a follower and a member; making a memory public with a private profile returns 409 with `details.code: 'profile_private'`; blocking hides both ways; a disconnected couple's profile disappears.
   - `map.test.js`: tiles need sign-in (401); with `MAP_TILES=off` a valid tile is 404; malformed coordinates are 404.
7. Client: `client/vitest.config.js` with the default node environment; unit tests for `utils/dates.js` (local parsing, `timeSince`, `occurrencesBetween` including 29 February, `daysUntil` across a DST change) and `features/map/memoryPlaces.js`.
8. Add `coverage/` to `.gitignore`. Document `npm test` in the Commands section of `CLAUDE.md`.

**UI/UX specification.** None: no user-facing change.

**Architectural constraints.** Do not change application code to make it testable, except exporting something that already exists. Do not add a way to disable rate limiters: each test file gets a fresh app, so stay under 30 sign-ups per file. Do not mock the database or Sequelize.

**Dependencies.** None.

**Files and modules.** `package.json`, `server/package.json`, `client/package.json`, `package-lock.json`, new `server/vitest.config.js`, `server/test/**`, `client/vitest.config.js`, `client/src/**/*.test.js`, `.gitignore`, `CLAUDE.md`.

**Edge cases.** The developer's dev server may be running on port 4000: tests must use port 0. Windows paths with Hebrew characters: build paths with `node:path` and `pathToFileURL`. `sqlite3` keeps the file open: close Sequelize before removing the directory.

**Acceptance criteria.**
- [ ] `npm test` passes twice in a row on a clean checkout.
- [ ] At least 60 assertions on the server and 15 on the client.
- [ ] Running the tests creates or changes nothing under `server/data`, and `server/.env` is never read for its values (prove it with a test that asserts `config.jwt.secret` is the test value).
- [ ] No test performs a real network request (assert `MAP_TILES` and `GEOCODING` are off).
- [ ] `visibility.test.js` covers all three visibilities for all four viewer kinds.

**Verification.** Run `npm test`; run it again while `npm run dev` is up; run `git status` afterwards and confirm only intended files changed.

**Completion report.** Standard report, plus the number of assertions per file and any behavior in the inventory that turned out to differ from the code.

---

<a id="qa-004"></a>
## QA-004 · ESLint and Prettier tooling

**Objective.** Make linting and formatting real, so later tasks and CI can rely on them.

**Current state.** `.prettierrc` exists (`singleQuote`, `printWidth: 120`, `trailingComma: all`) and the code contains `eslint-disable` comments, but neither tool is installed **[code]**.

**Required result.** `npm run lint` and `npm run format:check` exist at the root and exit 0.

**Implementation guidance.**
1. Root dev dependencies: `eslint`, `@eslint/js`, `globals`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, `prettier`.
2. `eslint.config.js` (flat config): `js.configs.recommended`; Node globals for `server/**` and config files; browser globals plus `react/jsx-uses-vars`, `react/jsx-uses-react` off, and `react-hooks/rules-of-hooks` (error), `react-hooks/exhaustive-deps` (warn) for `client/src/**`. Ignore `client/dist`, `node_modules`, `coverage`.
3. Root scripts: `"lint": "eslint ."`, `"format": "prettier --write ."`, `"format:check": "prettier --check ."`. `.prettierignore`: `client/dist`, `package-lock.json`, `server/data`, `coverage`, `docs/product-transformation`.
4. Run `npm run format` once and commit the result **alone** as `style: format the codebase with Prettier`. Then fix lint errors in a second commit. Fix only real errors (unused variables, missing dependencies that are bugs). Do not rewrite working code to silence a warning; keep existing `eslint-disable` comments that are justified.

**UI/UX specification.** None.

**Architectural constraints.** No new style rules beyond the existing `.prettierrc`. No TypeScript. Formatting changes never share a commit with behavior changes.

**Dependencies.** None. Do it early: the formatting commit touches many files, and later branches should start after it.

**Files and modules.** `package.json`, new `eslint.config.js`, new `.prettierignore`, many files reformatted.

**Edge cases.** `client/src/api/http.js` has two properties on one line; Prettier will fix it. CSS: let Prettier format `global.css` only if the diff stays reviewable (one rule per line is the file's style); otherwise add it to `.prettierignore` and say so in the report.

**Acceptance criteria.**
- [ ] Both scripts exit 0.
- [ ] `npm run build` and `npm test` still pass after the formatting commit.
- [ ] The formatting commit contains no behavior change (verify with `git diff -w --stat` and the test suite).

**Verification.** `npm run lint && npm run format:check && npm test && npm run build`.

**Completion report.** Standard report, plus the list of lint errors that were real bugs, and the decision about `global.css`.

---

<a id="qa-002"></a>
## QA-002 · End-to-end harness (Playwright) and smoke flows

**Objective.** Test real user flows in real browser engines, including WebKit and Firefox, which have never been tested.

**Current state.** No e2e tests in the repository. All evidence so far is from Chromium only **[tested]**.

**Required result.** `npm run e2e` builds the client, starts the server in production mode on a temporary data directory, and runs smoke flows in Chromium, WebKit and Firefox at phone and desktop sizes.

**Implementation guidance.**
1. Root dev dependencies: `@playwright/test`, `@axe-core/playwright`. Scripts: `"e2e": "playwright test"`, `"e2e:ui": "playwright test --ui"`.
2. `playwright.config.js`: `testDir: 'e2e'`; `webServer` runs `npm run build && node e2e/server.js`; projects `chromium-desktop` (1440×900), `chromium-phone` (Pixel 7), `webkit-phone` (iPhone 14), `firefox-desktop`; `retries: 1` on CI; trace on first retry; HTML report.
3. `e2e/server.js`: same environment as the API test helper (temp directory, `MAP_TILES=off`, `GEOCODING=off`), `NODE_ENV=production`, port 4599.
4. `e2e/fixtures.js`: an `api` helper and fixtures `user`, `couple` that create accounts through the API and install the cookie in the browser context, so tests start signed in.
5. `e2e/fixtures/photos/`: six JPEGs under 40 kB each. Three with GPS near one point on one day, two near another point on two later days, one without EXIF. Commit the files and the script that made them.
6. Smoke flows, one file each:
   - `auth.spec.js`: sign up, land on the welcome page, skip, see the home title "המרחב שלנו"; log out; log in.
   - `pairing.spec.js`: A invites, B joins by link, both see both names; A switches to the personal journal and back.
   - `events.spec.js`: add an event from the home calendar block; it appears on the events page; edit; delete.
   - `memories.spec.js`: create a memory; it appears as a card; edit; share to the couple journal.
   - `import.spec.js`: import the six fixture photos in auto mode; two memories are created; their photos display.
   - `home.spec.js`: the title, then the map, then the calendar; pins for located memories; a pin opens its memory.
   - `sharing.spec.js`: make the profile and a memory public; a signed-out context opens `/m/:id` and sees it; a private memory is 404 there.
   - `navigation.spec.js`: desktop sidebar areas and the tinted area; phone bottom bar; the community links on community screens.
   - `a11y.spec.js`: run axe (WCAG A and AA tags) on login, home, memories, events, feed, settings. Until `A11Y-002`, `A11Y-003` and `UX-003` are done, compare against a committed allow-list of known rule ids so that new violations fail and known ones do not.
7. Mark anything that fails only on Firefox with `test.fixme` and list it in the completion report; do not fix product code in this task.

**UI/UX specification.** None. Use roles and visible Hebrew text as selectors; add no test-only attributes unless a flow cannot be selected otherwise.

**Architectural constraints.** E2E tests never run against the developer's real database or port 4000. No arbitrary sleeps: wait for visible state.

**Dependencies.** `QA-001` (reuses its fixture approach and environment list).

**Files and modules.** `package.json`, new `playwright.config.js`, `e2e/**`, `.gitignore` (`playwright-report/`, `test-results/`).

**Edge cases.** The face-recognition models are large: in `import.spec.js` let recognition fail fast or time out, since the product keeps every moment when recognition fails. WebKit on Windows cannot decode HEIC: no HEIC fixtures.

**Acceptance criteria.**
- [ ] `npm run e2e` passes on `chromium-desktop`, `chromium-phone` and `webkit-phone`.
- [ ] Firefox runs; failures are marked `fixme` with a reason.
- [ ] The a11y allow-list contains only rule ids named in [COMPATIBILITY_QUALITY.md](COMPATIBILITY_QUALITY.md).
- [ ] A full run takes under 6 minutes locally.

**Verification.** Run the suite twice. Open the HTML report and attach its summary.

**Completion report.** Standard report, plus per-project pass counts and every WebKit or Firefox difference found. Those differences are the first real cross-browser findings: add them to the roadmap as new tasks if they are defects.

---

<a id="qa-003"></a>
## QA-003 · CI workflow

**Objective.** Run every gate automatically on each push.

**Current state.** No `.github` directory **[code]**. The project is on GitHub.

**Required result.** A workflow that runs lint, format check, tests, build and e2e, and fails when any of them fails.

**Implementation guidance.** `.github/workflows/ci.yml`, triggered on `push` and `pull_request`. One job on `ubuntu-latest` with Node 24 (add `.nvmrc`): `npm ci`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, `npx playwright install --with-deps chromium webkit firefox`, `npm run e2e`. Upload the Playwright report as an artifact when the job fails. Cache npm. The Firefox project may use `continue-on-error` until its `fixme` list is empty.

**UI/UX specification.** None.

**Architectural constraints.** No secrets in the workflow. No deploy step.

**Dependencies.** `QA-001`, `QA-002`, `QA-004`.

**Files and modules.** New `.github/workflows/ci.yml`, new `.nvmrc`, `README.md` (a line on how to run the gates locally).

**Edge cases.** `sqlite3` and, later, `sharp` use prebuilt binaries: do not add a compile toolchain unless the install fails.

**Acceptance criteria.**
- [ ] The workflow is green on `main`.
- [ ] A commit with a deliberately failing test turns it red (prove it on a branch, then delete the branch).
- [ ] Total run time under 12 minutes.

**Verification.** Link to the green run and the red proof run.

**Completion report.** Standard report, plus run duration per step.

---

<a id="ops-001"></a>
## OPS-001 · Point CLAUDE.md at the transformation protocol

**Objective.** Make sure every future session finds the roadmap without being told.

**Current state.** `CLAUDE.md` does not mention `docs/product-transformation/` **[code]**.

**Required result.** A short section at the end of `CLAUDE.md`.

**Implementation guidance.** Add exactly this section:

```markdown
## Product transformation

Work on the product roadmap is governed by `docs/product-transformation/`:
- `MASTER_ROADMAP.md` is the single source of truth for tasks, their order and status.
- `OPUS_INSTRUCTIONS.md` is the protocol for picking, implementing and closing a task. Read it before starting one.
- `OPUS_EXECUTION_PLAN.md` holds the spec of every READY task.

Requests from the owner that are not roadmap tasks follow this file as usual. If such a request overlaps a roadmap task, say so and update the roadmap.
```

**UI/UX specification.** None.

**Architectural constraints.** Do not restate roadmap content in `CLAUDE.md`.

**Dependencies.** None.

**Files and modules.** `CLAUDE.md`.

**Edge cases.** None.

**Acceptance criteria.**
- [ ] The section exists and is under 10 lines.

**Verification.** Read the file.

**Completion report.** Standard report.

---

# Stage 1 · Correctness, security, resilience

<a id="sec-001"></a>
## SEC-001 · Harden Google account linking; add session revocation

**Objective.** Close the account pre-hijack: an attacker who registered a victim's email with a password must lose all access the moment the real owner signs in with Google.

**Current state.** `authService.loginWithGoogle` links a Google identity to an existing account with the same email and keeps `passwordHash` **[code]**. Password sign-up needs no email verification. Sessions are 30-day JWTs that cannot be revoked: `signToken` stores only `sub`, and `requireAuth` only checks the signature **[code]**. An attacker's existing cookie would therefore survive a password reset.

**Required result.**
1. Linking Google to an account that has a password and no Google id sets `passwordHash` to `null`.
2. Every session issued before the link stops working.
3. The user sees a one-time notice explaining what happened, and, if the account is already paired, with whom, with a way to disconnect at once.

**Implementation guidance.**
1. Migration `0010-session-version.js`: add `users.token_version` (`INTEGER NOT NULL DEFAULT 0`). Follow the `down` rule in `CLAUDE.md` for dropping a column on SQLite.
2. `User.js`: add `tokenVersion`; keep it out of `toJSON()`.
3. `utils/jwt.js`: `signToken(user)` signs `{ sub: user.id, v: user.tokenVersion }`; `verifyToken` returns `{ userId, version }` (a token without `v` counts as version 0, so existing sessions keep working).
4. `requireAuth.js` and `optionalAuth.js`: after loading the user, treat the token as invalid when `version !== user.tokenVersion`. Put the comparison in one shared helper.
5. `auth.service.js`, `loginWithGoogle`, in the `byEmail` branch: when `byEmail.passwordHash` is set, update `{ googleId, passwordHash: null, tokenVersion: tokenVersion + 1, avatarUrl }` and return `{ user, isNewUser: false, linked: true }`. When there was no password, keep the current behavior and `linked: false`.
6. `auth.controller.js`: include `linked` in the sign-in response (`{ user, isNewUser, linked }`). Update the Auth line in `CLAUDE.md`.
7. Client: `AuthContext` keeps `linked` from the sign-in result. A new `features/auth/LinkedAccountNotice.jsx`, rendered once by `AppLayout` in a `Modal`, then cleared.

**UI/UX specification.** Dialog title: "החשבון חובר ל־Google". Body: "לאימייל הזה כבר היה חשבון עם סיסמה. הסיסמה הישנה בוטלה, ומעכשיו נכנסים עם Google." If a couple space exists, a second paragraph in a `.banner`: "החשבון מחובר ליומן זוגי עם {partner name}. אם זה לא בן/בת הזוג שלך, נתקו עכשיו." with a `btn danger` "ניתוק היומן הזוגי" (calls the existing `coupleApi.disconnect`) and a `btn ghost` "הכול מוכר לי". Without a couple space: one primary button "הבנתי".

**Architectural constraints.** No new endpoint. Do not delete any content: a real user who once signed up with a password cannot be told apart from an attacker. The version check must run on every authenticated request, including `/api/social` with `optionalAuth`.

**Dependencies.** `QA-001`.

**Files and modules.** New migration; `server/src/models/User.js`, `utils/jwt.js`, `middlewares/requireAuth.js`, `middlewares/optionalAuth.js`, `services/auth.service.js`, `controllers/auth.controller.js`; `client/src/context/AuthContext.jsx`, `components/layout/AppLayout.jsx`, new `features/auth/LinkedAccountNotice.jsx`; `CLAUDE.md`.

**Edge cases.** A token with no `v` and a user at version 0: valid. A user who links, then signs in again with Google: `linked` is false the second time. An account created by Google first, then a password sign-up attempt with the same email: still 409 as today. The notice must not reappear after a page reload (it lives only in the sign-in result).

**Acceptance criteria.**
- [ ] After linking, logging in with the old password returns 401.
- [ ] After linking, a cookie issued before the link returns 401 on `/api/users/me`.
- [ ] The response of the linking sign-in has `linked: true`; later sign-ins have `linked: false`.
- [ ] Sessions that existed before this change keep working after the migration.
- [ ] The notice names the partner when a couple space exists, and its button disconnects.

**Verification.** New `server/test/google-link.test.js` with `vi.mock('google-auth-library')` returning a chosen payload: the five criteria above. One e2e case that injects a sign-in result with `linked: true` and checks the dialog.

**Completion report.** Standard report, plus confirmation that existing sessions survived the migration on a copy of a real database file (do not paste any data).

---

<a id="fnd-001"></a>
## FND-001 · Keep the last good data when a refresh fails

**Objective.** A dropped connection must never empty the screen.

**Current state.** `useAsyncData` sets `data: null` on any error **[code]**. `AppLayout` bumps `dataVersion` every 20 seconds when paired, on tab focus and when a dialog closes. **[tested]**: after one failed reload, `/memories` went from 3 cards to 0 with an error message, and the home page lost its pins and calendar events with no message at all.

**Required result.** A failed reload keeps what is shown. A slim bar tells the user there is no connection and disappears when a request succeeds again.

**Implementation guidance.**
1. `hooks/useAsyncData.js`: on failure, keep `data` when it is not null and set `stale: true`; set `error` only when there was no data (a first load). On success set `stale: false`. Return `{ data, loading, error, stale }`.
2. `api/http.js`: export a tiny store, `connection`, with `subscribe` and `getSnapshot`. Set it offline when `fetch` throws, online when any response arrives. Also listen to the window `online` and `offline` events.
3. New `hooks/useConnection.js` using `useSyncExternalStore`.
4. `AppLayout.jsx` and `PublicLayout.jsx`: render `<p className="offline-bar" role="status">אין חיבור. מוצג מה שנטען קודם.</p>` when offline.
5. `global.css`: `.offline-bar` is sticky at the top of `.shell`, `--gold-soft` background, `--ink` text, 13px, centered, `border-radius: var(--radius-md)`.

**UI/UX specification.** The bar pushes content down by its own height and never covers the title. No toast, no modal. On reconnect it disappears without animation, and the next scheduled refresh updates the data.

**Architectural constraints.** No new dependency. Do not add per-page offline handling: pages keep using `useAsyncData` unchanged. `ARCH-001` will later replace the hook; keep the change small.

**Dependencies.** `QA-001` (unit test runner in the client).

**Files and modules.** `client/src/hooks/useAsyncData.js`, new `hooks/useConnection.js`, `api/http.js`, `components/layout/AppLayout.jsx`, `components/layout/PublicLayout.jsx`, `styles/global.css`.

**Edge cases.** First load while offline: no data, so the existing error message shows (unchanged). Switching journals while offline: the dependency change must clear the old journal's data, so `stale` data never shows under the wrong journal; reset `data` to null when a dependency other than `dataVersion` changes, and document how the hook tells them apart (for example a `key` option). A 500 from the server is not "offline": keep data, no bar.

**Acceptance criteria.**
- [ ] Offline reload on `/memories`: the cards stay, the bar appears, no inline error.
- [ ] Offline reload on home: pins and calendar events stay, the bar appears.
- [ ] Back online: the bar disappears after the next successful request.
- [ ] Switching journals while offline never shows the other journal's items.

**Verification.** Vitest for the hook with a failing loader. An e2e case using `context.setOffline(true)` once `QA-002` exists; until then, record a manual check in the report.

**Completion report.** Standard report.

---

<a id="fnd-002"></a>
## FND-002 · Session-expired flow

**Objective.** When the session ends, take the user to login and bring them back.

**Current state.** A 401 mid-session leaves the user on the page with "יש להתחבר מחדש" inline and no way forward but a manual reload **[tested]**. `RequireAuth` already redirects to `/login` with `state.from` when `user` is null **[code]**.

**Required result.** Any 401 from an authenticated call signs the user out in the client. The guard then redirects to `/login`, and after login the user returns to the page they were on.

**Implementation guidance.**
1. `api/http.js`: export `onUnauthorized(listener)`. In `request`, when `response.status === 401`, notify listeners before throwing.
2. `AuthContext.jsx`: subscribe once. When a 401 arrives **and** `user` is set, call `setUser(null)` and show the toast "ההתחברות פגה. נכנסים מחדש". Ignore 401s when there is no user (the initial `/users/me` probe, a wrong password).
3. Check that `guards.jsx` returns to `state.from` including the query string (it does for `GuestOnly`); add a test.

**UI/UX specification.** No dialog. The login page shows as usual; the toast explains why.

**Architectural constraints.** No token refresh mechanism. Do not retry the failed request.

**Dependencies.** `QA-002` (the flow is verified end to end).

**Files and modules.** `client/src/api/http.js`, `context/AuthContext.jsx`, `router/guards.jsx` (only if a fix is needed).

**Edge cases.** Several requests fail with 401 at once: one toast. A 401 on a public page opened signed in (`/m/:id`): the page falls back to `PublicLayout`. An open form loses its text: acceptable for now; note it in the report.

**Acceptance criteria.**
- [ ] With the cookie removed, the next navigation inside the app lands on `/login`.
- [ ] After logging in, the user is on the page they came from, with its query string.
- [ ] Exactly one toast is shown.

**Verification.** E2E: clear cookies, click a sidebar link, assert the URL and the return.

**Completion report.** Standard report.

---

<a id="fnd-003"></a>
## FND-003 · App error boundary

**Objective.** A rendering error must not leave a blank page.

**Current state.** No error boundary exists **[code]**. Any exception during render unmounts the whole app.

**Required result.** A friendly recovery screen, at two levels: around a page (navigation stays usable) and around the whole app.

**Implementation guidance.** New `components/common/ErrorBoundary.jsx`, a class component with `getDerivedStateFromError`, `componentDidCatch` (log to `console.error`; `OPS-004` will hook reporting here) and a `resetKey` prop that clears the error when it changes. Use it in `AppLayout` around `<Outlet>` with `resetKey={location.pathname}`, in `PublicLayout` the same way, and once in `App.jsx` around `<AppRouter />`.

**UI/UX specification.** Inside the layout: an `EmptyState` card with the `heart` icon, title "משהו השתבש", text "הדף לא נטען כמו שצריך. המידע שלכם שמור.", buttons "לרענן את הדף" (`location.reload()`) and "לדף הבית" (link to `/`). The top-level fallback is the same content centered on the page, without the layout.

**Architectural constraints.** No error-reporting service in this task. Do not catch errors in event handlers or async code here; forms keep using `useSubmit`.

**Dependencies.** None.

**Files and modules.** New `client/src/components/common/ErrorBoundary.jsx`; `App.jsx`, `components/layout/AppLayout.jsx`, `components/layout/PublicLayout.jsx`.

**Edge cases.** An error inside a dialog form: the boundary around the page does not cover the portal, so wrap the dialog content in `AppLayout` too. An error in the fallback itself: the top-level boundary catches it.

**Acceptance criteria.**
- [ ] A child that throws shows the fallback, and the sidebar still navigates.
- [ ] Navigating to another page clears the error.
- [ ] The fallback text is Hebrew and uses existing classes.

**Verification.** A Vitest component test with a throwing child needs `jsdom` and `@testing-library/react`; if adding them is too much for this task, verify with an e2e test that injects a failing route in test mode, and say which was chosen.

**Completion report.** Standard report.

---

<a id="perf-001"></a>
## PERF-001 · Compress responses, cache hashed assets, add Permissions-Policy

**Objective.** Cut the first load from about 720 kB to about 250 kB over the wire.

**Current state.** Express serves `client/dist` with `maxAge: '7d'` and no compression. **[tested]**: the main script transfers 613,463 bytes uncompressed; on Slow 4G with a 4× CPU slowdown the title appears after 9.0 seconds. Helmet sends no `Permissions-Policy`.

**Required result.** Text responses are compressed. Files under `/assets/` (hashed names) are cached for a year as immutable. `index.html` is never cached. Unused browser features are disabled by header.

**Implementation guidance.**
1. Add `compression` to the server. In `app.js`, `app.use(compression())` before the API router and the static handler.
2. Static files: serve `/assets` with `{ maxAge: '1y', immutable: true }`; keep `7d` for the rest of `dist` (`/models`, `favicon.svg`); send `index.html` with `Cache-Control: no-cache`.
3. Add a small middleware next to Helmet: `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`.
4. Leave photo responses alone: they already send `private, max-age=2592000, immutable`, and JPEG is not compressible.

**UI/UX specification.** None.

**Architectural constraints.** No build-time precompression plugin in this task. Do not change the CSP.

**Dependencies.** `QA-001`.

**Files and modules.** `server/src/app.js`, `server/package.json`.

**Edge cases.** Map tiles (PNG) and photos must not be re-compressed: `compression` skips them by content type; assert it. In development the server does not serve the client, so the static rules apply only when `config.isProduction` or under test with a `CLIENT_DIST` override (add `config.clientDist`, default as today).

**Acceptance criteria.**
- [ ] `GET /assets/<main>.js` with `Accept-Encoding: gzip` returns `Content-Encoding: gzip` and under 200 kB.
- [ ] That response has `Cache-Control: public, max-age=31536000, immutable`.
- [ ] `GET /` returns `Cache-Control: no-cache`.
- [ ] JSON from `/api` is compressed when larger than 1 kB.
- [ ] `Permissions-Policy` is present on every response.

**Verification.** API test on headers with a fixture `dist`. Rerun the first-load measurement described in [VERIFICATION_PLAN.md](VERIFICATION_PLAN.md) and record before and after.

**Completion report.** Standard report, plus the measured transfer sizes and time to title on Slow 4G.

---

<a id="ops-002"></a>
## OPS-002 · SQLite durability and backups

**Objective.** Make the single data file safe: concurrent reads while writing, and a backup that can be restored.

**Current state.** Sequelize opens SQLite with default pragmas; no WAL, no busy timeout **[code]**. No backup script or restore procedure exists.

**Required result.** WAL mode on startup; a script that produces a consistent backup of the database and the uploads; a short restore procedure that has been tried.

**Implementation guidance.**
1. `server/src/server.js`, after `authenticate()` and before migrations, when the dialect is `sqlite`: `PRAGMA journal_mode = WAL`, `PRAGMA busy_timeout = 5000`, `PRAGMA synchronous = NORMAL`. Put it in a small `prepareDatabase()` in `config/database.js`.
2. New `server/scripts/backup.js` and script `"backup": "node scripts/backup.js"`: create `<BACKUP_DIR>/<UTC timestamp>/`; write the database with `VACUUM INTO` (a consistent copy while the server runs); copy `UPLOADS_DIR` with `fs.cp`; print the path and sizes. `BACKUP_DIR` defaults to `data/backups`. Keep the newest `BACKUP_KEEP` (default 7) and delete older ones.
3. `README.md`: a "גיבוי ושחזור" section: how to run the backup on a schedule, and the restore steps (stop the server, replace the database file and the uploads directory, start).
4. `.gitignore` already ignores `server/data/`.

**UI/UX specification.** None.

**Architectural constraints.** No external service. The tile cache (`MAP_TILES_DIR`) is not backed up: it can be fetched again.

**Dependencies.** None.

**Files and modules.** `server/src/config/database.js`, `server/src/server.js`, new `server/scripts/backup.js`, `server/package.json`, `server/.env.example`, `README.md`.

**Edge cases.** WAL creates `-wal` and `-shm` files next to the database: mention them in the restore steps. On PostgreSQL (`DATABASE_URL`) the pragmas are skipped and the script prints that it only supports SQLite.

**Acceptance criteria.**
- [ ] After startup, `PRAGMA journal_mode` returns `wal`.
- [ ] `npm run backup -w server` while the server is running produces a database file that opens and has the same row counts.
- [ ] A restore into a fresh directory starts a working server with the same content and photos.
- [ ] Only the newest 7 backups remain.

**Verification.** Run backup and restore against a scratch database with a few memories and photos. Never run the restore test on the real data directory.

**Completion report.** Standard report, plus the backup size and duration for the scratch data.

---

<a id="sec-004"></a>
## SEC-004 · Password minimum 8 and constant-time login

**Objective.** Raise the floor for new passwords and remove the timing difference that reveals whether an email is registered.

**Current state.** `registerSchema` accepts 6 characters. `login` skips `bcrypt.compare` when the user does not exist **[code]**.

**Required result.** New passwords need at least 8 characters. Login takes one bcrypt comparison in every case.

**Implementation guidance.** `auth.validator.js`: `.min(8, 'הסיסמה צריכה להכיל לפחות 8 תווים')` for registration only. `auth.service.js`: compare against a module-level dummy hash when there is no user or no `passwordHash`, then fail. Update the hint under the password field on the sign-up form.

**UI/UX specification.** Hint text on sign-up: "לפחות 8 תווים".

**Architectural constraints.** Do not force existing users to change a 6 or 7 character password.

**Dependencies.** `QA-001`.

**Files and modules.** `server/src/validators/auth.validator.js`, `server/src/services/auth.service.js`, `client/src/components/auth/AuthForm.jsx`.

**Edge cases.** A Google-only account (no hash) trying password login: same generic error, same timing.

**Acceptance criteria.**
- [ ] Registering with 7 characters returns 400 with the Hebrew message.
- [ ] A user created with 6 characters before the change still logs in (seed the row directly in the test).
- [ ] The login path calls `bcrypt.compare` exactly once for an unknown email.

**Verification.** API tests; spy on `bcrypt.compare`.

**Completion report.** Standard report.

---

<a id="fnd-005"></a>
## FND-005 · Accept the user's local "today" in past-date validation

**Objective.** A user in Israel entering today's date shortly after midnight must not be told the date is in the future.

**Current state.** `pastIsoDate` compares against `new Date().toISOString().slice(0, 10)`, the server's UTC date **[code]**. Between 00:00 and 02:00 or 03:00 local time the user's "today" is one day ahead of UTC.

**Required result.** Dates up to one day after the server's UTC date are accepted.

**Implementation guidance.** In `validators/common.js`, compare against the UTC date plus one day, built with `Date.UTC`. Keep the message.

**UI/UX specification.** None.

**Architectural constraints.** Do not send the client's time zone to the server.

**Dependencies.** `QA-001`.

**Files and modules.** `server/src/validators/common.js`.

**Edge cases.** Month and year boundaries (31 December).

**Acceptance criteria.**
- [ ] With the clock at 2026-12-31T23:30Z, `2027-01-01` is accepted and `2027-01-02` is rejected.

**Verification.** Unit test with `vi.useFakeTimers`.

**Completion report.** Standard report.

---

<a id="sec-002"></a>
## SEC-002 · Server-side image pipeline (validate, strip, resize)

**Objective.** The server, not the browser, guarantees that every stored image is a real image, carries no metadata, and has sane dimensions.

**Current state.** `uploadPhoto.js` accepts any file whose declared type is `image/jpeg` and `photo.service.js` writes the bytes unchanged **[code]**. **[tested]**: a JPEG with GPS EXIF uploaded straight to the API was stored byte-identical; plain text declared as JPEG returned 201. The browser client resizes and strips EXIF, but nothing enforces it.

**Required result.** Every upload (memory photo, story image, avatar) is decoded, auto-rotated, limited to 1920px, re-encoded as JPEG without metadata, and its 480px thumbnail is generated on the server. Anything that does not decode is rejected with 400.

**Implementation guidance.**
1. Add `sharp` to the server workspace.
2. New `services/image.service.js` with `process(buffer)` → `{ full, thumb, width, height }`: `sharp(buffer, { failOn: 'error', limitInputPixels: 50_000_000 }).rotate()`; full: `resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true })`; thumb: same with 480 and quality 75. Do not call `withMetadata`. A decode error becomes `AppError.badRequest('הקובץ אינו תמונה תקינה')`.
3. `uploadPhoto.js`: accept `image/jpeg`, `image/png`, `image/webp`. The `thumb` field stays accepted (old clients) and is ignored.
4. `photo.service.js`, `create`: take only the uploaded image, run `imageService.process`, store both results, and set `width` and `height` from the processed image. `takenAt`, `takenOn`, `latitude`, `longitude` still come from the validated form fields.
5. Controllers that call `create` (photo, story, profile avatar): pass the single buffer.
6. Client: `photos.api.js` and the story and avatar uploads stop appending `thumb`. `preparePhoto.js` keeps making its local preview; it is still needed on screen and for face recognition.
7. New `server/scripts/reprocess-photos.js` (`npm run photos:reprocess -w server`): for every `Photo` row, read the stored full image, process it, and write both files back. Flags: `--dry-run` (report only), `--yes` (required to write). It prints a count of processed, unchanged and failed files and never deletes a row.

**UI/UX specification.** None, except the Hebrew error above shown where upload errors already appear.

**Architectural constraints.** `photoStorage.service.js` stays the only code that touches photo files. Coordinates live only in database columns. Never trust client-supplied dimensions or thumbnails.

**Dependencies.** `QA-001`. Run `OPS-002` backups before using the reprocess script on real data.

**Files and modules.** `server/package.json`, new `server/src/services/image.service.js`, `services/photo.service.js`, `middlewares/uploadPhoto.js`, `controllers/photo.controller.js`, `controllers/story.controller.js`, `controllers/profile.controller.js`, new `server/scripts/reprocess-photos.js`; `client/src/api/photos.api.js`, `api/stories.api.js`, `api/profile.api.js`; `CLAUDE.md` (the Photos bullet).

**Edge cases.** EXIF orientation 6 or 8: output must be upright with swapped dimensions. PNG with transparency: flatten on white. Animated WebP: first frame. A 60-megapixel image: rejected by the pixel limit with the same 400. HEIC: not supported by the prebuilt `sharp`; the browser client already skips what it cannot open.

**Acceptance criteria.**
- [ ] The GPS fixture uploaded through the API is stored without an `Exif` segment, in both sizes.
- [ ] Text declared as `image/jpeg` returns 400 and stores nothing (no row, no file).
- [ ] A 4000px image is stored at 1920px on its long side; its thumbnail is 480px.
- [ ] A PNG upload is stored as JPEG and displays.
- [ ] Story and avatar uploads go through the same pipeline.
- [ ] `photos:reprocess --dry-run` changes nothing; with `--yes` it rewrites files and the photos still display.

**Verification.** API tests with fixtures for each case; assert on the stored bytes. The e2e import flow still passes.

**Completion report.** Standard report, plus average processing time per image and the size of `sharp` in `node_modules`.

---

<a id="sec-003"></a>
## SEC-003 · Upload rate limit and storage quota

**Objective.** One signed-in user must not be able to fill the disk.

**Current state.** `POST /api/spaces/:spaceId/photos` has no rate limiter and no quota; each request may carry 10 MB **[code]**.

**Required result.** A limiter on uploads keyed by user, and a per-space storage quota with a clear Hebrew error.

**Implementation guidance.**
1. Migration: add `photos.bytes` (`INTEGER NULL`): the stored size of both files. Set it in `photo.service.create` from the processed buffers. Extend `reprocess-photos.js` to fill it for old rows.
2. `config/index.js`: `uploads.quotaBytes` from `STORAGE_QUOTA_MB` (default 5120; 0 means unlimited). Document it in `.env.example` and the README table.
3. `photo.service.create`: before storing, `SUM(bytes)` for the space; if the sum plus the new files exceeds the quota, throw `new AppError(413, 'נגמר המקום לתמונות ביומן הזה', { code: 'quota_exceeded' })`.
4. `rateLimiters.js`: `photoUploadLimiter`, 1500 per hour, `keyGenerator: (req) => req.user.id`. Apply it in `photo.routes.js`, and to the story and avatar uploads.
5. Client: the import flow and the photo field (`MEM-001`) show the server message and stop sending more files after a `quota_exceeded`.

**UI/UX specification.** In the import progress card, replace the progress text with the error message and one button, "להמשיך עם מה שעלה".

**Architectural constraints.** The quota is per space, not per user. Old rows with `bytes = NULL` count as 0 until reprocessed; say so in the README.

**Dependencies.** `SEC-002` (sizes come from the pipeline).

**Files and modules.** New migration; `models/Photo.js`, `services/photo.service.js`, `middlewares/rateLimiters.js`, `routes/photo.routes.js`, `routes/story.routes.js`, `routes/profile.routes.js`, `config/index.js`, `.env.example`, `README.md`; `client/src/features/photos/usePhotoImport.js`, `pages/PhotoImportPage.jsx`.

**Edge cases.** An import of 1,000 photos is legitimate (`MAX_IMPORT_PHOTOS`): the limiter must allow it. Deleting photos frees quota immediately. A moved memory moves its bytes to the other space.

**Acceptance criteria.**
- [ ] With `STORAGE_QUOTA_MB=1`, the upload that crosses 1 MB returns 413 with `details.code: 'quota_exceeded'`, and nothing is stored for it.
- [ ] Deleting a photo allows the next upload.
- [ ] The limiter counts per user, not per IP.

**Verification.** API tests with a tiny quota. E2E: the import shows the message.

**Completion report.** Standard report.

---

<a id="fnd-004"></a>
## FND-004 · Trash: restore deleted memories and events for 30 days

**Objective.** In a space two people share, a deletion must be reversible.

**Current state.** Deleting a memory removes the row and its photo files at once (`memory.service.remove`) **[code]**. Either partner can delete any shared memory. There is no undo.

**Required result.** Deleting a memory or an event moves it to a trash. Both partners can see what was deleted, by whom, and restore it for 30 days. After that it is purged with its files. A deleted item is invisible everywhere else, including public links and feeds.

**Implementation guidance.**
1. Migration: `deleted_at` (`DATETIME NULL`, indexed) and `deleted_by` (`UUID NULL`) on `memories` and `events`.
2. `Memory` and `Event`: `paranoid: true`, plus `deletedBy`.
3. `spaceScopedCrud.service.js`: `remove(space, id, userId)` sets `deletedBy` and soft-deletes. Add `restore(space, id)`, `listDeleted(space, userId)` (same space scope as `list`, `paranoid: false`, `deletedAt` within 30 days) and `purge(space, id)`.
4. `memory.service.js`: `remove` no longer deletes photos or tags. It still deletes stories that point at the memory (`refMemoryId`). `purge` does what `remove` does today, then `destroy({ force: true })`.
5. Routes: `GET /spaces/:spaceId/trash` → `{ memories, events }`, each item with `deletedAt`, `deletedByName`, `daysLeft`; `POST /spaces/:spaceId/memories/:id/restore`, `POST /spaces/:spaceId/events/:id/restore`; `DELETE /spaces/:spaceId/trash/memories/:id` and `/trash/events/:id` for "delete forever".
6. `server.js` cleanup: purge items whose `deleted_at` is older than 30 days.
7. Review every read of memories that does not go through the model's default scope: `socialMemory.service.js`, `audience.service.js`, `socialPhoto.service.js`, `engagement.service.js`, `tag.service.js`, `story.service.js`, `privacy.service.js`, notifications. Each must ignore deleted memories.
8. Client: after a delete, the toast gets an action, "ביטול", for 6 seconds (extend `ToastContext` with an optional `{ label, run }`). New page `/trash`, "סל המחזור", linked from settings: two lists with a "שחזור" button per row and "מחיקה לצמיתות" behind a confirm dialog.

**UI/UX specification.** Trash rows use `.list.grouped`: thumbnail or date tile, title, and a sub line "נמחק על ידי {name} · יימחק לצמיתות בעוד {n} ימים". Empty state: "הסל ריק. מה שנמחק מחכה כאן 30 יום." The delete confirmation text becomes "להעביר לסל המחזור? אפשר לשחזר במשך 30 יום."

**Architectural constraints.** Visibility stays in `audience.service.js`: add the deleted check there, not in controllers. Photos of a deleted memory are served only to space members. Ideas are not part of the trash.

**Dependencies.** `QA-002`, `MEM-002` (both change `spaceScopedCrud.service.js` and `memory.service.js`; and once the reading view exists, a deleted memory must show its not-found state there).

**Files and modules.** New migration; `models/Memory.js`, `models/Event.js`, `services/spaceScopedCrud.service.js`, `controllers/spaceScopedCrud.controller.js`, `services/memory.service.js`, the services listed in step 7, new `routes/trash.routes.js`, `routes/space.routes.js`, `server.js`; `client/src/context/ToastContext.jsx`, new `pages/TrashPage.jsx`, `router/AppRouter.jsx`, `pages/SettingsPage.jsx`, `features/memories/MemoryForm.jsx`, `features/events/EventForm.jsx`; `CLAUDE.md`.

**Edge cases.** A public memory is deleted: its `/m/:id` link and its photos return 404 at once, likes and comments come back with a restore. A memory deleted in the couple space is listed in both partners' trash. Disconnecting the couple hides its trash with the space. Restoring into a space that hit its quota: allowed (nothing new is stored). A yearly event deleted and restored keeps its date.

**Acceptance criteria.**
- [ ] A deleted memory is absent from the journal list, the map, the feed, the profile, `/api/social/memories/:id` and `/api/social/photos/:id/file`.
- [ ] Restore brings it back with photos, tags, likes and comments.
- [ ] The partner sees the deleted item and who deleted it.
- [ ] Items older than 30 days are purged with their files by the cleanup job (test with a fake clock).
- [ ] "Delete forever" removes the row and the files immediately.
- [ ] The undo action in the toast restores the item.

**Verification.** API tests for every read path in step 7, before and after restore. E2E: delete, undo; delete, restore from the trash page.

**Completion report.** Standard report, plus the list of read paths reviewed and the test that covers each.

---

<a id="sec-005"></a>
## SEC-005 · AI notice and per-import consent

**Objective.** Photos leave the server for an AI service only when the user chose that, knowing what is sent.

**Current state.** When `ANTHROPIC_API_KEY` is set, `photoImport.service.js` sends up to three thumbnails per moment to the AI describer. No string in the client mentions it **[code]**.

**Required result.** The import screen shows a clear, optional choice, off by default. Without it, no request reaches the describer.

**Implementation guidance.**
1. `GET /api/auth/config` adds `aiAvailable: aiDescriber.isEnabled()`.
2. `planPhotoImportSchema` adds `useAi: z.boolean().default(false)`. `photoImport.service.js` calls the describer only when `useAi` is true and the describer is enabled.
3. Client: `PhotoPicker.jsx` shows the choice only when `aiAvailable`. `usePhotoImport.js` sends `useAi`. Remember the last choice in `localStorage` (`zugi:import-ai`), guarded with try/catch like `SpaceContext`.

**UI/UX specification.** A `.check` row under the mode chips: label "לתת ל־AI לכתוב כותרת ותיאור לכל רגע". Below it, in `.muted`: "עד 3 תמונות מוקטנות מכל רגע יישלחו לשירות Claude של Anthropic. בלי זה, הכותרות נבנות מהמקום ומהתאריך."

**Architectural constraints.** The import must keep working without AI, as `CLAUDE.md` requires. No AI call may happen outside this consent path.

**Dependencies.** `QA-002`.

**Files and modules.** `server/src/services/auth.service.js` (`getPublicConfig`), `validators/photo.validator.js`, `services/photoImport.service.js`; `client/src/context/AuthContext.jsx`, `features/photos/PhotoPicker.jsx`, `features/photos/usePhotoImport.js`; `CLAUDE.md` (the AI bullet).

**Edge cases.** Storage blocked: the choice simply starts off each time. The server has no key: no row is shown and `useAi` is ignored.

**Acceptance criteria.**
- [ ] With the describer enabled and `useAi` false or missing, the describer is never called (assert with a stub).
- [ ] With `useAi` true, behavior is as today.
- [ ] The row is hidden when `aiAvailable` is false.

**Verification.** API test with `vi.mock` on `aiDescriber.service.js`. E2E: toggle visible and persisted.

**Completion report.** Standard report.

---

<a id="com-001"></a>
## COM-001 · Report content and remove it

**Objective.** Someone who sees something harmful in the community can report it, and the person who runs the server can hide it from everyone.

**Current state.** Only a personal block exists. There is no report, no way to remove another person's content, and no limit on public reads (findings S6 and S13) **[code]**.

**Required result.** "דיווח" on a memory, a comment, a story and a profile. A tool on the server's own computer lists the open reports, and hides the content or leaves it. Hidden content disappears from everyone except the members of its space.

**Implementation guidance.**
1. A new migration: the table `reports` (`id`, `reporter_profile_id` with `ON DELETE CASCADE`, `target_type`: `memory` / `comment` / `story` / `profile`, `target_id`, `reason`: `sexual` / `harassment` / `private_info` / `spam` / `other`, `note` up to 500 characters, `status`: `open` / `hidden` / `left`, `created_at`, `handled_at`), unique on reporter and target. A nullable `hidden_at` on `memories`, `memory_comments`, `stories` and `profiles`.
2. `POST /api/spaces/:spaceId/reports`, behind `loadActingProfile` and `socialWriteLimiter`. The target must be something this viewer can see through `audienceService`, otherwise 404. Reporting your own content is a 400. Reporting the same thing again updates the reason and answers the same.
3. Hiding lives only in `audience.service.js`: `canSeeProfile`, `canSeeMemory`, `canSeeStory` and `isListed` refuse anything hidden to everyone but its space's members, and a where-condition `notHidden()`, like `notInTrash()`, serves the lists made in SQL. A hidden profile hides all of its content. A hidden comment is left out with its replies, and out of the counts.
4. The tool: `server/scripts/reports.js` and `reports.cmd` in the root, built like `set-password.js` and `reset-password.cmd`. For each open report it prints the kind, the reason, the note, the handle of the owner and the beginning of the text, and asks: to hide, to leave, or to decide later. It can also list what is hidden and show it again.
5. `socialReadLimiter` on `/api/social`: 300 requests a minute for each address, photos not counted.

**UI/UX specification.** "דיווח" goes beside the other actions of each kind (in its menu, where there is one), only for signed-in viewers and never on your own content. It opens a small `Modal`: the reasons as a list to choose from, an optional note, and "שליחה". Then a toast: "תודה, הדיווח התקבל". The dialog also offers to block the profile. The members of the space see a quiet note on their own hidden content: "הוסתר מהקהילה בעקבות דיווח".

**Architectural constraints.** No administrator role inside the web app: the roadmap first suggested `ADMIN_EMAILS`, but email addresses aren't verified here (`ACC-003`), so anyone could sign up with a listed address that has no account yet. The computer that runs the server is the authority. Reports keep no copy of the content. The reported person is never told who reported.

**Dependencies.** `DEC-001` (decided: freeze; safety tools only).

**Files and modules.** The migration, new `models/Report.js`, `report.validator.js`, `report.service.js`, `report.controller.js`, `report.routes.js`; `audience.service.js` and the services that list social content; `rateLimiters.js`; `server/scripts/reports.js`, `reports.cmd`; `client/src/api/reports.api.js`, `features/social/ReportDialog.jsx` and the places that open it; `docs/HOME_SERVER.md`.

**Edge cases.** Content that was deleted after it was reported: the tool says so and closes the report. Making hidden content public again doesn't bring it back. A story that recommends a hidden profile, or points at a hidden memory, isn't shown. Link previews (`sharePreview.service.js`) and photos (`socialPhoto.service.js`) follow the same rules. Notifications about hidden content.

**Acceptance criteria.**
- [ ] Each of the four kinds can be reported once by each profile, and only by someone who can see it.
- [ ] After hiding, the content is missing from: its page, the profile, both feeds, comments and counts, stories, photos, link previews, tags and the directory. A test goes over all of them, like `everywhere` in `trash.test.js`.
- [ ] Its space's members still see it, with the note.
- [ ] A signed-out visitor can't report.
- [ ] Tests of the tool run on a temporary database only.

**Verification.** API tests in a new `reports.test.js` and in `visibility.test.js`, a test of the script on a temporary database like `set-password.test.js`, and a browser test of the dialog.

**Completion report.** Standard report.

---

<a id="com-002"></a>
## COM-002 · Community feature flags

**Objective.** Parts of the community can be switched off without deleting code or content.

**Current state.** Everything is always on **[code]**.

**Required result.** `FEATURE_STORIES`, `FEATURE_TAGS` and `FEATURE_EXPLORE`. Each is on unless it is set to `off`, so nothing changes by itself.

**Implementation guidance.**
1. `config/index.js`: `features: { stories, tags, explore }`, read the way `MAP_TILES` is.
2. A middleware `requireFeature(name)` answers 404. Stories: the space's story routes and a profile's stories. Tags: the tag routes, a profile's tagged memories, and a memory's `PUT .../tags`. Explore: the `explore` feed and the directory.
3. While tags are off, the answers about a memory or a story carry no tags. Notifications of a feature that is off aren't listed or counted.
4. `GET /api/auth/config` adds `features`. The client reads them where it already reads `aiAvailable`, and leaves out: the stories bar and its composer, the tag pickers and the tagged tab, the "גילוי" tab and `ProfileSuggestions`.

**UI/UX specification.** What is off is simply not there: no disabled buttons and no explanations. A direct address to it shows the usual "not found" page.

**Architectural constraints.** Nothing stored is changed or deleted: switching back on restores everything. Expired stories are still cleaned.

**Dependencies.** `DEC-001`, `COM-001` (both touch the same screens).

**Files and modules.** `config/index.js`, new `middlewares/requireFeature.js`, the story, tag, social, feed and memory routes, `notification.service.js`, the auth configuration's answer, `server/.env.example`, the client's social pages.

**Edge cases.** A public story that exists when stories are switched off. With explore off, a profile opens by its address as usual. The feed with only "following" has no tabs.

**Acceptance criteria.**
- [ ] For each flag: the API answers 404 and the interface has no entry to it. With the flag on again, the old content is back.
- [ ] With no flags set, every existing test passes unchanged.

**Verification.** API tests that start the app with each flag off, and one browser test that replaces the answer of `/api/auth/config`.

**Completion report.** Standard report.

---

# Stage 3 · The memory experience

<a id="ux-003"></a>
## UX-003 · One accessible dialog system

**Objective.** Every overlay in the app manages focus correctly, confirmations match the design, and unsaved text is protected.

**Current state.** `Modal.jsx` is a `div` with `role="dialog"`. **[tested]**: on open, focus stays on the opener; one Tab leaves the dialog; on close, focus is not restored. Ten call sites use `window.confirm` **[code]**. Clicking the backdrop discards a half-written form. `PhotoLightbox` and `StoryViewer` are separate layers that share only `useModalLayer`.

**Required result.**
1. `Modal`, `PhotoLightbox` and `StoryViewer` are native `<dialog>` elements opened with `showModal()`: the browser traps focus, makes the page inert and restores focus.
2. A `ConfirmDialog` and a `useConfirm()` hook replace every `window.confirm`.
3. Closing a dialog whose form changed asks first.

**Implementation guidance.**
1. Replace `useModalLayer` with `useDialog(ref, onClose)` in `components/common/Modal.jsx`: in an effect, `if (!dialog.open) dialog.showModal()`; lock body scroll with a counter; on `cancel` (Escape), `preventDefault()` and call `onClose`; on unmount, `dialog.close()` and release the lock. Remove the custom stack and the `keydown` listener: the browser closes only the top dialog.
2. `Modal`: render `<dialog className="modal" aria-labelledby={titleId}>` through the existing portal. Close on a click whose target is the dialog element itself (the backdrop area). The title is `<h2 id={titleId} tabIndex={-1} autoFocus>` so focus lands on it, not on the first input (no keyboard pops up on phones).
3. CSS: reset the dialog (`padding: 0; border: 0; background: none; max-width: none; max-height: none; width: 100%; height: 100%`), move the scrim to `.modal::backdrop`, keep `.modal-card` and the sheet animation.
4. New `components/common/ConfirmDialog.jsx` and a `ConfirmProvider` mounted in `AppLayout` and `PublicLayout`. `useConfirm()` returns `confirm({ title, body, confirmLabel, tone }) → Promise<boolean>`. Replace all ten `window.confirm` calls.
5. Unsaved guard: `Modal` provides a context with `setDirty(boolean)`. A `useDirtyGuard(isDirty)` hook in `EventForm`, `MemoryForm`, `IdeaForm` and `StoryComposer` reports whether the form differs from its initial values. When closing a dirty dialog, ask "לצאת בלי לשמור?" with "להמשיך לערוך" (primary) and "לצאת בלי לשמור" (danger).
6. Convert `PhotoLightbox` and `StoryViewer` to `useDialog`. Keep their look.

**UI/UX specification.** `ConfirmDialog`: max width 400px, title (1.2rem, weight 800), one sentence of body in `--ink-2`, two buttons side by side: the action (`.btn`, or `.btn.danger` when `tone: 'danger'`) and "ביטול" (`.btn.ghost`). Focus starts on "ביטול" for destructive actions. On phones it is a centered card, not a bottom sheet.

**Architectural constraints.** No focus-trap library. Forms inside dialogs keep calling `e.stopPropagation()` on submit. `AppLayout` still refreshes data when a dialog closes.

**Dependencies.** `QA-002` (keyboard behavior is verified end to end).

**Files and modules.** `client/src/components/common/Modal.jsx`, new `ConfirmDialog.jsx`, `components/layout/AppLayout.jsx`, `PublicLayout.jsx`, `features/photos/PhotoLightbox.jsx`, `features/stories/StoryViewer.jsx`, the forms in step 5, the ten call sites (`PartnerCard.jsx`, `EventForm.jsx`, `MemoryForm.jsx`, `CommentsSection.jsx`, `StoryViewer.jsx`, `PhotoImportPage.jsx` twice, `PrivacyPage.jsx` twice, `ProfilePage.jsx`), `styles/global.css`, `CLAUDE.md` (the "Modals stack" bullet).

**Edge cases.** React StrictMode runs effects twice: guard `showModal`. A dialog opened from inside another (the go-public form, the lightbox from the memory form): Escape closes only the inner one. The Leaflet map behind an open dialog must not receive keys. The toast is outside the dialog and inert while one is open: show save results after the dialog closes, as today.

**Acceptance criteria.**
- [ ] With a dialog open, 30 Tab presses never move focus outside it.
- [ ] Closing returns focus to the control that opened it.
- [ ] Escape with two stacked dialogs closes only the top one.
- [ ] `grep -r "window.confirm" client/src` finds nothing.
- [ ] Typing in the memory form and clicking the backdrop asks before closing; an untouched form closes at once.
- [ ] axe finds no violations on an open dialog.

**Verification.** E2E keyboard test on desktop Chromium and WebKit. The existing dialog flows in the e2e suite still pass.

**Completion report.** Standard report, plus any WebKit or Firefox difference in `<dialog>` behavior.

---

<a id="a11y-002"></a>
## A11Y-002 · Contrast tokens

**Objective.** All text meets WCAG AA contrast.

**Current state.** **[tested]** Links in `--accent` (`#c8406c`) on the cream page (`#f6f2ee`): 4.27:1. Days outside the month (`.cal-cell.outside`, `opacity: .35`): 2.1:1. Month label in the date tile (`--tone` on `--tone-soft`, 10.9px): 4.15 to 4.49:1. Required: 4.5:1.

**Required result.** Three small token changes; no visual redesign.

**Implementation guidance.** In `global.css`:
1. Add `--link: var(--accent-ink);` (`#a8335a`, about 5.7:1 on cream). Use it for `a`, `.section-title a`, `.link-btn`, and every other rule that colors **text** with `var(--accent)`. Hover: underline, same color.
2. `.cal-cell.outside { opacity: 1; }`, `.cal-cell.outside .cal-num { color: var(--ink-3); }`, `.cal-cell.outside .cal-chips { opacity: .6; }`.
3. Add `--tone-ink` to each `.tone-*` class, a darker shade of its tone, and use it for `.date-tile .dt-month`. Start from: anniversary `#a32a55`, birthday `#8a4a05`, met `#5a3fa8`, date `#932c76`, trip `#0f6657`, other `#50566b`; adjust until each passes on its `--tone-soft`.
4. `.carousel-count`: raise the background alpha from `.55` to `.7`.

**UI/UX specification.** Icons, dots and fills keep `--accent` and `--tone`. Only text changes.

**Architectural constraints.** No new colors outside the tokens. Update the Design system bullet in `CLAUDE.md` with `--link` and `--tone-ink`.

**Dependencies.** None.

**Files and modules.** `client/src/styles/global.css`, `CLAUDE.md`.

**Edge cases.** White text on `--rose` buttons is 4.9:1 and stays. Text over photos is exempt but must sit on a shade.

**Acceptance criteria.**
- [ ] axe reports no `color-contrast` violation on login, home, memories, events, ideas, feed, notifications, privacy, settings, more, couple and import at 390px.
- [ ] Screenshots before and after show no layout change.

**Verification.** The a11y e2e spec without `color-contrast` in its allow-list.

**Completion report.** Standard report, plus the final `--tone-ink` values and their measured ratios.

---

<a id="a11y-003"></a>
## A11Y-003 · Touch targets, accessible names, landmarks

**Objective.** Comfortable targets on touch screens and correct semantics for keyboard and screen-reader users.

**Current state.** **[tested]** On a 390px phone: text links 18px tall, `.back-link` 23px, photo arrows 30px, map zoom 34px, `.btn.small` 36px, `.icon-btn` 38px, `.post-action` 38px, `.vis-chip` 38px, tabs 39px, bell 42px, calendar event dots 7px. axe: `label-content-name-mismatch` (like button, story bubble), `scrollable-region-focusable` (`.carousel-track`), `target-size` (calendar dots), `definition-list` and `dlitem` (`/privacy`), `aria-prohibited-attr` (`.avatar-badge`), `landmark-one-main` (login, register), `page-has-heading-one` (`/m/:id`), `heading-order` (`/ideas`), `region` (the journal switch outside any landmark). No skip link.

**Required result.** No interactive element under 44px on touch devices, and none of the rules above reported.

**Implementation guidance.**
1. `global.css`: add `--hit: 44px` and one block:
   ```css
   @media (pointer: coarse) {
     .btn.small, .tabs button, .post-action, .vis-chip, .community-nav a { min-height: var(--hit); }
     .icon-btn, .bell, .slide-arrow, .photo-map .leaflet-bar a { width: var(--hit); height: var(--hit); }
     .link-btn, .section-title a, .back-link { display: inline-flex; align-items: center; min-height: var(--hit); }
   }
   ```
   Where growing the box would shift the layout (`.section-title`), compensate with negative block margins.
2. Add a `.sr-only` utility. Like button: remove `aria-label`, add `<span className="sr-only">לייק</span>` beside the visible count. Story bubble: the accessible name must contain the visible label.
3. `PhotoCarousel.jsx`: the track gets `tabIndex={0}`, `role="group"`, `aria-label="תמונות החוויה"`, and ArrowLeft and ArrowRight move like the arrow buttons (RTL: left is next).
4. `MonthView.jsx`: measure the calendar's width with a `ResizeObserver` hook. Under 480px render event dots as `<span aria-hidden="true">` instead of buttons, and add the count to the day button's label ("10 בדצמבר 2026, 2 אירועים"). Remove the container-query rules this replaces.
5. Landmarks: a skip link, "דילוג לתוכן", as the first focusable element in `AppLayout` and `PublicLayout`, targeting `<main id="main" tabIndex={-1}>`. `AuthLayout` wraps its card in `<main>`. On phones, `TopBar` and `SpaceSwitch` share one `<header>`.
6. `MemoryPage.jsx`: the post title is the page's `h1`. `IdeasPage.jsx`: fix the heading levels. `PrivacyPage.jsx`: each number is a `<div>` holding `<dt>` and `<dd>` directly under `<dl>`, with the link inside `<dd>`. `.avatar-badge`: add `role="img"`.

**UI/UX specification.** Nothing changes visually on desktop. On phones, small buttons grow from 36px to 44px tall. The skip link is visible only when focused: top-start corner, `.btn.small` style.

**Architectural constraints.** No change to the desktop look. Do not make dots clickable in the compact month view: the day cell is the target.

**Dependencies.** `UX-003` (both change shared controls and `global.css`; do this second).

**Files and modules.** `client/src/styles/global.css`, `features/social/FeedMemoryCard.jsx`, `features/stories/StoriesBar.jsx`, `features/social/PhotoCarousel.jsx`, `features/calendar/MonthView.jsx`, `features/calendar/CalendarEventChip.jsx`, `components/layout/AppLayout.jsx`, `PublicLayout.jsx`, `TopBar.jsx`, `components/auth/AuthLayout.jsx`, `pages/MemoryPage.jsx`, `pages/IdeasPage.jsx`, `pages/PrivacyPage.jsx`, `features/social/Avatar.jsx`.

**Edge cases.** A laptop with a touch screen reports `pointer: fine`: unchanged. The lightbox arrows are already 44px. Double-tap to like on a photo must still work after the carousel becomes focusable.

**Acceptance criteria.**
- [ ] On the phone project, no `a` or `button` in `main`, the top bar or the bottom bar is under 44px in either dimension on home, memories, events, feed and privacy (text inside a paragraph excepted).
- [ ] axe reports none of the ten rules listed above.
- [ ] Tab from the address bar reaches "דילוג לתוכן" first, and Enter moves focus to the page content.
- [ ] Arrow keys move the feed carousel.

**Verification.** The a11y e2e spec with an empty allow-list, plus a size assertion on the five pages.

**Completion report.** Standard report, plus a list of any target left under 44px and why.

---

<a id="ux-001"></a>
## UX-001 · Event rows on phones

**Objective.** Event rows read cleanly at 360 to 390px.

**Current state.** **[observed]** `EventRow` is a flex row: date tile, body, days pill. At 390px the pill squeezes the body, the type icon wraps to its own line and the date breaks in two.

**Required result.** On phones the pill sits under the text, and the date line never wraps.

**Implementation guidance.** In `EventRow.jsx`, wrap the date text in `<span className="sub-text">`. In `global.css`:
```css
.event-row { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-areas: "tile body" "tile pill"; gap: 6px 14px; align-items: start; }
.event-row .date-tile { grid-area: tile; }
.event-row .body { grid-area: body; }
.event-row .days-pill { grid-area: pill; justify-self: start; }
.event-row .sub { flex-wrap: nowrap; min-width: 0; }
.event-row .sub-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
```
and inside the 768px media query restore the single row: `.event-row { display: flex; align-items: center; }`.

**UI/UX specification.** Line 1: title, up to two lines. Line 2: type icon and date on one line, truncated with an ellipsis if needed. Line 3: the days pill, aligned to the start. From 768px up: unchanged.

**Architectural constraints.** CSS and one wrapper span only.

**Dependencies.** None.

**Files and modules.** `client/src/features/events/EventRow.jsx`, `client/src/styles/global.css`.

**Edge cases.** Past events have no pill: the grid's second row is empty and collapses. Long titles. The partner label after the date ("· משותף").

**Acceptance criteria.**
- [ ] At 360px and 390px no icon stands alone on a line and no text is clipped without an ellipsis.
- [ ] At 1440px the row looks as before.

**Verification.** Screenshots of `/events` at 360px, 390px and 1440px, before and after.

**Completion report.** Standard report with the screenshots' paths.

---

<a id="ux-006"></a>
## UX-006 · Small polish: active community link in view, tablet feed width

**Objective.** Two small visual defects found in the audit.

**Current state.** **[observed]** On `/privacy` at 390px the active pill of `CommunityNav` is half off-screen. At 820px a feed post spans about 730px, so one photo fills the viewport.

**Required result.** The active community link is always fully visible. Between 768px and 1023px the feed column is at most 640px wide and centered.

**Implementation guidance.** `CommunityNav.jsx`: a ref on the `nav` and an effect on `pathname` that calls `scrollIntoView({ inline: 'center', block: 'nearest' })` on `a.on`. `global.css`: `@media (min-width: 768px) and (max-width: 1023px) { .feed-main { max-width: 640px; margin-inline: auto; } }`.

**UI/UX specification.** No animation on the scroll.

**Architectural constraints.** None.

**Dependencies.** None.

**Files and modules.** `client/src/components/layout/CommunityNav.jsx`, `client/src/styles/global.css`.

**Edge cases.** `scrollIntoView` must not scroll the page vertically (`block: 'nearest'`).

**Acceptance criteria.**
- [ ] On `/privacy` at 390px the active pill's box is inside the viewport.
- [ ] At 820px a feed photo is at most 640px wide.

**Verification.** Two screenshots.

**Completion report.** Standard report.

---

<a id="mem-001"></a>
## MEM-001 · Photos in the memory form

**Objective.** A memory can get photos when it is created or edited by hand, and photos can be removed and reordered.

**Current state.** `MemoryForm.jsx` only displays existing photos. `createMemorySchema` has no photo field. Photos become part of a memory only through the photo import **[code]**. Photos are ordered by `takenAt`; the first is the cover.

**Required result.** The form starts with a photo area. Saving attaches the chosen photos in the chosen order; photos removed in the form are deleted on save.

**Implementation guidance.**
1. Migration: `photos.position` (`INTEGER NULL`). Backfill existing attached photos per memory by `taken_at`, then `created_at`. The memory include orders by `position`, then `takenAt`. The photo import sets `position` when it saves a moment. The backfill only fills the new column and `down` drops it, so nothing is lost and no escalation is needed.
2. `memory.validator.js`: `photoIds: z.array(uuid).max(50).optional()` on create and update. Meaning: the complete, ordered list of the memory's photos. Omitted on update: photos unchanged.
3. `memory.service.js`: `create` and `update` run in one transaction. Each id must be a `memory` photo that is either already attached to this memory, or staged (`memoryId` null) and created by this user in one of their active spaces. Attach, set `spaceId` to the memory's space, set `position` to the index. Photos of the memory that are not in the list are deleted (rows in the transaction, files after commit). Any other id is a 400.
4. New route `GET /spaces/:spaceId/photos/:id/place` → `{ place }` from `geocodingService.placeName` for that photo's coordinates (null when unknown or geocoding is off).
5. Client: new `features/photos/PhotoField.jsx` used by `MemoryForm`. It prepares each file with `preparePhoto`, uploads it with `photosApi.upload(currentSpace.id, …)`, and holds `{ id, previewUrl, status }` per photo. `MemoryForm` sends `photoIds`.

**UI/UX specification.**
- At the top of the form: a dashed drop area, 96px tall, camera icon and "הוספת תמונות". It opens the file picker (`accept="image/*" multiple`).
- Chosen photos: a three-column grid of square thumbnails. Each has a remove button (44px, top corner) and shows a spinner overlay while uploading or "נכשל, לנסות שוב" on error. The first is labeled "שער"; every other photo has "להפוך לשער" in a small menu, which moves it first.
- While any upload runs, "שמירה" is disabled and reads "מעלה תמונות…".
- If the date field was not touched, it takes the first photo's capture date. If the place field is empty and the first located photo has a place name, show under the field: "צולם ב{place}." with a `link-btn` "להשתמש".
- Photos the browser cannot open: one line, "לא הצלחנו לפתוח {n} תמונות", as the import does.

**Architectural constraints.** Reuse `preparePhoto.js` and the existing upload endpoint; no second upload path. A memory owns its photos: deleting or moving it keeps working as documented in `CLAUDE.md`. Face recognition is not involved.

**Dependencies.** `SEC-002` (the upload contract changes there), `QA-002`.

**Files and modules.** New migration; `server/src/models/Photo.js`, `validators/memory.validator.js`, `services/memory.service.js`, `services/photoImport.service.js`, `routes/photo.routes.js`, `controllers/photo.controller.js`; `client/src/features/memories/MemoryForm.jsx`, new `features/photos/PhotoField.jsx`, `api/photos.api.js`, `styles/global.css`; `CLAUDE.md`.

**Edge cases.** The user ticks "לשתף גם ביומן הזוגי" after uploading: the staged photos move to the couple space on save (step 3). The form is closed without saving: delete the staged uploads on a best-effort basis; the daily cleanup removes the rest. The quota is reached (`SEC-003`): show the server message on that photo. Fifty-one photos: the picker stops at fifty with a note. Editing a memory in the personal journal that lives in the couple space: use the memory's own `spaceId`, as the form already does.

**Acceptance criteria.**
- [ ] Creating a memory with two photos shows them on its card, in the given order.
- [ ] Removing one photo in the edit form and saving deletes its row and both files.
- [ ] "להפוך לשער" changes the cover on the card and on the map pin.
- [ ] A photo id from another user's space is rejected with 400.
- [ ] Omitting `photoIds` on update leaves photos untouched.
- [ ] The date suggestion applies only when the date was not edited.

**Verification.** API tests for attach, detach, reorder, foreign ids and the omitted case. E2E: create with two fixture photos, reopen, remove one.

**Completion report.** Standard report.

---

<a id="mem-002"></a>
## MEM-002 · Memory reading view

**Objective.** Opening a memory shows the memory, not a form.

**Current state.** A memory card opens the edit dialog (`openDialog('memory', m)`) **[observed]**. There is no endpoint for a single memory inside the journal; `/m/:id` is the social page.

**Required result.** A page at `/memories/:id` presents the memory for reading. Cards, map pins and (later) the "היום לפני" strip link to it. Editing opens from it.

**Implementation guidance.**
1. Server: `GET /spaces/:spaceId/memories/:id` → the memory as in the list, plus `previousId` and `nextId` (the neighbors by `date`, then `createdAt`, in the same scope as the list: the personal journal includes the couple space). Add `get(space, userId, id)` to `spaceScopedCrud.service.js` and use it from `memory.service.js`.
2. Client: `memoriesApi.get(spaceId, id)`; new `pages/MemoryViewPage.jsx` registered at `/memories/:id` inside `AppLayout` (declare it after `/memories/import`).
3. `MemoryCard`: the `.memory-open` layer becomes a `Link` to the page. `HomePage` passes `onOpen={(m) => navigate(`/memories/${m.id}`)}` to `PhotoMap`.
4. `MemoriesPage`: remember the scroll position when leaving and restore it when the user comes back. Add a `btn small ghost` "הפתיעו אותי" (icon `shuffle`) that opens a random memory from the loaded list.
5. The view's "עריכה" calls `openDialog('memory', memory)`. After a delete, navigate to `/memories`.

**UI/UX specification.**
- **Phone.** Photos first, edge to edge, in the existing `PhotoCarousel` (without the double-tap like), tapping a photo opens `PhotoLightbox`. Then: title as `h1` (1.5rem, weight 800); a meta line with date, place (map-pin icon) and the mood emoji; the text at 1.05rem with line height 1.75, full length. Then a row of actions: "עריכה" (`btn small ghost`), the `VisibilityPicker`, and, when shared, a link "לדף המשותף". At the bottom: two links, "הקודמת" and "הבאה", with the neighbor's direction arrows (RTL: next is on the left).
- **Desktop.** Max width 1080px, two columns: photos on the right, sticky; the story on the left. Without photos: one centered column of 680px.
- **No photos.** A 16:9 block with `--grad` and the mood emoji at 3rem.
- **Not found.** `EmptyState` with "החוויה לא נמצאה" and a link back to the list.
- A back link "לכל החוויות" above the title on phones.

**Architectural constraints.** Read access follows the journal rule: members only, through the space-scoped service. Nothing social here except the link to `/m/:id`. Do not duplicate `PhotoLightbox` or `PhotoCarousel`: add props.

**Dependencies.** `QA-002`.

**Files and modules.** `server/src/services/spaceScopedCrud.service.js`, `services/memory.service.js`, `controllers/memory.controller.js`, `routes/memory.routes.js`; `client/src/api/memories.api.js`, new `pages/MemoryViewPage.jsx`, `router/AppRouter.jsx`, `pages/MemoriesPage.jsx`, `pages/HomePage.jsx`, `features/memories/MemoryCard.jsx`, `features/social/PhotoCarousel.jsx`, `styles/global.css`; `CLAUDE.md`.

**Edge cases.** A memory from the couple space opened from the personal journal: found. The partner deletes the memory while it is open: the next refresh shows the not-found state. One memory only: no previous or next links. The journal switch while on the page: if the memory is not visible in the other journal, go to `/memories`.

**Acceptance criteria.**
- [ ] Clicking a card or a map pin opens `/memories/:id` and shows no form fields.
- [ ] Previous and next follow the list order and stop at the ends.
- [ ] "עריכה" opens the existing dialog; saving updates the page.
- [ ] Another user's memory id returns 404.
- [ ] Returning to the list restores the scroll position.
- [ ] The page has exactly one `h1` and passes axe.

**Verification.** API tests for the endpoint and its neighbors in both journals. E2E: open, next, edit, back.

**Completion report.** Standard report with screenshots at 390px and 1440px.

---

<a id="ux-002"></a>
## UX-002 · "אנחנו" page replaces the partner page

**Objective.** The one page dedicated to the relationship celebrates it instead of offering to end it.

**Current state.** **[observed]** `/couple`, when paired, shows `PartnerCard`: one line of text and a full-width "ניתוק היומן הזוגי" button.

**Required result.** When paired, `/couple` is "אנחנו": the couple, their time together, their milestones and their numbers. Disconnect lives in settings.

**Implementation guidance.**
1. New `client/src/utils/milestones.js`, pure functions: `milestonesFor(startIso, today)` returns `{ next, past }`. Milestones: day counts 100, 200, 300, 500, 1000, then every 500; and each yearly anniversary. Each item: `{ kind: 'days' | 'years', value, date, daysLeft }`.
2. New `features/couple/Milestones.jsx`. Rework `CouplePage.jsx` for the paired state. The unpaired state (invite and join) stays as it is.
3. Move the disconnect action to `SettingsPage.jsx`, in a new last section, "אזור רגיש", using `useConfirm` from `UX-003` with the existing explanation text. Delete the button from `PartnerCard.jsx`.
4. Rename the navigation label to "אנחנו" in `navigation.js` and `MorePage.jsx` (icon stays `users`).

**UI/UX specification.**
- **Header card.** Both names with the beating heart between them (reuse `.heartbeat`), "ביחד מאז {date}", and three large numbers in a row: years, months, days (weight 800, 2rem), with the total days below in `.muted`.
- **Next milestone.** One `.row` with a `g-rose` icon tile: "{1,000 ימים ביחד}" and "בעוד {n} ימים".
- **"הדרך שלנו".** A `.list.grouped` of up to four past milestones, newest first, each with its date.
- **"במספרים".** Three tiles: memories, photos, places on the map (count of `mapPins`).
- **Edit.** A `link-btn`, "עריכת השמות והתאריך", to `/settings`.
- **No start date.** The header card shows the names and a `link-btn` "מתי הכול התחיל?" instead of the counters.

**Architectural constraints.** No new endpoint and no stored milestones: compute from `relationshipStart` and the lists the page already loads. `LOOP-002` will reuse `milestones.js`.

**Dependencies.** `UX-003` (the confirm dialog).

**Files and modules.** New `client/src/utils/milestones.js` and its test, new `features/couple/Milestones.jsx`, `pages/CouplePage.jsx`, `features/couple/PartnerCard.jsx`, `pages/SettingsPage.jsx`, `components/layout/navigation.js`, `pages/MorePage.jsx`, `styles/global.css`, `CLAUDE.md`, `README.md`.

**Edge cases.** A start date of 29 February. A start date today (0 days). The personal journal view of a paired user: the page still shows the couple. Disconnecting from settings returns the user to the personal journal with a toast.

**Acceptance criteria.**
- [ ] For a start date 990 days ago, the next milestone is "1,000 ימים" in 10 days.
- [ ] The paired page has no disconnect control.
- [ ] Disconnect works from settings after a confirm dialog.
- [ ] The unpaired page still shows invite and join.

**Verification.** Unit tests for `milestones.js` with fixed dates. E2E: pair, open "אנחנו", disconnect from settings.

**Completion report.** Standard report with screenshots.

---

# Stage 4 · Reasons to return

<a id="loop-001"></a>
## LOOP-001 · "היום לפני…" strip

**Objective.** The home page gives a reason to open it every day: a memory from this same date in an earlier year.

**Current state.** The home page is the title, the photo map, setup prompts and the calendar, the same on every visit **[code]**. It already loads the journal's events and memories, with their photos (`HomePage.jsx`).

**Required result.** One slim strip between the map and the calendar shows one memory of this day, and opens its reading page. On a day with nothing to show there is no strip, and the page is exactly as before.

**Implementation guidance.**
1. New pure function `memoryOfTheDay(memories, today = startOfToday())` in `client/src/utils/onThisDay.js`. It returns `{ memory, ago: { unit: 'years' | 'months', value } }` or null.
   - First choice: the same day and month in an earlier year. A memory of 29 February comes on 28 February in years without one.
   - If there are none: exactly 6 months ago, and then exactly 1 month ago (`addMonths`, which clamps to the month's length).
   - Several on one date: one with photos wins, then the oldest year, then the list's order. The same memory stays all day: nothing random.
2. `agoLabel(ago)`: "היום לפני שנה", "היום לפני שנתיים", "היום לפני 3 שנים", "היום לפני חצי שנה", "היום לפני חודש".
3. New `client/src/features/home/TodayStrip.jsx`, rendered by `HomePage` between the prompt cards and `.calendar-block`, from the memories the page already loaded. It renders nothing while they load.

**UI/UX specification.** One row, about 88px: the memory's first photo (its thumbnail, through the existing photo components) on the right, the label as the small line and the memory's title as the big one, both cut to one line. A memory without photos shows its mood emoji on a tinted tile. The whole row is one `<Link>` to `/memories/:id`. Use the existing `row` and `badge` classes before adding new ones; a new class starts with `today-strip`. The order map → calendar stays.

**Architectural constraints.** No new endpoint. [TARGET_ARCHITECTURE.md § 7](TARGET_ARCHITECTURE.md) proposed `GET .../today`; the page already has everything the strip needs, "today" is the user's own day only in the browser, and a computed strip keeps working when a refresh fails. If `MEM-003` or `PERF-004` later stops loading all memories on the home page, that task moves the choice to the server. Nothing is stored.

**Dependencies.** `MEM-002`, `DEC-002` (decided: yes).

**Files and modules.** New `client/src/utils/onThisDay.js` and its test, new `client/src/features/home/TodayStrip.jsx`, `client/src/pages/HomePage.jsx`, `client/src/styles/global.css`, `e2e/home.spec.js`, the "Home" paragraph of `CLAUDE.md`.

**Edge cases.** 29 February in both directions. 31 August minus six months. A memory dated today, or in the future, never appears. The personal journal also shows shared memories; the couple journal never shows a personal one (both follow from the list). A memory moved to the trash disappears on the next refresh. A very long title.

**Acceptance criteria.**
- [ ] With a memory from this date a year ago, the strip shows "היום לפני שנה" and its title, and a click opens its reading page.
- [ ] With two, the one with a photo is chosen.
- [ ] With none of the three dates, the page has no strip element at all.
- [ ] The strip is between the map and the calendar, and looks right at 390px and 1280px.
- [ ] The accessibility tests pass on the home page with the strip on it.

**Verification.** Unit tests with fixed dates for every rule above. A browser test that creates a memory dated one year ago through the API, and one that has nothing to show.

**Completion report.** Standard report.

---

<a id="loop-003"></a>
## LOOP-003 · "איך היה?" after an event

**Objective.** A date or a trip that has just passed offers to become a memory, already filled in, and the two are linked.

**Current state.** Events and memories don't know about each other **[code]**. After a date passes, its event only moves to the list of past events.

**Required result.** For a week after a date or a trip that has no memory, the home strip asks "איך היה?". "לתעד" opens the memory form with the title and the date filled in. "לא הפעם" hides the question for good. Saving the memory links it to the event.

**Implementation guidance.**
1. A new migration with the next free number:
   - `memories.event_id`: UUID, null, references `events(id)`, `ON DELETE SET NULL`, with an index.
   - `events.recap_dismissed_at`: date, null.
   - `down`: remove the index, then `ALTER TABLE … DROP COLUMN` (see `0009`).
2. `createMemorySchema` accepts an optional `eventId` (`uuid`). `updateMemorySchema` does not: editing never changes the link. `memoryService.create` finds the event among the events of the user's active spaces. Anything else is the event's usual 404.
3. `POST /api/spaces/:spaceId/events/:id/dismiss-recap` sets `recapDismissedAt` and answers 204. It goes through `eventService.find(space, id)`, so it uses the event's own space, and answers the same when repeated.
4. A pure function `eventToRecap(events, memories, today)` in `client/src/utils/onThisDay.js`. An event qualifies when: its type is `date` or `trip`, it isn't yearly, it took place 1 to 7 days ago, it wasn't dismissed, no memory has its `eventId`, and no memory has its date (a day documented by hand or by an import doesn't need the question). The most recent one wins.
5. `TodayStrip` shows it before "היום לפני…".
6. "לתעד" calls `openDialog('memory', { title, date, eventId })`. `MemoryForm` sends `eventId` when creating. For a shared event opened from the personal journal, "לשתף גם ביומן הזוגי" starts checked, and the user can uncheck it.

**UI/UX specification.** The same strip: the event type's icon in its tone (`toneOf`), "איך היה?" as the small line, the event's title as the big one, a small primary button "לתעד", and an icon button with the accessible name "לא הפעם". The row itself isn't a link. After dismissing, the next thing the strip has to show takes its place.

**Architectural constraints.** The link is a convenience, never a permission: reading a memory never loads or checks the event. `eventId` must not appear in any public answer (`/api/social`, the feeds). Dismissing hides the question for both partners, since the event is theirs together.

**Dependencies.** `LOOP-001` (the strip), `MEM-001`, `DEC-002`.

**Files and modules.** The migration, `models/Memory.js`, `models/Event.js`, `models/index.js`, `validators/memory.validator.js`, `services/memory.service.js`, `services/event.service.js`, the event controller and routes, `client/src/api/events.api.js`, `utils/onThisDay.js`, `TodayStrip.jsx`, `MemoryForm.jsx`, API, unit and browser tests.

**Edge cases.** An event from today isn't asked about yet. A memory that goes to the trash brings the question back, within the week. An event deleted for good leaves the memory, with a null link. Both partners answer at the same moment: two memories, and nothing breaks. The prefilled form closed without changes doesn't ask about unsaved text.

**Acceptance criteria.**
- [ ] A date from yesterday: the strip asks, and saving creates a memory with its title, date and `eventId`. The question is gone.
- [ ] After "לא הפעם" and a reload, neither partner is asked about that event again.
- [ ] Creating a memory with an event of a stranger's space is a 404, and nothing is created.
- [ ] Yearly events, other types and events older than a week never ask.
- [ ] The public page of a shared memory doesn't contain `eventId`.
- [ ] `up` and `down` run on a database with content, and lose nothing but the new columns.

**Verification.** API tests (the link, strangers, dismissing, public answers in `visibility.test.js`), unit tests for `eventToRecap`, a browser test of the whole flow. Try the migration on a copy of a database with content, never on the real one.

**Completion report.** Standard report.

---

<a id="loop-002"></a>
## LOOP-002 · Relationship milestones

**Objective.** A milestone that is close is announced on the home page, and "הדרך שלנו" also remembers the journal's own firsts.

**Current state.** `UX-002` built `utils/milestones.js` (round numbers of days, anniversaries) and `Milestones.jsx` on "אנחנו" **[code]**. The home page doesn't use them.

**Required result.**
- In the couple journal, the strip announces the next milestone during its last 14 days and on the day itself, when neither "איך היה?" nor "היום לפני…" has something to show.
- "הדרך שלנו" on "אנחנו" also lists "החוויה הראשונה ביומן" and every hundredth memory ("החוויה ה־100"), each linked to its memory.

**Implementation guidance.**
1. `memoryMilestones(memories)` in `utils/milestones.js`: the first by date, and the 100th, 200th and so on, counted from the oldest. Computed from the list "אנחנו" already loads for its numbers; `CouplePage` loads it once and passes it to both.
2. `past` merges the two kinds by date, newest first. The first memory is always shown, even when four newer ones push it out.
3. `TodayStrip` uses `milestonesFor(relationshipStart).next`.

**UI/UX specification.** The strip: the sparkles icon on a rose tile, `milestoneLabel` as the title, the date with its weekday below it and the `days-pill` with `relativeDayLabel` at the end. It links to `/couple`. No confetti, no pop-up.

**Architectural constraints.** Pure functions, and nothing stored. Not in the personal journal's home page, which doesn't show the time together either.

**Dependencies.** `UX-002`, `LOOP-001`.

**Files and modules.** `client/src/utils/milestones.js` and its test, `features/couple/Milestones.jsx`, `features/couple/CoupleNumbers.jsx`, `pages/CouplePage.jsx`, `features/home/TodayStrip.jsx`.

**Edge cases.** No start date. A start date in the future. No memories, or one. Memories older than the relationship. An import that adds older memories moves the hundredth: correct, since it is computed.

**Acceptance criteria.**
- [ ] 990 days together: the strip says "1,000 ימים ביחד" in 10 days. At 980 days there is no strip (with no anniversary nearby).
- [ ] A memory of this day still comes first.
- [ ] The first memory is on "אנחנו", and opens.

**Verification.** Unit tests with fixed dates, and a browser test.

**Completion report.** Standard report.

---

<a id="loop-007"></a>
## LOOP-007 · Hebrew calendar

**Objective.** The calendar speaks Hebrew dates too: they show beside the regular ones, an event can return every year on its Hebrew date, and the holidays are on it.

**Current state.** Only Gregorian dates. Yearly events return on their Gregorian date (`occurrencesBetween`, `nextOccurrence`, `occurrenceSuffix`) **[code]**.

**Required result.** Three commits, in this order, each one complete by itself: the Hebrew dates, the yearly events, the holidays.

**Implementation guidance.**
1. **Conversion.** New `client/src/utils/hebrewDate.js`, pure arithmetic with no dependency: `toHebrew(date)` → `{ year, month, day }`, `fromHebrew({ year, month, day })` → a local Date, `isLeapYear`, `monthLength`, and `formatHebrew(date)` → "ג׳ בטבת תשפ״ז". Don't build on the month names `Intl` returns, which can differ between browsers; `Intl` (`en-u-ca-hebrew`) is the reference the tests compare with. Letters: 15 is ט״ו and 16 is ט״ז; a single letter gets ׳; years are written without the thousands.
2. **Display.** The month view shows the Hebrew day small, beside the number. Its title shows the Hebrew months it covers ("כסלו–טבת תשפ״ז"). The day's agenda, the week view and the event form show the full Hebrew date. The year view stays as it is.
3. **A switch**, "תאריכים עבריים וחגים", in the settings. On by default, and remembered on the device, the way `SpaceContext` remembers the journal.
4. **Yearly by the Hebrew date.** A new migration: `events.calendar` (`'gregorian'` by default, or `'hebrew'`) and `events.after_sunset` (boolean, false). `date` stays the Gregorian date on which it first happened. In the form, when "חוזר כל שנה" is checked, a choice appears: "לפי התאריך הלועזי" / "לפי התאריך העברי", with the Hebrew date written out. With the Hebrew one there is also a checkbox "היה אחרי השקיעה", which moves the Hebrew date one day forward (many weddings are in the evening).
5. **When it returns** (one function that `occurrencesBetween` and `nextOccurrence` both use):
   - Adar of an ordinary year, and Adar II: in Adar II of a leap year, and in Adar of an ordinary one.
   - Adar I: in Adar I of a leap year, and in Adar of an ordinary one.
   - The 30th of a month that has only 29 days that year: the 1st of the next month.
   - It is computed for each Hebrew year that touches the range, never for each Gregorian year: 10 Tevet comes twice in 2028 and not at all in 2027.
   - `occurrenceSuffix` counts Hebrew years for these events.
6. **Holidays.** `client/src/constants/hebrewHolidays.js` with the Israeli calendar (one day of Yom Tov): ראש השנה (1–2 Tishrei), יום כיפור, סוכות, חול המועד, הושענא רבה, שמחת תורה, חנוכה (8 days), ט״ו בשבט, פורים, שושן פורים, פסח, חול המועד, שביעי של פסח, יום השואה, יום הזיכרון, יום העצמאות, ל״ג בעומר, יום ירושלים, שבועות, תשעה באב, ט״ו באב. Days that move:
   - יום העצמאות (5 Iyar): a Friday or a Saturday moves to the Thursday before, a Monday to Tuesday. יום הזיכרון is always the day before it.
   - יום השואה (27 Nisan): a Friday moves to Thursday, a Sunday to Monday.
   - תשעה באב on a Saturday moves to Sunday.
   - פורים is in Adar II in a leap year.

**UI/UX specification.** Holidays are quiet text in `--violet`, not event chips: they can't be pressed, aren't counted as events, and aren't in the events list. On a phone, where the month shows dots, the holiday's name is in the day's agenda and a thin violet line marks the day. The day button's accessible name includes the Hebrew date and the holiday. Contrast is at least 4.5:1, small text included.

**Architectural constraints.** Existing events don't change: the migration's default keeps each one Gregorian. Holidays are computed, never stored. All date logic stays in `utils/`. If the server ever needs occurrences (`LOOP-005`), share this module rather than writing it twice.

**Dependencies.** `LOOP-001` (the owner asked for it first), `DEC-007` (decided: yes).

**Files and modules.** New `client/src/utils/hebrewDate.js`, `client/src/constants/hebrewHolidays.js` and their tests; `utils/dates.js`, `features/calendar/*`, `features/events/EventForm.jsx`, `EventRow.jsx`, `occurrenceSuffix.js`, `pages/SettingsPage.jsx`; the migration, `models/Event.js`, `validators/event.validator.js`; API and browser tests; the "Dates" and "Calendar" paragraphs of `CLAUDE.md`.

**Edge cases.** The change of the year at Rosh Hashanah inside one month view. A yearly Hebrew event before its first year never shows. `calendar: 'hebrew'` on an event that isn't yearly has no effect, and is saved as Gregorian. The banner of the coming week on the home page follows the Hebrew date. Daylight saving: use local dates and `daysBetween` only.

**Acceptance criteria.**
- [ ] Every day from 1950 to 2100: `toHebrew` equals `Intl` in Node, and `fromHebrew(toHebrew(day))` is the same day.
- [ ] 13.12.2026 is ג׳ בטבת תשפ״ז, and 12.9.2026 is א׳ בתשרי תשפ״ז.
- [ ] Purim is on 23.3.2027, Pesach on 22.4.2027, יום העצמאות on 12.5.2027, 2.5.2028 (moved from Monday) and 19.4.2029 (moved from Friday), יום השואה on 24.4.2028 (moved from Sunday), and תשעה באב on 22.7.2029 (moved from Saturday).
- [ ] An event of 14 Adar 5786 (3.3.2026), yearly by its Hebrew date, returns on 23.3.2027.
- [ ] An event of 30 Kislev 5787 (10.12.2026) is on 1 Tevet in a year whose Kislev has 29 days.
- [ ] Events created before the migration show on exactly the same days as before it.
- [ ] With the switch off, the calendar looks as it does today.

**Verification.** Unit tests for all of the above, API tests for the two new fields and their default, a browser test that creates an event by its Hebrew date, and screenshots of the month at 390px and 1280px.

**Completion report.** Standard report, with the screenshots' findings.

---

# Stage 5 · App feel and performance

<a id="pwa-001"></a>
## PWA-001 · Installable app: manifest, icons, iOS meta

**Objective.** The site can live on a phone's home screen with its own name and icon.

**Current state.** **[tested]** No web app manifest, no `apple-touch-icon`, one SVG favicon.

**Required result.** A valid manifest, PNG icons, iOS meta tags, and a plain notice for browsers below the support floor.

**Implementation guidance.**
1. `client/public/manifest.webmanifest`: `name` and `short_name` "יומן זוגי", `lang: "he"`, `dir: "rtl"`, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `background_color` and `theme_color` `#f6f2ee`, icons 192, 512 and a 512 maskable.
2. `client/public/icons/`: `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (the heart inside the central 80%), `apple-touch-icon.png` (180px). Draw the heart from `favicon.svg` on `#f6f2ee`. Commit the files and the script that made them.
3. `client/index.html`: `<link rel="manifest">`, `<link rel="apple-touch-icon">`, `<meta name="apple-mobile-web-app-title" content="יומן זוגי">`, `<meta name="mobile-web-app-capable" content="yes">`.
4. Old browsers: a `<p class="old-browser">` in `index.html`, hidden by default and shown with `@supports not (container-type: inline-size)`: "הדפדפן הזה ישן מדי בשביל יומן זוגי. עדכנו אותו או פתחו בדפדפן אחר."

**UI/UX specification.** The icon is the logo heart, centered, on the cream background; no text.

**Architectural constraints.** No service worker in this task (`PWA-003`). Nothing may be cached by a worker yet.

**Dependencies.** None.

**Files and modules.** `client/index.html`, new `client/public/manifest.webmanifest`, new `client/public/icons/*`, new `client/scripts/make-icons.mjs`.

**Edge cases.** The CSP allows the manifest from `'self'` through `default-src`: verify no console error. Vite copies `public/` as is.

**Acceptance criteria.**
- [ ] `GET /manifest.webmanifest` returns JSON with the fields above and a manifest content type.
- [ ] All icon URLs in the manifest return 200.
- [ ] Chromium's manifest check reports no errors.
- [ ] The old-browser notice is hidden in supported browsers.

**Verification.** E2E reads and validates the manifest and icon URLs. Manual: add to the home screen on one Android phone and one iPhone, and record the result.

**Completion report.** Standard report, plus the manual install results.

---

<a id="share-001"></a>
## SHARE-001 · Link previews (Open Graph) and `noindex` rules

**Objective.** A shared link shows a title, a description and a photo in messaging apps, and only public content can be indexed.

**Current state.** **[tested]** `GET /m/:id` returns the 615-byte app shell for everyone: no Open Graph tags, title always "יומן זוגי". Shared links are a core feature (`link` and `public` visibility).

**Required result.** For `/m/:id` and `/u/:handle`, the server returns the same shell with meta tags filled in when an anonymous visitor is allowed to see the content. Everything else gets `noindex`.

**Implementation guidance.**
1. New `services/sharePreview.service.js`: `previewFor(path)` → `{ title, description, imagePath, indexable }` or null.
   - `/m/:id`: load the memory through `audienceService` as an anonymous viewer. Visible (`public` with a public profile, or `link`): title is the memory title; description is the date, the place and the first 140 characters of the text; image is its first photo at `/api/social/photos/:id/file?size=thumb`. `indexable` only for `public`.
   - `/u/:handle`: a public profile: title is the display name, description the bio, image the avatar. Indexable.
   - Anything else: null.
2. `app.js`: read `index.html` once at startup. In the SPA fallback, call `previewFor(req.path)`. With a preview, inject `og:title`, `og:description`, `og:image` (absolute URL from `req.protocol` and `req.get('host')`), `og:type`, `og:url`, `twitter:card` and a matching `<title>`. Without a preview, or when not indexable, inject `<meta name="robots" content="noindex">`.
3. HTML-escape every injected value. Titles and bios are user text.
4. The client build path must be configurable (`config.clientDist`, default as today) so tests can use a fixture shell. `PERF-001` adds it; add it here if that task has not run yet.

**UI/UX specification.** None in the app. In WhatsApp the link shows the photo, the title and one line of description.

**Architectural constraints.** The visibility decision is made only by `audience.service.js`. A private memory must be indistinguishable from a missing one: same shell, same status. No server-side rendering of the page itself.

**Dependencies.** `QA-001`.

**Files and modules.** New `server/src/services/sharePreview.service.js`, `server/src/app.js`, `server/src/config/index.js`.

**Edge cases.** A memory without photos: no `og:image`. A deleted memory (`FND-004`): no preview. A public memory whose profile went private: no preview. Quotes, angle brackets and emoji in titles. A disconnected couple: no preview. The dev server (Vite) does not go through this path: document that previews exist only in production mode.

**Acceptance criteria.**
- [ ] A public memory: the HTML contains `og:title` with its title and an absolute `og:image` that returns 200 without a cookie.
- [ ] A link-only memory: Open Graph tags present and `noindex` present.
- [ ] A private memory and an unknown id: identical responses, no Open Graph tags, `noindex` present.
- [ ] A title containing `"><script>` appears escaped.
- [ ] `/login` and `/` carry `noindex`.

**Verification.** API tests on the HTML for each case with a fixture shell. Manual: paste a public link into WhatsApp once deployed.

**Completion report.** Standard report.
