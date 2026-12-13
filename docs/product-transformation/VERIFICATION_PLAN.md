# Verification Plan

How every change is proven before it counts as done, how releases are checked across browsers and devices, and how product hypotheses are validated. Task statuses live in [MASTER_ROADMAP.md](MASTER_ROADMAP.md); the agent protocol is in [OPUS_INSTRUCTIONS.md](OPUS_INSTRUCTIONS.md).

## 1. The gates

| Gate | Command or method | Exists after |
|---|---|---|
| G1 · Lint and format | `npm run lint && npm run format:check` | `QA-004` |
| G2 · Unit and API tests | `npm test` | `QA-001` |
| G3 · Build | `npm run build` | today |
| G4 · End-to-end | `npm run e2e` (Chromium and WebKit must pass; Firefox reported) | `QA-002` |
| G5 · Accessibility | the axe spec in the e2e suite, against its allow-list | `QA-002` |
| G6 · Visual check | screenshots of every changed screen at 390px and 1440px, compared with before | today |
| G7 · Docs | `CLAUDE.md`, `README.md`, `.env.example` describe the new behavior | today |
| G8 · CI | the GitHub Actions run on the pushed commit is green | `QA-003` |

Until a gate exists, its task's spec says what to do instead (usually a manual check recorded in the report). A gate that exists is never skipped.

## 2. Gates by kind of change

| Kind of change | Required gates | Also required |
|---|---|---|
| Server only (service, route, validator) | G1, G2, G3, G7 | An API test for every new behavior and every error path |
| UI change | G1–G6 | Keyboard walk-through of the changed screen; no new axe rule in the allow-list |
| Database migration | G1–G4 | The migration checklist (§ 3) |
| Security or privacy | G1–G4 | A test that fails without the fix; a check of every read path the rule affects |
| Performance | G1–G4 | Before and after measurements (§ 4) |
| Docs or tooling only | G1, G3 | — |

## 3. Migration checklist

1. The migration is a new numbered file; no applied migration is edited.
2. New columns have defaults, so existing rows stay valid.
3. On a copy of a database at the previous version, with sample data: `up`, check row counts and indexes, `down`, check again, `up` again.
4. On SQLite, `down` follows the rule in `CLAUDE.md` (drop the index, then `ALTER TABLE … DROP COLUMN`); never `removeColumn`.
5. The server starts against the copy and the API suite passes.
6. Before the change reaches real data, a backup exists (`OPS-002`).

## 4. Performance

**Method.** A production build served by the server on a temporary database; Chromium with an empty cache; the home page of a signed-in user with three memories, two with located photos. Record requests, transferred bytes by type, and the time until the title, the map pins and the map tiles appear. Run once on desktop and once with Slow 4G and a 4× CPU slowdown at 390px.

**Baseline (2026-11-17, commit `85d1c8e`):**

| Measure | Desktop | Phone, Slow 4G, 4× CPU |
|---|---|---|
| Requests | 44 | 29 |
| Script transferred | 600 kB | 600 kB |
| CSS transferred | 75 kB | 75 kB |
| Fonts transferred | 43 kB | 43 kB |
| Title | 0.30 s | 9.0 s |
| Map pins | 0.37 s | 10.0 s |
| Map tiles | 0.42 s | 11.1 s |

**Budget (targets after `PERF-001` and `PERF-002`):** script under 150 kB compressed on first load, CSS under 25 kB, title under 3.5 s on the phone profile, layout shift under 0.1.

## 5. Accessibility

- **Automated, every UI change:** axe-core with the WCAG 2.0, 2.1 and 2.2 A and AA tags on login, home, memories, events, ideas, feed, notifications, privacy, settings, more, the memory dialog and the add dialog, at 390px.
- **Allow-list:** the e2e suite starts with the rule ids found in the audit ([COMPATIBILITY_QUALITY.md](COMPATIBILITY_QUALITY.md) § 5). A task may only remove ids from it. The list must be empty after `UX-003`, `A11Y-002` and `A11Y-003`.
- **Touch targets:** an e2e assertion that no `a` or `button` in the main areas is under 44px on the phone projects (after `A11Y-003`).
- **Manual, before each release:** keyboard only through sign-in, adding a memory, the calendar and the feed; VoiceOver on an iPhone and TalkBack on Android for the same flows, in Hebrew.

## 6. Browsers and devices

**Automated (G4):** Chromium desktop, Chromium phone, WebKit phone, Firefox desktop.

**Manual release check** on real devices, using the matrix in [COMPATIBILITY_QUALITY.md](COMPATIBILITY_QUALITY.md) § 3: iPhone with Safari, an Android phone with Chrome, Safari on a Mac, Firefox. Record the device, OS and browser versions and the result of each flow in the release notes.

**First manual checks to schedule**, because they can change priorities:
1. **Android location in imported photos** (platform risk P1). If Chrome on Android strips GPS from picked photos, raise `MEM-004` to High and fold a place step into the import.
2. **iPhone keyboard over forms** (P3): fill a long memory in the bottom sheet.
3. **The map with touch** (P6): scroll past it with one finger; move it with two.

## 7. Security checks

- Every security task ships a test that fails before the fix.
- After `SEC-001`: an old password and an old cookie are refused after Google linking.
- After `SEC-002`: no stored file contains an `Exif` segment; non-images are refused.
- After `FND-004` and `SHARE-001`: every public read path (`/api/social/*`, `/m/:id` preview) is tested for each visibility and for deleted content.
- Before a public launch: an external penetration test, and a restore drill from backup.

## 8. Release checklist

A release is a set of `DONE` tasks pushed to production.

- [ ] G1–G5 and G8 green on the release commit.
- [ ] Manual device matrix run (§ 6) for any release that changes UI.
- [ ] Migrations went through § 3; a fresh backup exists.
- [ ] `README.md` and `.env.example` list every new variable.
- [ ] The owner has seen the changed screens.

## 9. Product validation

The vision in [PRODUCT_VISION.md](PRODUCT_VISION.md) names five measures. They are hypotheses until measured.

- **How to measure:** aggregate counts computed by the server (a small script or an admin-only endpoint, a future task), never per-user content, never a third-party tracker.
- **When:** a first reading one month after the stage 3 tasks are `DONE`, then monthly.
- **Hypothesis features** (marked as such in the roadmap) get a success measure written into their spec before they are built. If the measure is not met after a month, the feature is simplified or removed, and the decision is logged.
