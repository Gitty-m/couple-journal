# Master Roadmap

**This file is the single source of truth** for the product transformation of יומן זוגי: which tasks exist, their priority, dependencies, order and status. Every other document in this folder supplies detail. If another document disagrees with this file about a task's status, priority or order, this file wins. If this file disagrees with the repository or test results, investigate and correct this file.

- **Last updated:** 2026-12-14 (the completion plan, see the Change log; planning cycle 1 baseline was commit `85d1c8e`)
- **Detailed specs:** [OPUS_EXECUTION_PLAN.md](OPUS_EXECUTION_PLAN.md), and for line 13 of the execution order [COMPLETION_PLAN.md](COMPLETION_PLAN.md)
- **How the coding agent works with this file:** [OPUS_INSTRUCTIONS.md](OPUS_INSTRUCTIONS.md)

> **לבעלת המוצר:** זה המסמך שקובע מה נעשה ובאיזה סדר. החלק שדורש אותך הוא הטבלה "Owner decisions" מיד למטה: שמונה החלטות, עם המלצה לכל אחת (ארבע כבר הוחלטו: `DEC-001`, `DEC-002`, `DEC-004`, `DEC-007`). כל עוד החלטה פתוחה, המשימות שתלויות בה מחכות. שאר המסמך כתוב באנגלית כי הוא חוזה העבודה של סוכן הקוד.

## Recommended next action

| | |
|---|---|
| **Next task** | None. Line 13 is done |
| **Why** | First in line 13 of the execution order: the owner's completion plan, where privacy and data integrity come first. |
| **Waiting for the owner** | `DEC-003` (email), `DEC-005` (content on disconnect and deletion), `DEC-006` (AI), `DEC-008` (English). Checks: `OPS-006`, `PWA-001`, `QA-003` |
| **Ready?** | Yes |
| **Can be specified without a decision** | `ACC-004`, `MEM-003`, `MEM-005`, `LOOP-004`, `LOOP-006`, `PERF-002` |

## Owner decisions

Open decisions block the tasks listed beside them. Record the answer in the Decision log at the bottom, then set the status here to `DECIDED`.

| ID | Decision | Recommendation | Blocks | Status |
|---|---|---|---|---|
| DEC-001 | Community strategy: keep growing the public network, freeze it, or narrow it to a close circle | Freeze: keep what exists, add safety tools only, invest in the private space | `COM-001`, `COM-002` | DECIDED: freeze. Keep what exists, add safety tools only, invest in the private journal |
| DEC-002 | May the home page get one slim strip between the map and the calendar ("היום לפני", "איך היה?", next milestone)? | Yes. The order map → calendar stays. If no, the strip goes to the top of the memories page | `LOOP-001`, `LOOP-003` | DECIDED: yes |
| DEC-003 | Email provider and sender address for reset, verification and reminders | Any SMTP provider with a verified domain. The code only needs SMTP settings | `ACC-001` and everything after it | OPEN |
| DEC-004 | Where the product is hosted (single VPS, container platform, other) | A single server with a persistent disk fits the current design | `OPS-003`, `OPS-005`, `ARCH-003` | DECIDED: free, from the owner's computer with Tailscale |
| DEC-005 | What happens to shared content on disconnect and on account deletion | Disconnect keeps a read-only export window of 30 days for both. Deleting an account leaves shared content to the partner, without the deleted user's name | `ACC-006` | OPEN |
| DEC-006 | AI policy: which optional AI features are allowed, and their defaults | Opt-in per use, off by default, with a plain-language notice. No relationship advice | `AI-001` | OPEN |
| DEC-007 | Hebrew calendar support (Hebrew dates, yearly events by Hebrew date, holidays) | Yes, after the core loop is complete | `LOOP-007` | DECIDED: yes, all three parts, after `LOOP-001` |
| DEC-008 | Should the app exist in English too, with a language for each account | Not now. Every text, server message, date and the chat's rules would exist twice, and every later change too. Worth it once someone who doesn't read Hebrew uses it | `UX-011`, and the English part of `SEC-006` and `QA-005` | OPEN |

## Stages

Stages reflect the real state of the project: no safety net, one critical security flaw, three confirmed resilience defects, and a thin private core next to a wide social layer.

| Stage | Goal | Tasks |
|---|---|---|
| 0 · Safety net | Tests, lint and CI exist in the repository | `QA-001` `QA-002` `QA-003` `QA-004` `OPS-001` |
| 1 · Correctness, security, resilience | Fix what is confirmed broken or unsafe | `SEC-001` `SEC-002` `SEC-003` `SEC-004` `FND-001` `FND-002` `FND-003` `FND-004` `FND-005` `PERF-001` `OPS-002` |
| 2 · Account lifecycle and trust | Users can recover, export and leave | `ACC-001` – `ACC-006` `SEC-005` `SEC-006` `COM-001` `COM-002` |
| 3 · The memory experience | Capturing and reliving a memory feel right | `MEM-001` – `MEM-005` `UX-001` – `UX-009` `A11Y-002` `A11Y-003` |
| 4 · Reasons to return | The dream → plan → remember → rediscover loop | `LOOP-001` – `LOOP-010` `PRINT-001` `AI-001` |
| 5 · App feel and performance | Installable, fast, good link previews | `PWA-001` – `PWA-003` `PERF-002` – `PERF-004` `ARCH-001` `SHARE-001` |
| 6 · Operations and scale | Deployable, observable, safe to grow | `OPS-003` – `OPS-006` `ARCH-002` `ARCH-003` |

Stages overlap. A stage does not have to finish before the next one starts; dependencies decide.

## Execution order for READY tasks

**Fast track (2026-12-13, done).** The owner's goal is a really working, comfortable app as fast as possible, so these come first, one after the other: `OPS-002` → `SEC-001` → `PWA-001` → `FND-001` → `PERF-001` → `QA-002` → `MEM-002` → `SEC-002` → `MEM-001`. Everything else keeps the order below.

Work top to bottom. Tasks on the same line have no dependency on each other and may run in parallel sessions.

1. `QA-001`
2. `SEC-001` ‖ `QA-004` ‖ `OPS-001`
3. `FND-001` ‖ `FND-003` ‖ `OPS-002`
4. `QA-002`
5. `QA-003` ‖ `PERF-001` ‖ `FND-002`
6. `SEC-002` → `SEC-003` (strict order: both change the upload path)
7. `UX-003` → `A11Y-003` (strict order: both touch `Modal.jsx` and shared controls) ‖ `A11Y-002` ‖ `UX-001`
8. `MEM-001` (after `SEC-002`) ‖ `MEM-002`
9. `FND-004` (after `MEM-002`: both change the same services)
10. `UX-002` ‖ `SHARE-001` ‖ `PWA-001` ‖ `SEC-005`
11. `SEC-004` ‖ `FND-005` ‖ `UX-006` (small; fit them into any session with spare room)
12. `LOOP-001` → `LOOP-003` → `LOOP-002` → `LOOP-007` → `COM-001` → `COM-002` (strict order: the first three share the home strip, and the private journal comes before the community)
13. The completion plan (the owner's request of 2026-12-14): `ARCH-002` → `MEM-006` → `MEM-007` → `UX-007` → `PWA-004` → `UX-005` → `ACC-005` → `LOOP-011` → `OPS-007` → `SEC-006` → `A11Y-005` → `QA-005`

**Strict sequencing:** `SEC-002` → `SEC-003` → `MEM-001`; `UX-003` → `A11Y-003`; `MEM-002` → `FND-004`. Two sessions must never edit `client/src/styles/global.css` or `CLAUDE.md` at the same time: rebase before committing.

## Task registry

Statuses: `BACKLOG` identified, not ready · `READY` fully specified · `IN_PROGRESS` · `BLOCKED` · `IN_REVIEW` implemented, verification pending · `DONE` acceptance criteria met and verification passed · `CANCELLED`.

| ID | Title | Category | Priority | Status | Depends on |
|---|---|---|---|---|---|
| QA-001 | API test harness and baseline API tests | Testing | Critical | DONE | — |
| QA-002 | End-to-end harness (Playwright) and smoke flows | Testing | High | DONE | QA-001 |
| QA-003 | CI workflow | Infrastructure | High | IN_REVIEW | QA-001, QA-002, QA-004 |
| QA-004 | ESLint and Prettier tooling | Infrastructure | High | DONE | — |
| QA-005 | One continuous scenario with two people, and the closing table | Testing | High | DONE | all of line 13 |
| OPS-001 | Point CLAUDE.md at the transformation protocol | Infrastructure | High | DONE | — |
| SEC-001 | Harden Google account linking; add session revocation | Security | Critical | DONE | QA-001 |
| SEC-002 | Server-side image pipeline (validate, strip, resize) | Security | High | DONE | QA-001 |
| SEC-003 | Upload rate limit and storage quota | Security | Medium | DONE | SEC-002 |
| SEC-004 | Password minimum 8 and constant-time login | Security | Low | DONE | QA-001 |
| SEC-005 | AI notice and per-import consent | Security | Medium | DONE | QA-002 |
| SEC-006 | Privacy policy and terms pages | Product | Medium | DONE | — |
| SEC-007 | Non-breaking security updates of dependencies | Security | High | DONE | QA-001 |
| SEC-008 | Major dependency updates that fix known vulnerabilities (zod, tar, sequelize/uuid) | Security | Medium | BACKLOG | QA-001 |
| FND-001 | Keep the last good data when a refresh fails | Frontend | Critical | DONE | QA-001 |
| FND-002 | Session-expired flow | Frontend | High | DONE | QA-002 |
| FND-003 | App error boundary | Frontend | High | DONE | — |
| FND-004 | Trash: restore deleted memories and events for 30 days | Backend | High | DONE | QA-002, MEM-002 |
| FND-005 | Accept the user's local "today" in past-date validation | Backend | Low | DONE | QA-001 |
| FND-006 | Saves at the same moment wait for each other instead of failing | Backend | Critical | DONE | OPS-002 |
| PERF-001 | Compress responses, cache hashed assets, add Permissions-Policy | Performance | High | DONE | QA-001 |
| PERF-002 | Route-level code splitting | Performance | Medium | BACKLOG | QA-002 |
| PERF-003 | Responsive images (sizes, WebP, placeholders) | Performance | Medium | BACKLOG | SEC-002 |
| PERF-004 | Lightweight map places endpoint | Performance | Medium | BACKLOG | MEM-003 |
| OPS-002 | SQLite durability and backups | Infrastructure | High | DONE | — |
| OPS-003 | Container image, deploy guide, env validation | Infrastructure | Medium | BACKLOG | DEC-004 |
| OPS-004 | Structured logs and error reporting hook | Infrastructure | Medium | BACKLOG | — |
| OPS-005 | PostgreSQL: support properly or drop the claim | Infrastructure | Low | BACKLOG | DEC-004 |
| OPS-006 | Everyday use from the owner's computer, with Tailscale | Infrastructure | High | IN_REVIEW | OPS-002 |
| OPS-007 | "דווח על בעיה": report a problem in the app | Product | Medium | DONE | COM-001 |
| ACC-001 | Email service | Backend | High | BACKLOG | DEC-003 |
| ACC-002 | Password reset | Security | High | BACKLOG | ACC-001, SEC-001 |
| ACC-003 | Email verification | Security | High | BACKLOG | ACC-001, SEC-001 |
| ACC-004 | Change password and sign out everywhere | Security | High | BACKLOG | SEC-001 |
| ACC-005 | Export all my data | Backend | High | DONE | QA-001 |
| ACC-006 | Account deletion and safer disconnect | Product | High | BACKLOG | ACC-005, DEC-005 |
| COM-001 | Report content and remove it | Security | High | DONE | DEC-001 |
| COM-002 | Community feature flags | Architecture | Medium | DONE | DEC-001, COM-001 |
| MEM-001 | Photos in the memory form | Frontend | High | DONE | SEC-002, QA-002 |
| MEM-002 | Memory reading view | UX | High | DONE | QA-002 |
| MEM-003 | Timeline: grouping, search, pagination | Frontend | High | BACKLOG | MEM-002 |
| MEM-004 | A place for memories without located photos | Product | Medium | BACKLOG | MEM-001 |
| MEM-005 | Two voices: each partner's words and a heart | Product | High | BACKLOG | MEM-002 |
| MEM-006 | Uploads that recover | Frontend | High | DONE | MEM-001 |
| MEM-007 | Drafts of a memory, and an honest saving state | Frontend | High | DONE | MEM-006, ARCH-002 |
| UX-001 | Event rows on phones | UI | Medium | DONE | — |
| UX-002 | "אנחנו" page replaces the partner page | UX | High | DONE | UX-003 |
| UX-003 | One accessible dialog system | Accessibility | High | DONE | QA-002 |
| UX-004 | Onboarding in three steps | UX | Medium | BACKLOG | UX-005 |
| UX-005 | One-tap partner invitation | UX | Medium | DONE | — |
| UX-006 | Small polish: active community link in view, tablet feed width | UI | Low | DONE | — |
| UX-007 | Loading, empty and error states | UX | Medium | DONE | FND-001 |
| UX-008 | Full-screen map on phones | UX | Low | BACKLOG | — |
| UX-009 | Motion polish | UI | Low | BACKLOG | MEM-002 |
| UX-010 | Sharing from an edit form keeps what was typed | UX | Medium | BACKLOG | UX-003 |
| UX-011 | The app in English | Product | Medium | BACKLOG | DEC-008 |
| A11Y-001 | Dialog focus management | Accessibility | — | CANCELLED | — |
| A11Y-002 | Contrast tokens | Accessibility | High | DONE | — |
| A11Y-003 | Touch targets, accessible names, landmarks | Accessibility | High | DONE | UX-003 |
| A11Y-004 | The year view on phones: days smaller than a finger | Accessibility | Low | BACKLOG | A11Y-003 |
| A11Y-005 | Keyboard, large text and the phone's keyboard in the main flows | Accessibility | Medium | DONE | MEM-007, LOOP-011 |
| LOOP-001 | "היום לפני…" strip | Product | High | DONE | MEM-002, DEC-002 |
| LOOP-002 | Relationship milestones | Product | Medium | DONE | UX-002, LOOP-001 |
| LOOP-003 | "איך היה?" after an event | Product | High | DONE | MEM-001, LOOP-001, DEC-002 |
| LOOP-004 | Ideas become a wishlist: planned, done | Product | Medium | BACKLOG | LOOP-003 |
| LOOP-005 | Email reminders for events | Backend | High | BACKLOG | ACC-001 |
| LOOP-006 | "השנה שלנו" yearly recap | Product | Medium | BACKLOG | MEM-002, LOOP-002 |
| LOOP-007 | Hebrew calendar | Product | Medium | DONE | LOOP-001, DEC-007 |
| LOOP-008 | Weekly question (hypothesis) | Product | Low | BACKLOG | MEM-005 |
| LOOP-009 | Letters to the future (hypothesis) | Product | Low | BACKLOG | ACC-001 |
| LOOP-010 | A small note for the partner (hypothesis) | Product | Low | BACKLOG | — |
| LOOP-011 | "הפעילות שלי" and bookmarks | Product | Medium | DONE | MEM-002 |
| PRINT-001 | Printable book (hypothesis) | Product | Low | BACKLOG | ACC-005 |
| AI-001 | "עזרו לי לנסח" (hypothesis) | Product | Low | BACKLOG | DEC-006, SEC-005 |
| PWA-001 | Installable app: manifest, icons, iOS meta | Frontend | High | IN_REVIEW | — |
| PWA-002 | Share photos into the app from the gallery | Frontend | Medium | BACKLOG | PWA-001, MEM-001 |
| PWA-003 | Service worker and push notifications | Frontend | Low | BACKLOG | PWA-001, LOOP-005 |
| PWA-004 | "גרסה חדשה זמינה" | Frontend | High | DONE | MEM-007 |
| ARCH-001 | TanStack Query for server state | Architecture | Medium | BACKLOG | QA-002, FND-001 |
| ARCH-002 | Detect concurrent edits | Architecture | High | DONE | QA-001 |
| ARCH-003 | Object storage behind `photoStorage` | Architecture | Low | BACKLOG | DEC-004 |
| SHARE-001 | Link previews (Open Graph) and `noindex` rules | Backend | High | DONE | QA-001 |

## Task details

Each entry carries the registry fields. For `READY` tasks the binding detail is the linked spec; the acceptance line here is a summary. Fill **Evidence** when moving a task to `IN_REVIEW` or `DONE` (commit hashes, test output, report file). Never clear earlier evidence.

### Stage 0 · Safety net

#### QA-001 · API test harness and baseline API tests
- **Objective:** Vitest in the server workspace, a helper that boots the real app on a temporary database, and baseline tests for auth, spaces, pairing, content scoping, visibility, photos and map tiles.
- **Spec:** [§ QA-001](OPUS_EXECUTION_PLAN.md#qa-001) · **Affected:** `server/package.json`, new `server/test/**`, root `package.json` scripts
- **Acceptance (summary):** `npm test` passes locally with at least 60 assertions; tests never touch `server/.env`, `server/data` or the network.
- **Verification:** `npm test`; run twice in a row; run with the dev server up.
- **Notes:** Source of cases: [reference/BEHAVIOR_INVENTORY.md](reference/BEHAVIOR_INVENTORY.md). The development checks it was recovered from sat in a temp folder; the system's temp cleanup has already deleted 7 of the 14 suites (found 2026-11-17), so nothing durable protects these behaviors today. · **Evidence:** `b8dc36b`, 81 API tests and 20 unit tests pass; [reports/QA-001.md](reports/QA-001.md) · **Blockers:** —

#### QA-002 · End-to-end harness (Playwright) and smoke flows
- **Objective:** Playwright with Chromium, WebKit and Firefox projects at 390px and 1440px, and smoke flows for sign-up, pairing, events, memories, sharing, the home map and navigation.
- **Spec:** [§ QA-002](OPUS_EXECUTION_PLAN.md#qa-002) · **Affected:** new `e2e/**`, root `package.json`, `.gitignore`
- **Acceptance (summary):** `npm run e2e` passes on Chromium and WebKit; Firefox results are reported even if some fail.
- **Verification:** `npm run e2e`; report attached. · **Notes:** First real cross-engine evidence for the project. Include the notice after linking Google (`SEC-001`) and the offline flow (`FND-001`), checked by hand so far. · **Evidence:** 68 of 68 in four browsers, twice; [reports/QA-002.md](reports/QA-002.md) · **Blockers:** —

#### QA-003 · CI workflow
- **Objective:** GitHub Actions runs lint, format check, API tests, build and e2e smoke on every push and pull request.
- **Spec:** [§ QA-003](OPUS_EXECUTION_PLAN.md#qa-003) · **Affected:** new `.github/workflows/ci.yml`
- **Acceptance (summary):** A green run on `main`; a deliberately failing test turns it red.
- **Verification:** Link to the workflow run. · **Notes:** — · **Evidence:** [reports/QA-003.md](reports/QA-003.md) · **Blockers:** Someone signed in to GitHub looks at the first run.

#### QA-004 · ESLint and Prettier tooling
- **Objective:** Install and configure ESLint (flat config) and Prettier so the existing `.prettierrc` and `eslint-disable` comments mean something; add `lint` and `format:check` scripts.
- **Spec:** [§ QA-004](OPUS_EXECUTION_PLAN.md#qa-004) · **Affected:** root `package.json`, new `eslint.config.js`, `.prettierignore`
- **Acceptance (summary):** Both scripts exit 0; formatting-only changes are in their own commit.
- **Verification:** `npm run lint && npm run format:check`. · **Notes:** No rule changes that force code rewrites. · **Evidence:** [reports/QA-004.md](reports/QA-004.md) · **Blockers:** —

#### QA-005 · One continuous scenario with two people
- **Objective:** Two people, two browsers, one story from the invitation to the bookmark, and a table of what was really checked. · **Spec:** [COMPLETION_PLAN.md § QA-005](COMPLETION_PLAN.md#qa-005).
- **Affected · Acceptance · Verification:** in the spec. · **Notes:** The owner's request of 2026-12-14. · **Evidence:** whole-story.spec.js (two engines, three people) passed 4 of 4; the whole browser suite: 550 passed (19.1m), none failed; closing table in the report; [reports/QA-005.md](reports/QA-005.md) · **Blockers:** —

#### OPS-001 · Point CLAUDE.md at the transformation protocol
- **Objective:** A short section in `CLAUDE.md` tells every future session to read `OPUS_INSTRUCTIONS.md` and this roadmap before working on a roadmap task.
- **Spec:** [§ OPS-001](OPUS_EXECUTION_PLAN.md#ops-001) · **Affected:** `CLAUDE.md`
- **Acceptance (summary):** The section exists and is under 10 lines. · **Verification:** Read it. · **Notes:** — · **Evidence:** [reports/OPS-001.md](reports/OPS-001.md) · **Blockers:** —

### Stage 1 · Correctness, security, resilience

#### SEC-001 · Harden Google account linking; add session revocation
- **Objective:** Close the account pre-hijack: when Google links to an existing password account, drop the old password, end all earlier sessions (`token_version`), and show a one-time notice that exposes any existing pairing.
- **Spec:** [§ SEC-001](OPUS_EXECUTION_PLAN.md#sec-001) · **Affected:** `auth.service.js`, `jwt.js`, `requireAuth.js`, `optionalAuth.js`, `User.js`, new migration, `AuthContext.jsx`, new notice component
- **Acceptance (summary):** After linking, the old password and old cookies no longer work; the notice appears once.
- **Verification:** New API tests; one e2e flow with a mocked Google verifier. · **Notes:** Finding S1. Adds the `token_version` base that `ACC-004` reuses. · **Evidence:** 8 tests, migration checked on a copy; [reports/SEC-001.md](reports/SEC-001.md) · **Blockers:** —

#### SEC-002 · Server-side image pipeline (validate, strip, resize)
- **Objective:** Every uploaded image is decoded, re-encoded without metadata, size-limited, and its thumbnail is produced on the server. Non-images are rejected.
- **Spec:** [§ SEC-002](OPUS_EXECUTION_PLAN.md#sec-002) · **Affected:** new `image.service.js`, `photo.service.js`, `uploadPhoto.js`, `photos.api.js`, `preparePhoto.js`, story and avatar uploads, new reprocess script
- **Acceptance (summary):** A JPEG with GPS EXIF is stored without it; text declared as JPEG returns 400; existing photos still display.
- **Verification:** API tests with fixture files; e2e photo import still passes. · **Notes:** Finding S2. Adds the `sharp` dependency (ADR-3). · **Evidence:** 8 API tests on the stored bytes; [reports/SEC-002.md](reports/SEC-002.md) · **Blockers:** —

#### SEC-003 · Upload rate limit and storage quota
- **Objective:** A limiter on photo uploads and a per-space storage quota with a clear message when it is reached.
- **Spec:** [§ SEC-003](OPUS_EXECUTION_PLAN.md#sec-003) · **Affected:** `rateLimiters.js`, `photo.routes.js`, `photo.service.js`, `config/index.js`, import UI message
- **Acceptance (summary):** Uploading past the quota returns 413 with a Hebrew message; the import shows it.
- **Verification:** API tests with a tiny quota. · **Notes:** Finding S8. · **Evidence:** 7 API tests and 2 browser tests; [reports/SEC-003.md](reports/SEC-003.md) · **Blockers:** —

#### SEC-004 · Password minimum 8 and constant-time login
- **Objective:** New passwords need 8 characters; login takes the same time whether or not the email exists.
- **Spec:** [§ SEC-004](OPUS_EXECUTION_PLAN.md#sec-004) · **Affected:** `auth.validator.js`, `auth.service.js`, sign-up form hint
- **Acceptance (summary):** 7 characters rejected on sign-up; existing 6-character passwords still log in.
- **Verification:** API tests. · **Notes:** Finding S12. · **Evidence:** 2 API tests; [reports/SEC-004.md](reports/SEC-004.md) · **Blockers:** —

#### SEC-007 · Non-breaking security updates of dependencies
- **Objective:** Install the fixes `npm audit` offers within the current version ranges: body-parser, react-router, react-router-dom.
- **Spec:** none needed · **Affected:** `package-lock.json`
- **Acceptance (summary):** `npm audit` no longer lists them; tests and build pass.
- **Verification:** `npm test`, `npm run build`, `npm audit`. · **Notes:** Added 2026-12-13. · **Evidence:** [reports/SEC-007.md](reports/SEC-007.md) · **Blockers:** —

#### SEC-008 · Major dependency updates that fix known vulnerabilities
- **Objective:** Move zod to 4.6.6 or later and tar to 8.0.2 or later (it comes with sqlite3), and get rid of the old uuid that sequelize 6 brings. · **Spec:** not written.
- **Affected (expected):** every validator, `server/package.json` · **Acceptance (draft):** `npm audit` is clean; validation messages stay in Hebrew.
- **Verification (draft):** The API suite. · **Notes:** Added 2026-12-13. The zod advisory is about memory use on oversized limited collections; the 100 kB JSON body limit reduces it. tar only unpacks the sqlite3 binary during `npm install`, never while the app runs. The uuid one needs a `buf` argument that the app never passes. · **Evidence:** — · **Blockers:** —

#### FND-001 · Keep the last good data when a refresh fails
- **Objective:** A failed background reload keeps what is on screen and shows a slim "no connection" bar.
- **Spec:** [§ FND-001](OPUS_EXECUTION_PLAN.md#fnd-001) · **Affected:** `useAsyncData.js`, `AppLayout.jsx`, `SocialContext.jsx`, `global.css`
- **Acceptance (summary):** Going offline on `/memories` and on home keeps the cards, pins and calendar; the bar appears and disappears on reconnect.
- **Verification:** Unit test for the hook; e2e offline case once `QA-002` exists. · **Notes:** Confirmed defect A1. · **Evidence:** 16 unit tests and a check in Chrome; [reports/FND-001.md](reports/FND-001.md) · **Blockers:** —

#### FND-002 · Session-expired flow
- **Objective:** A 401 on any API call signs the user out locally and sends them to login, returning to the same page afterwards.
- **Spec:** [§ FND-002](OPUS_EXECUTION_PLAN.md#fnd-002) · **Affected:** `http.js`, `AuthContext.jsx`, `guards.jsx`
- **Acceptance (summary):** Clearing the cookie and navigating lands on `/login`; after login the user is back where they were.
- **Verification:** e2e case. · **Notes:** Confirmed defect A2. Also cover a failed first `GET /users/me` with no connection: today it looks like being signed out (found in `FND-001`). · **Evidence:** Browser tests in four projects; [reports/FND-002.md](reports/FND-002.md) · **Blockers:** —

#### FND-003 · App error boundary
- **Objective:** A render error shows a recovery screen instead of a blank page.
- **Spec:** [§ FND-003](OPUS_EXECUTION_PLAN.md#fnd-003) · **Affected:** new `components/common/ErrorBoundary.jsx`, `App.jsx`, `AppLayout.jsx`
- **Acceptance (summary):** A component that throws shows the recovery screen; navigation still works after "לרענן".
- **Verification:** Component test with a throwing child. · **Notes:** — · **Evidence:** [reports/FND-003.md](reports/FND-003.md) · **Blockers:** —

#### FND-004 · Trash: restore deleted memories and events for 30 days
- **Objective:** Deleting a memory or event moves it to a trash both partners can see and restore from; files are removed only after 30 days.
- **Spec:** [§ FND-004](OPUS_EXECUTION_PLAN.md#fnd-004) · **Affected:** `Memory.js`, `Event.js`, new migration, `memory.service.js`, `spaceScopedCrud.service.js`, `socialMemory.service.js`, `audience.service.js`, `server.js` cleanup, new trash page
- **Acceptance (summary):** A deleted memory disappears everywhere, including public links and feeds, can be restored with its photos, and is purged after 30 days.
- **Verification:** API tests for every read path; e2e delete and restore. · **Notes:** Finding S4, ADR-6. · **Evidence:** 9 API tests (20 read paths) and 2 browser tests; [reports/FND-004.md](reports/FND-004.md) · **Blockers:** —

#### FND-005 · Accept the user's local "today" in past-date validation
- **Objective:** `pastIsoDate` allows a date up to one day ahead of the server's UTC date.
- **Spec:** [§ FND-005](OPUS_EXECUTION_PLAN.md#fnd-005) · **Affected:** `validators/common.js`
- **Acceptance (summary):** With the clock at 23:30 UTC, tomorrow's UTC date is accepted and the day after is rejected.
- **Verification:** Unit test with a fake clock. · **Notes:** — · **Evidence:** 3 unit tests; [reports/FND-005.md](reports/FND-005.md) · **Blockers:** —

#### FND-006 · Saves at the same moment wait for each other instead of failing
- **Objective:** Two people saving at once never get a server error. Found by the first run of `QA-002`: pairing answered 500 (`SQLITE_BUSY`) while someone else signed up.
- **Spec:** none · **Affected:** `config/database.js`
- **Acceptance (summary):** Dozens of simultaneous sign-ups, pairings, imports, memories, likes, follows and blocks all succeed.
- **Verification:** `server/test/concurrency.test.js`. · **Notes:** The same load also failed with the settings from before `OPS-002`. Transactions now take turns and begin as IMMEDIATE, and each connection runs one statement at a time. · **Evidence:** 2 tests that failed before the fix, full suite three times in a row · **Blockers:** —

#### PERF-001 · Compress responses, cache hashed assets, add Permissions-Policy
- **Objective:** Static assets and JSON are compressed; hashed assets are cached for a year as immutable; unused browser features are switched off by header.
- **Spec:** [§ PERF-001](OPUS_EXECUTION_PLAN.md#perf-001) · **Affected:** `app.js`, `server/package.json`
- **Acceptance (summary):** The main script transfers under 200 kB; `index.html` is not cached; photos keep their own cache header.
- **Verification:** API test on headers; rerun the first-load measurement. · **Notes:** Confirmed defect A3. · **Evidence:** 9 tests; title on Slow 4G 9.9 s → 6.7 s; [reports/PERF-001.md](reports/PERF-001.md) · **Blockers:** —

#### OPS-002 · SQLite durability and backups
- **Objective:** WAL mode and a busy timeout on startup; a backup script for the database and uploads; a written, tested restore procedure.
- **Spec:** [§ OPS-002](OPUS_EXECUTION_PLAN.md#ops-002) · **Affected:** `config/database.js`, new `server/scripts/backup.js`, `README.md`
- **Acceptance (summary):** `PRAGMA journal_mode` returns `wal`; a backup restores into a working copy.
- **Verification:** Run backup and restore against a scratch database. · **Notes:** Finding S10, ADR-1. · **Evidence:** 8 tests, restore included; [reports/OPS-002.md](reports/OPS-002.md) · **Blockers:** —

### Stage 2 · Account lifecycle and trust

#### SEC-005 · AI notice and per-import consent
- **Objective:** When the server has AI enabled, the import asks before sending photos to it, explains what is sent, and defaults to off.
- **Spec:** [§ SEC-005](OPUS_EXECUTION_PLAN.md#sec-005) · **Affected:** `PhotoPicker.jsx`, `usePhotoImport.js`, `photoImport.service.js`, plan validator, new config endpoint field
- **Acceptance (summary):** Without consent no request reaches the AI service; with consent the behavior is unchanged.
- **Verification:** API test with a stub describer; e2e toggle. · **Notes:** Finding S7. The wider AI policy is DEC-006. · **Evidence:** 6 API tests and a browser test; [reports/SEC-005.md](reports/SEC-005.md) · **Blockers:** —

#### SEC-006 · Privacy policy and terms pages
- **Objective:** Two public pages and a consent line on sign-up. · **Spec:** [COMPLETION_PLAN.md § SEC-006](COMPLETION_PLAN.md#sec-006).
- **Affected (expected):** new public routes, `AuthForm.jsx` · **Acceptance (draft):** Pages reachable signed out; sign-up links to them.
- **Verification (draft):** e2e link check. · **Notes:** Finding S11. · **Evidence:** Three draft pages, linked from sign-in, sign-up and settings; exact photo locations no longer sent to OpenStreetMap; 267 server, 195 client, 174 browser tests passed; [reports/SEC-006.md](reports/SEC-006.md) · **Blockers:** — (drafts first; the owner approves the text before it counts).

#### ACC-001 · Email service
- **Objective:** One `email.service.js` with templates in Hebrew; console transport in development, SMTP in production. · **Spec:** not written; see [TARGET_ARCHITECTURE.md § 4](TARGET_ARCHITECTURE.md).
- **Affected (expected):** new service, `config/index.js`, `.env.example` · **Acceptance (draft):** A test transport captures a rendered email.
- **Verification (draft):** API tests with the capture transport. · **Notes:** — · **Evidence:** — · **Blockers:** DEC-003.

#### ACC-002 · Password reset
- **Objective:** "שכחתי סיסמה" by emailed single-use link; resetting ends all sessions. · **Spec:** not written.
- **Affected (expected):** `auth_tokens` table, auth routes, two pages · **Acceptance (draft):** Token single-use, expires in 1 hour, same response for unknown emails.
- **Verification (draft):** API and e2e tests. · **Notes:** Finding S3. · **Evidence:** — · **Blockers:** `ACC-001`.

#### ACC-003 · Email verification
- **Objective:** Verify email after sign-up without blocking first use; unverified accounts cannot make a profile public. · **Spec:** not written.
- **Affected (expected):** `users.email_verified_at`, auth routes, banner · **Acceptance (draft):** Google sign-ins count as verified; `SEC-001` rule relaxes for verified accounts.
- **Verification (draft):** API tests. · **Notes:** — · **Evidence:** — · **Blockers:** `ACC-001`.

#### ACC-004 · Change password and sign out everywhere
- **Objective:** Settings can change or set a password and end every other session. · **Spec:** not written.
- **Affected (expected):** user routes, `SettingsPage.jsx` · **Acceptance (draft):** Old cookies fail after the change; the current session stays signed in.
- **Verification (draft):** API tests. · **Notes:** Uses `token_version` from `SEC-001`. · **Evidence:** — · **Blockers:** —

#### ACC-005 · Export all my data
- **Objective:** A ZIP with photos, a JSON data file and a readable HTML page, for the personal space and the couple space. · **Spec:** [COMPLETION_PLAN.md § ACC-005](COMPLETION_PLAN.md#acc-005).
- **Affected (expected):** new export service and route, `SettingsPage.jsx` · **Acceptance (draft):** The archive opens offline and contains every memory, event, idea and photo the user can see.
- **Verification (draft):** API test that unzips and counts. · **Notes:** Finding S5. · **Evidence:** 6 API tests that open the archive, 2 browser tests in four engines; [reports/ACC-005.md](reports/ACC-005.md) · **Blockers:** —

#### ACC-006 · Account deletion and safer disconnect
- **Objective:** Delete an account after a waiting period; disconnect offers export first. · **Spec:** not written.
- **Affected (expected):** user and couple services, `SettingsPage.jsx` · **Acceptance (draft):** Per DEC-005.
- **Verification (draft):** API tests for both partners' views. · **Notes:** Finding S5, S6. The part that needs no decision is done with `ACC-005`: the full explanation before disconnecting, and a copy to download first. · **Evidence:** — · **Blockers:** DEC-005.

#### COM-001 · Report content and remove it
- **Objective:** Report a memory, comment, story or profile; whoever runs the server can hide reported content. · **Spec:** [EXECUTION_PLAN § COM-001](OPUS_EXECUTION_PLAN.md#com-001)
- **Affected (expected):** `reports` table, social routes, report button · **Acceptance (draft):** Hidden content disappears from every public read.
- **Verification:** API tests through `audience.service.js`; e2e. · **Notes:** Findings S6, S13. No `ADMIN_EMAILS`: addresses aren't verified (see the spec). · **Evidence:** 13 API tests, 2 in `visibility.test.js` and 4 browser tests; [reports/COM-001.md](reports/COM-001.md) · **Blockers:** —

#### COM-002 · Community feature flags
- **Objective:** Environment flags switch stories, tags and explore on or off without deleting code. · **Spec:** [EXECUTION_PLAN § COM-002](OPUS_EXECUTION_PLAN.md#com-002)
- **Affected (expected):** `config/index.js`, `/api/auth/config`, navigation · **Acceptance (draft):** With a flag off, the UI entry and the API both disappear.
- **Verification:** API tests per flag. · **Notes:** All on by default. · **Evidence:** 10 API tests and 2 browser tests; [reports/COM-002.md](reports/COM-002.md) · **Blockers:** —

### Stage 3 · The memory experience

#### MEM-001 · Photos in the memory form
- **Objective:** Add, remove and reorder photos when creating or editing a memory, with date and place suggested from the first photo.
- **Spec:** [§ MEM-001](OPUS_EXECUTION_PLAN.md#mem-001) · **Affected:** `MemoryForm.jsx`, new `PhotoField.jsx`, `memory.validator.js`, `memory.service.js`, `Photo` model (`position`), new migration
- **Acceptance (summary):** A memory created by hand shows its photos on the card, the map and the reading view; removing a photo deletes its files.
- **Verification:** API tests for attach and detach; e2e create with two photos. · **Notes:** Gap U1. · **Evidence:** 12 API tests and browser tests; [reports/MEM-001.md](reports/MEM-001.md) · **Blockers:** —

#### MEM-002 · Memory reading view
- **Objective:** A page at `/memories/:id` for reliving a memory; editing becomes a secondary action.
- **Spec:** [§ MEM-002](OPUS_EXECUTION_PLAN.md#mem-002) · **Affected:** new `MemoryViewPage.jsx`, `AppRouter.jsx`, `MemoriesPage.jsx`, `MemoryCard.jsx`, `PhotoMap.jsx`, `HomePage.jsx`, `memory.routes.js`, `memory.service.js`
- **Acceptance (summary):** Cards and map pins open the reading view; previous and next work; the edit dialog opens from it.
- **Verification:** API test for the new endpoint; e2e open, navigate, edit. · **Notes:** Gap U2. Every rediscovery feature links here. · **Evidence:** API and browser tests; [reports/MEM-002.md](reports/MEM-002.md) · **Blockers:** —

#### MEM-003 · Timeline: grouping, search, pagination
- **Objective:** Year and month headers, text search, filters and cursor pagination on the memories page. · **Spec:** outline in [UX_UI_TRANSFORMATION.md § 3](UX_UI_TRANSFORMATION.md).
- **Affected (expected):** `MemoriesPage.jsx`, `memory.service.js`, memory query validator · **Acceptance (draft):** 200 memories scroll smoothly; search matches title, text and place.
- **Verification (draft):** API tests for filters and cursors; e2e search. · **Notes:** — · **Evidence:** — · **Blockers:** —

#### MEM-004 · A place for memories without located photos
- **Objective:** Search for a place or drop a pin; the memory then appears on the map. · **Spec:** not written.
- **Affected (expected):** `memories.latitude/longitude`, geocoding search, `MemoryForm.jsx`, `memoryPlaces.js` · **Acceptance (draft):** A memory with a chosen place and no photos has a pin.
- **Verification (draft):** API and e2e tests. · **Notes:** Becomes urgent if platform risk P1 is confirmed. · **Evidence:** — · **Blockers:** —

#### MEM-005 · Two voices: each partner's words and a heart
- **Objective:** Each partner can add their own note to a shared memory and mark a heart, inside the private space. · **Spec:** not written.
- **Affected (expected):** `memory_notes`, `memory_hearts`, reading view · **Acceptance (draft):** Notes are never included in public or link views.
- **Verification (draft):** API tests through `audience.service.js`. · **Notes:** Product hypothesis; define the success measure before building. · **Evidence:** — · **Blockers:** —

#### MEM-006 · Uploads that recover
- **Objective:** A photo is never stored twice, never lost silently, and only what failed is sent again. · **Spec:** [COMPLETION_PLAN.md § MEM-006](COMPLETION_PLAN.md#mem-006).
- **Affected · Acceptance · Verification:** in the spec. · **Notes:** The owner's request of 2026-12-14. · **Evidence:** 3 API tests and 5 browser flows in four browsers; [reports/MEM-006.md](reports/MEM-006.md) · **Blockers:** —

#### MEM-007 · Drafts of a memory
- **Objective:** What was typed survives a reload, another app and a lost connection, and the form never claims more than is true. · **Spec:** [COMPLETION_PLAN.md § MEM-007](COMPLETION_PLAN.md#mem-007).
- **Affected · Acceptance · Verification:** in the spec. · **Notes:** The owner's request of 2026-12-14. · **Evidence:** 7 browser flows in four browsers, and API tests of the key; [reports/MEM-007.md](reports/MEM-007.md) · **Blockers:** —

#### UX-001 · Event rows on phones
- **Objective:** Event rows no longer wrap the type icon and date awkwardly at 360–390px.
- **Spec:** [§ UX-001](OPUS_EXECUTION_PLAN.md#ux-001) · **Affected:** `EventRow.jsx`, `.event-row` rules in `global.css`
- **Acceptance (summary):** No icon alone on a line and no clipped text at 360px and 390px.
- **Verification:** Screenshots at both widths. · **Notes:** Confirmed defect A7. · **Evidence:** A browser test at 360px; [reports/UX-001.md](reports/UX-001.md) · **Blockers:** —

#### UX-002 · "אנחנו" page replaces the partner page
- **Objective:** The couple page celebrates the relationship; disconnect moves to a sensitive area in settings.
- **Spec:** [§ UX-002](OPUS_EXECUTION_PLAN.md#ux-002) · **Affected:** `CouplePage.jsx`, `PartnerCard.jsx`, new `Milestones.jsx`, new `utils/milestones.js`, `SettingsPage.jsx`, `navigation.js`, `MorePage.jsx`
- **Acceptance (summary):** The page shows counters and milestones and has no disconnect button; disconnect works from settings with a confirm dialog.
- **Verification:** Unit tests for milestones; e2e disconnect from settings. · **Notes:** Gap U5. · **Evidence:** 6 unit tests and 2 browser tests; [reports/UX-002.md](reports/UX-002.md) · **Blockers:** —

#### UX-003 · One accessible dialog system
- **Objective:** `Modal` built on `<dialog>` with focus in, trap and restore; a `ConfirmDialog` replaces every `window.confirm`; closing a changed form asks first.
- **Spec:** [§ UX-003](OPUS_EXECUTION_PLAN.md#ux-003) · **Affected:** `Modal.jsx`, new `ConfirmDialog.jsx`, `AppLayout.jsx`, the 10 `window.confirm` call sites, forms
- **Acceptance (summary):** Tab stays inside an open dialog, focus returns on close, no `window.confirm` remains, unsaved text is protected.
- **Verification:** e2e keyboard test; axe on open dialogs. · **Notes:** Confirmed defect A4, ADR-5. Replaces `A11Y-001`. · **Evidence:** 8 new browser tests in four projects; [reports/UX-003.md](reports/UX-003.md) · **Blockers:** —

#### UX-004 · Onboarding in three steps
- **Objective:** Names and date, invite the partner, fill the journal; then a "מתחילים" checklist on home. · **Spec:** outline in [UX_UI_TRANSFORMATION.md § 11](UX_UI_TRANSFORMATION.md).
- **Affected (expected):** `WelcomePage.jsx`, `HomePage.jsx` · **Acceptance (draft):** Every step can be skipped; the checklist disappears when done.
- **Verification (draft):** e2e new-user flow. · **Notes:** — · **Evidence:** — · **Blockers:** —

#### UX-005 · One-tap partner invitation
- **Objective:** Share the invite link through the phone's share sheet; a landing page names the inviter. · **Spec:** [COMPLETION_PLAN.md § UX-005](COMPLETION_PLAN.md#ux-005).
- **Affected (expected):** `InviteCode.jsx`, `CouplePage.jsx`, a public invite-info endpoint · **Acceptance (draft):** The endpoint reveals only the inviter's first name.
- **Verification (draft):** API and e2e tests. · **Notes:** — · **Evidence:** API tests of every ending, and the whole way in from a link in four browsers; [reports/UX-005.md](reports/UX-005.md) · **Blockers:** —

#### UX-006 · Small polish: active community link in view, tablet feed width
- **Objective:** The active link in `CommunityNav` scrolls into view; the feed column is capped at 640px between 768px and 1023px.
- **Spec:** [§ UX-006](OPUS_EXECUTION_PLAN.md#ux-006) · **Affected:** `CommunityNav.jsx`, `global.css`
- **Acceptance (summary):** On `/privacy` at 390px the active pill is fully visible; at 820px a feed photo is at most 640px wide.
- **Verification:** Two screenshots. · **Notes:** — · **Evidence:** A browser test; [reports/UX-006.md](reports/UX-006.md) · **Blockers:** —

#### UX-007 · Loading, empty and error states
- **Objective:** Content-shaped skeletons, single-action empty states, and a retry button on errors. · **Spec:** [COMPLETION_PLAN.md § UX-007](COMPLETION_PLAN.md#ux-007).
- **Affected (expected):** pages that load lists, `EmptyState.jsx`, `ErrorMessage.jsx` · **Acceptance (draft):** No page shows a blank area while loading.
- **Verification (draft):** e2e with a delayed API. · **Notes:** — · **Evidence:** 13 failing screens, loading, a failed refresh and an offline start, in four browsers; [reports/UX-007.md](reports/UX-007.md) · **Blockers:** —

#### UX-008 · Full-screen map on phones
- **Objective:** A button expands the photo map to the whole screen, where one finger pans. · **Spec:** not written.
- **Affected (expected):** `PhotoMap.jsx` · **Acceptance (draft):** Uses `useModalLayer`; Escape and the back button close it.
- **Verification (draft):** e2e on the phone project. · **Notes:** — · **Evidence:** — · **Blockers:** —

#### UX-009 · Motion polish
- **Objective:** A soft transition from a memory card to the reading view and a saved state on buttons, all disabled under reduced motion. · **Spec:** not written.
- **Affected (expected):** `MemoryCard.jsx`, `MemoryViewPage.jsx`, `global.css` · **Acceptance (draft):** No motion when `prefers-reduced-motion: reduce`.
- **Verification (draft):** Manual review. · **Notes:** — · **Evidence:** — · **Blockers:** —

#### UX-010 · Sharing from an edit form keeps what was typed
- **Objective:** "שיתוף ביומן הזוגי" inside an edit form moves the item as it was saved, and closes the form without what was typed since. Save it first, or ask. · **Spec:** not written.
- **Affected (expected):** `ShareToCoupleButton.jsx`, `EventForm.jsx`, `MemoryForm.jsx` · **Acceptance (draft):** Typing and then sharing loses nothing silently.
- **Verification (draft):** e2e. · **Notes:** Found in `UX-003`. The same goes for "לדף החוויה" in the memory form. · **Evidence:** — · **Blockers:** —

#### UX-011 · The app in English
- **Objective:** A language for each account, with texts, dates, errors, invitations and documents in both. · **Spec:** [COMPLETION_PLAN.md § UX-011](COMPLETION_PLAN.md#ux-011).
- **Affected · Acceptance · Verification:** in the spec. · **Notes:** The owner's request of 2026-12-14. · **Evidence:** — · **Blockers:** DEC-008

#### A11Y-001 · Dialog focus management
- **Status note:** `CANCELLED` on 2026-11-17 before any work started: merged into `UX-003`, which changes the same component. The ID is retired.

#### A11Y-002 · Contrast tokens
- **Objective:** Text links, out-of-month calendar days and small tone-colored text meet 4.5:1.
- **Spec:** [§ A11Y-002](OPUS_EXECUTION_PLAN.md#a11y-002) · **Affected:** `global.css`
- **Acceptance (summary):** axe reports no `color-contrast` violations on the audited screens, except text over photos.
- **Verification:** axe run in e2e. · **Notes:** Confirmed defect A6. · **Evidence:** axe finds nothing on 15 screens; [reports/A11Y-002.md](reports/A11Y-002.md) · **Blockers:** —

#### A11Y-003 · Touch targets, accessible names, landmarks
- **Objective:** 44px targets on touch devices, accessible names that include visible text, keyboard access to photo rows, a skip link, and correct landmarks and headings.
- **Spec:** [§ A11Y-003](OPUS_EXECUTION_PLAN.md#a11y-003) · **Affected:** `global.css`, `FeedMemoryCard.jsx`, `StoriesBar.jsx`, `PhotoCarousel.jsx`, `MonthView.jsx`, `PrivacyPage.jsx`, `AuthLayout.jsx`, `MemoryPage.jsx`, `IdeasPage.jsx`, `AppLayout.jsx`
- **Acceptance (summary):** No interactive element under 44px on five phone screens; the listed axe rules pass.
- **Verification:** Automated size check and axe in e2e. · **Notes:** Findings N5–N10. · **Evidence:** Every screen measured and checked in four browsers; [reports/A11Y-003.md](reports/A11Y-003.md) · **Blockers:** —

#### A11Y-004 · The year view on phones: days smaller than a finger
- **Objective:** In the calendar's year view on a phone each day is a button of about 21px. Make the month the target there, as the day is in the month view. · **Spec:** not written.
- **Affected (expected):** `YearView.jsx`, `global.css` · **Acceptance (draft):** No target under 24px in the year view at 390px; a month opens with one tap.
- **Verification (draft):** The size test in `e2e/a11y.spec.js`, with the year view among its screens. · **Notes:** Found in `A11Y-003`. · **Evidence:** — · **Blockers:** —

#### A11Y-005 · Keyboard, large text and the phone's keyboard
- **Objective:** The main flows work with a keyboard only, with text at 200% and with a phone's keyboard open. · **Spec:** [COMPLETION_PLAN.md § A11Y-005](COMPLETION_PLAN.md#a11y-005).
- **Affected · Acceptance · Verification:** in the spec. · **Notes:** The owner's request of 2026-12-14. · **Evidence:** Main flows by keyboard only, 17 screens at 200% text and at 320px, dialogs stay above the phone's keyboard; VoiceOver and a real iPhone wait for the owner (docs/IPHONE_CHECK.md); [reports/A11Y-005.md](reports/A11Y-005.md) · **Blockers:** —

### Stage 4 · Reasons to return

#### LOOP-001 · "היום לפני…" strip
- **Objective:** Surface memories from the same date in earlier years, in one slim strip. · **Spec:** [EXECUTION_PLAN § LOOP-001](OPUS_EXECUTION_PLAN.md#loop-001)
- **Affected:** new `utils/onThisDay.js`, new `TodayStrip.jsx`, `HomePage.jsx` · **Acceptance (draft):** Nothing to show means no strip and no layout change.
- **Verification:** Unit tests with fixed dates; e2e. · **Notes:** Computed in the browser, without the endpoint of the first outline (see the spec). · **Evidence:** 5 unit tests and a browser test; [reports/LOOP-001.md](reports/LOOP-001.md) · **Blockers:** —

#### LOOP-002 · Relationship milestones
- **Objective:** Upcoming and past milestones (day counts, anniversaries, firsts) on "אנחנו" and in the strip. · **Spec:** [EXECUTION_PLAN § LOOP-002](OPUS_EXECUTION_PLAN.md#loop-002)
- **Affected (expected):** `utils/milestones.js` from `UX-002` · **Acceptance (draft):** Pure functions with unit tests; no stored data.
- **Verification (draft):** Unit tests. · **Notes:** — · **Evidence:** 5 unit tests and a browser test; [reports/LOOP-002.md](reports/LOOP-002.md) · **Blockers:** —

#### LOOP-003 · "איך היה?" after an event
- **Objective:** A past date or trip without a memory offers to capture one, prefilled, and links the two. · **Spec:** [EXECUTION_PLAN § LOOP-003](OPUS_EXECUTION_PLAN.md#loop-003)
- **Affected (expected):** `memories.event_id`, today service, `MemoryForm.jsx` · **Acceptance (draft):** Dismissing the prompt does not show it again for that event.
- **Verification:** API, unit and e2e tests. · **Notes:** — · **Evidence:** 5 API tests, 4 unit tests and a browser test; [reports/LOOP-003.md](reports/LOOP-003.md) · **Blockers:** —

#### LOOP-004 · Ideas become a wishlist: planned, done
- **Objective:** An idea can be scheduled as an event and marked done by a memory. · **Spec:** not written.
- **Affected (expected):** `ideas.status/event_id/memory_id`, `IdeasPage.jsx` · **Acceptance (draft):** Existing ideas migrate as "wanted".
- **Verification (draft):** API and e2e tests. · **Notes:** — · **Evidence:** — · **Blockers:** —

#### LOOP-005 · Email reminders for events
- **Objective:** A week and a day before chosen event types, each user gets one email; no duplicates. · **Spec:** not written.
- **Affected (expected):** reminder settings, daily job, `sent_reminders` · **Acceptance (draft):** Idempotent across restarts.
- **Verification (draft):** API tests with a fake clock and the capture transport. · **Notes:** Single-server assumption. · **Evidence:** — · **Blockers:** `ACC-001`.

#### LOOP-006 · "השנה שלנו" yearly recap
- **Objective:** A generated year summary: counts, places, first and last moments. · **Spec:** not written.
- **Affected (expected):** recap service and page · **Acceptance (draft):** Built only from data the viewer can already see.
- **Verification (draft):** API tests. · **Notes:** Aim for December. · **Evidence:** — · **Blockers:** —

#### LOOP-007 · Hebrew calendar
- **Objective:** Hebrew dates beside Gregorian ones, yearly events by Hebrew date, holidays in the calendar. · **Spec:** [EXECUTION_PLAN § LOOP-007](OPUS_EXECUTION_PLAN.md#loop-007)
- **Affected (expected):** `utils/dates.js`, `Event` (`calendar` field), calendar views · **Acceptance (draft):** Existing events are unchanged.
- **Verification:** Unit tests against known conversions, API and e2e tests. · **Notes:** — · **Evidence:** 16 unit tests, 3 API tests and 3 browser tests; [reports/LOOP-007.md](reports/LOOP-007.md) · **Blockers:** —

#### LOOP-008 · Weekly question (hypothesis)
- **Objective:** One question a week; answers are revealed when both have answered. · **Spec:** not written. · **Notes:** Needs a Hebrew question bank and a success measure before any build. · **Evidence:** — · **Blockers:** Hypothesis not validated.

#### LOOP-009 · Letters to the future (hypothesis)
- **Objective:** A note that opens on a chosen date. · **Spec:** not written. · **Notes:** Depends on `ACC-001` for the "your letter opened" email. · **Evidence:** — · **Blockers:** Hypothesis not validated.

#### LOOP-010 · A small note for the partner (hypothesis)
- **Objective:** One sentence waiting on the partner's home page for a day. · **Spec:** not written. · **Notes:** Risk of drifting into chat; last in line. · **Evidence:** — · **Blockers:** Hypothesis not validated.

#### LOOP-011 · "הפעילות שלי" and bookmarks
- **Objective:** What I viewed, liked, shared and saved, for me only. · **Spec:** [COMPLETION_PLAN.md § LOOP-011](COMPLETION_PLAN.md#loop-011).
- **Affected · Acceptance · Verification:** in the spec. · **Notes:** The owner's request of 2026-12-14. · **Evidence:** 16 API tests, 4 browser tests in four engines; [reports/LOOP-011.md](reports/LOOP-011.md) · **Blockers:** —

#### PRINT-001 · Printable book (hypothesis)
- **Objective:** A print-ready PDF of a year or a trip. · **Spec:** not written. · **Notes:** Build on the export from `ACC-005`. · **Evidence:** — · **Blockers:** Hypothesis not validated.

#### AI-001 · "עזרו לי לנסח" (hypothesis)
- **Objective:** Optional help turning a few words into a paragraph. · **Spec:** not written. · **Notes:** Opt-in only. · **Evidence:** — · **Blockers:** DEC-006.

### Stage 5 · App feel and performance

#### PWA-001 · Installable app: manifest, icons, iOS meta
- **Objective:** The site can be added to a phone's home screen with a proper name, icon and theme color.
- **Spec:** [§ PWA-001](OPUS_EXECUTION_PLAN.md#pwa-001) · **Affected:** `client/index.html`, new `client/public/manifest.webmanifest`, new icons
- **Acceptance (summary):** Chromium reports the manifest as installable-ready; iOS meta tags and a 180px icon exist.
- **Verification:** e2e reads the manifest; manual install on one phone. · **Notes:** No service worker in this task. · **Evidence:** 3 tests, Chrome reports it installable; [reports/PWA-001.md](reports/PWA-001.md) · **Blockers:** A manual install on an Android phone and an iPhone, which needs an HTTPS address (`OPS-006`, the owner's steps).

#### PWA-002 · Share photos into the app from the gallery
- **Objective:** On Android, "share to יומן זוגי" opens the memory form with the photos attached. · **Spec:** not written.
- **Affected (expected):** manifest `share_target`, service worker, `MemoryForm.jsx` · **Acceptance (draft):** Works from the Android gallery.
- **Verification (draft):** Manual on a device. · **Notes:** — · **Evidence:** — · **Blockers:** —

#### PWA-003 · Service worker and push notifications
- **Objective:** Cache the app shell; later, push for reminders and partner activity. · **Spec:** not written.
- **Affected (expected):** `vite-plugin-pwa`, push subscription storage · **Acceptance (draft):** No API response is cached by the service worker.
- **Verification (draft):** e2e offline shell. · **Notes:** — · **Evidence:** — · **Blockers:** —

#### PWA-004 · "גרסה חדשה זמינה"
- **Objective:** An app that stayed open on an old version offers the new one, and never reloads in the middle of writing. · **Spec:** [COMPLETION_PLAN.md § PWA-004](COMPLETION_PLAN.md#pwa-004).
- **Affected · Acceptance · Verification:** in the spec. · **Notes:** The owner's request of 2026-12-14. · **Evidence:** two real builds behind one address, two tabs and a draft, in four browsers; [reports/PWA-004.md](reports/PWA-004.md) · **Blockers:** —

#### PERF-002 · Route-level code splitting
- **Objective:** Pages load on demand; Leaflet ships only with the home page. · **Spec:** outline in [TARGET_ARCHITECTURE.md § 9](TARGET_ARCHITECTURE.md).
- **Affected (expected):** `AppRouter.jsx`, `vite.config.js` · **Acceptance (draft):** First-load script under 150 kB compressed.
- **Verification (draft):** Build report. · **Notes:** Also start `users/me` and `spaces` together: after `PERF-001` a second visit on Slow 4G still takes 4.7 s with every file cached, since each request waits for the one before it. · **Evidence:** — · **Blockers:** —

#### PERF-003 · Responsive images (sizes, WebP, placeholders)
- **Objective:** Several sizes and WebP from the server, `srcset` in the client, a blurred placeholder while loading. · **Spec:** not written.
- **Affected (expected):** `image.service.js`, photo routes, photo components · **Acceptance (draft):** A phone downloads no image wider than it needs.
- **Verification (draft):** Network assertions in e2e. · **Notes:** — · **Evidence:** — · **Blockers:** —

#### PERF-004 · Lightweight map places endpoint
- **Objective:** The home map loads only what its pins need. · **Spec:** outline in [TARGET_ARCHITECTURE.md § 7](TARGET_ARCHITECTURE.md).
- **Affected (expected):** `memory.service.js`, `HomePage.jsx`, `PhotoMap.jsx` · **Acceptance (draft):** Home no longer requests the full memory list.
- **Verification (draft):** API test; e2e network assertion. · **Notes:** — · **Evidence:** — · **Blockers:** —

#### ARCH-001 · TanStack Query for server state
- **Objective:** Replace `useAsyncData`, `dataVersion` and `useAutoRefresh` with query keys, a cache between pages and focus refetch. · **Spec:** outline in [TARGET_ARCHITECTURE.md § 2](TARGET_ARCHITECTURE.md).
- **Affected (expected):** every page that loads data, `AppLayout.jsx` · **Acceptance (draft):** Navigating back to a visited page shows data at once.
- **Verification (draft):** The whole e2e suite. · **Notes:** ADR-4. Migrate page by page. · **Evidence:** — · **Blockers:** —

#### SHARE-001 · Link previews (Open Graph) and `noindex` rules
- **Objective:** Shared memory and profile links show a title, description and image in messaging apps; private and link-only pages are not indexed.
- **Spec:** [§ SHARE-001](OPUS_EXECUTION_PLAN.md#share-001) · **Affected:** `app.js`, new `sharePreview.service.js`, `socialPhoto.service.js`
- **Acceptance (summary):** `GET /m/:id` for a public or link memory returns Open Graph tags; for a private one it returns the plain shell.
- **Verification:** API tests on the returned HTML for each visibility. · **Notes:** Must go through `audience.service.js`. · **Evidence:** 13 API tests on the page itself; [reports/SHARE-001.md](reports/SHARE-001.md) · **Blockers:** —

### Stage 6 · Operations and scale

#### OPS-003 · Container image, deploy guide, env validation
- **Objective:** A `Dockerfile`, a deploy guide for the chosen host, and startup validation of environment variables. · **Spec:** not written.
- **Affected (expected):** new `Dockerfile`, `config/index.js`, `README.md` · **Acceptance (draft):** A missing required variable stops startup with a clear message.
- **Verification (draft):** Build and run the image. · **Notes:** — · **Evidence:** — · **Blockers:** DEC-004.

#### OPS-004 · Structured logs and error reporting hook
- **Objective:** JSON request logs with a request id and no personal content; one optional hook for an error tracker. · **Spec:** not written.
- **Affected (expected):** `app.js`, `errorHandler.js` · **Acceptance (draft):** No email, title or text appears in logs.
- **Verification (draft):** API test that inspects log output. · **Notes:** — · **Evidence:** — · **Blockers:** —

#### OPS-005 · PostgreSQL: support properly or drop the claim
- **Objective:** Either add the driver and run the API suite on PostgreSQL in CI, or remove the claim from the README. · **Spec:** not written.
- **Affected (expected):** `server/package.json`, migrations, CI · **Acceptance (draft):** The README matches reality.
- **Verification (draft):** CI matrix or README diff. · **Notes:** Includes the unique-pairing constraint (S14). · **Evidence:** — · **Blockers:** DEC-004.

#### OPS-006 · Everyday use from the owner's computer
- **Objective:** Both phones use the real journal at an HTTPS address, for free, from the owner's computer. · **Spec:** the owner's request (`DEC-004`).
- **Affected:** `server/scripts/home.js`, `server/scripts/homeRelease.js`, `start-journal.cmd`, `config/index.js`, `server.js`, [HOME_SERVER.md](../HOME_SERVER.md) · **Acceptance:** A double click runs the last finished version; only this computer reaches it directly; a guide covers the rest.
- **Verification:** `home.test.js`, and a full start on a separate copy. · **Notes:** — · **Evidence:** [reports/OPS-006.md](reports/OPS-006.md) · **Blockers:** The owner's first start of the real journal, and Tailscale on both phones.

#### OPS-007 · "דווח על בעיה"
- **Objective:** A short description of a problem reaches the owner, with a preview of every detail that goes along. · **Spec:** [COMPLETION_PLAN.md § OPS-007](COMPLETION_PLAN.md#ops-007).
- **Affected · Acceptance · Verification:** in the spec. · **Notes:** The owner's request of 2026-12-14. · **Evidence:** 6 API tests, 3 unit tests, 4 browser tests in four engines; [reports/OPS-007.md](reports/OPS-007.md) · **Blockers:** —

#### ARCH-002 · Detect concurrent edits
- **Objective:** A `version` on memories and events; a stale save returns 409 and the client offers a choice. · **Spec:** [COMPLETION_PLAN.md § ARCH-002](COMPLETION_PLAN.md#arch-002).
- **Affected (expected):** models, CRUD service, forms · **Acceptance (draft):** Two simultaneous edits never lose one silently.
- **Verification (draft):** API test with two clients. · **Notes:** — · **Evidence:** 10 API tests, 7 unit tests and 4 browser flows in four browsers; [reports/ARCH-002.md](reports/ARCH-002.md) · **Blockers:** —

#### ARCH-003 · Object storage behind `photoStorage`
- **Objective:** An S3-compatible implementation of `photoStorage.service.js`, selected by configuration. · **Spec:** not written.
- **Affected (expected):** `photoStorage.service.js` only · **Acceptance (draft):** The API suite passes with either backend.
- **Verification (draft):** API suite twice. · **Notes:** Only when the host requires it. · **Evidence:** — · **Blockers:** DEC-004.

## Decision log

Newest first. Never edit or delete an entry; add a new one that supersedes it.

| Date | Decision | By | Affects |
|---|---|---|---|
| 2026-12-13 | `DEC-001`: freeze the community. What exists stays, only safety tools are added, and the work goes into the private journal. | Owner | `COM-001`, `COM-002` |
| 2026-12-13 | `DEC-002`: yes, one slim strip between the map and the calendar on the home page. | Owner | `LOOP-001`, `LOOP-002`, `LOOP-003` |
| 2026-12-13 | `DEC-007`: yes to the Hebrew calendar (dates, holidays, yearly events by the Hebrew date), after "היום לפני…". | Owner | `LOOP-007` |
| 2026-12-13 | `DEC-004`: start free, from the owner's own computer, with Tailscale for the two phones. A paid server may come later; `OPS-003`, `OPS-005` and `ARCH-003` wait until then. | Owner | `OPS-006`, `OPS-003`, `OPS-005`, `ARCH-003` |
| 2026-11-17 | Roadmap created from the audit of commit `85d1c8e`. ADR-1 to ADR-8 proposed in [TARGET_ARCHITECTURE.md](TARGET_ARCHITECTURE.md). | Architect | All |
| 2026-11-17 | `A11Y-001` merged into `UX-003` and cancelled before work started. | Architect | `UX-003` |

## Change log

Newest first. One line per change to priorities, order, scope or statuses that is not a normal status transition.

| Date | Change | Reason |
|---|---|---|
| 2026-12-14 | Line 13 added to the execution order, with [COMPLETION_PLAN.md](COMPLETION_PLAN.md). `ARCH-002` (now High), `UX-007`, `UX-005`, `ACC-005` and `SEC-006` are specified and `READY`. Added `MEM-006`, `MEM-007`, `PWA-004`, `LOOP-011`, `OPS-007`, `A11Y-005`, `QA-005` (`READY`), `UX-011` (`BACKLOG`) and `DEC-008`. | The owner's request: check an outside plan against the project, sharpen it and carry it out. Sounds and quiet hours were left out, since the app has no sounds. |
| 2026-12-13 | `LOOP-001`, `LOOP-002`, `LOOP-003`, `LOOP-007`, `COM-001` and `COM-002` are specified and `READY`, as line 12 of the execution order. | The owner decided `DEC-001`, `DEC-002` and `DEC-007`. |
| 2026-12-13 | Added `A11Y-004` (backlog). | The year view wasn't in `A11Y-003`, and its days are too small to press on a phone. |
| 2026-12-13 | Added `UX-010` (backlog). | `UX-003` protects unsaved text when a form is closed, but not when the item is shared from inside it. |
| 2026-12-13 | `QA-004` done, without `eslint-plugin-react`. | It does not support ESLint 10, which no longer needs it. |
| 2026-12-13 | `SEC-003` done. | Nothing limited what one account could store. |
| 2026-12-13 | Added `OPS-006` (in review). `OPS-003`, `OPS-005` and `ARCH-003` stay in the backlog although `DEC-004` is decided. | The owner chose to start from their own computer, where a container, PostgreSQL and object storage aren't needed. |
| 2026-12-13 | Fast track added above the execution order, with `OPS-002` before `SEC-001`, and `PWA-001`, `FND-001` and `PERF-001` right after. | The owner's goal: a working app as fast as possible. A backup comes before the first migration that reaches the real journal. |
| 2026-12-13 | `MEM-001` done, and with it the fast track. | The journal itself is complete enough for everyday use. |
| 2026-12-13 | `SEC-002` done. | Uploads were stored exactly as they came. |
| 2026-12-13 | `MEM-002` done. Scrolling is remembered in the whole app. | Every page opened at the height the last one was left at. |
| 2026-12-13 | `QA-002` done. It also found, and `005c688` fixed, an empty page in Safari over plain http. | First runs outside Chromium. |
| 2026-12-13 | Added `FND-006` (done). | The first browser tests found a server error when two people save at the same moment. |
| 2026-12-13 | Added `SEC-007` (done) and `SEC-008` (backlog). | `npm audit` lists 7 vulnerable packages. 3 are fixed without a breaking change; tar, zod, and sequelize with its uuid need major versions. |
| 2026-11-17 | Initial registry: 67 tasks (27 `READY`, 40 `BACKLOG`), 1 cancelled ID, 7 open owner decisions. | Planning cycle 1 |
