# PERF-001 · Compress responses, cache hashed assets, add Permissions-Policy

- Date: 2026-12-13
- Status set: DONE
- Commits: the commit that adds this report

## What changed
- `server/src/app.js`: `compression` for text answers; `/assets` kept for a year as immutable; the page itself always asked for again; everything else in `dist` kept for a week, as before.
- A missing file under `/assets` is 404. It used to answer with the page, which a browser that still has an older version would try to run as a script.
- `middlewares/permissionsPolicy.js`: camera, microphone, geolocation and payment are switched off.
- `config.client`: where the built app is. `CLIENT_DIST` serves another folder, for tests.

## Migrations and dependencies
`compression` 1.8.2 in the server, named by the spec.

## Verification
- `server/test/delivery.test.js`, 9 tests, on a small built app made for the test: every acceptance criterion, plus photos untouched and the 404.
- The real build: the main script travels as 188,772 bytes (613,890 unpacked) and the CSS as 20,720.
- `npm test`: 106 + 39 pass. `npm run build` passes.

First load of the home page, empty cache, method of VERIFICATION_PLAN § 4:

| Measure | Desktop, before | after | Phone, Slow 4G, 4× CPU, before | after |
|---|---|---|---|---|
| Script | 618 kB | 190 kB | 618 kB | 190 kB |
| CSS | 77 kB | 22 kB | 77 kB | 22 kB |
| Title | 0.58 s | 0.71 s | 9.87 s | 6.72 s |
| Map pins | 0.66 s | 0.81 s | 11.26 s | 8.10 s |
| Title, second visit | 0.53 s | 0.58 s | 4.90 s | 4.70 s |

One run each. The desktop differences are within the noise of a local server.

## Deviations from the spec
The 404 for missing assets is an addition.

## Discovered
The budget (title under 3.5 s on the phone) is not met yet. A second visit, with every file cached, still takes 4.7 s: the requests wait for each other (page, then `users/me`, then `spaces`, then content), and the whole app's code runs before anything shows. Both belong in `PERF-002`.

## Pending
None.
