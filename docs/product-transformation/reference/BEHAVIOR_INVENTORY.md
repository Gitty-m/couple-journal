# Behavior Inventory

The behaviors that must not regress, as the product stands at commit `85d1c8e`. This is the source list for `QA-001` (API tests), `QA-002` (end-to-end tests) and the client unit tests.

## Where this list comes from

- **Development checks.** About 390 checks were run against the product during development (Chromium only). They lived in a temporary folder outside the repository, and **the operating system's temp cleanup has already deleted 7 of the 14 suites** (151 checks, confirmed on 2026-11-17). Their labels were recovered from the session history and from the scripts that survived.
- **`CLAUDE.md`.** Where a check covered behavior that has since changed (for example, automatic moves of couple dates, removed in favor of "nothing moves automatically"), the current rule in `CLAUDE.md` wins and the old check is not listed.
- **Removed features are excluded.** The in-app Google Client ID setup and the Google Photos picker were removed from the code; their checks are not listed.
- **Names are neutral.** "A" and "B" are partners, "F" is a follower, "S" is a stranger.

Level: **API** (server test, `QA-001`), **E2E** (browser test, `QA-002`), **Unit** (pure function test). Behaviors marked **✓** were verified by a development check that passed at `85d1c8e`; the others are documented in `CLAUDE.md` and still need their first test.

## Accounts and sign-in

| ID | Behavior | Level | |
|---|---|---|---|
| B-AUTH-01 | Sign-up takes email and password only and creates exactly one personal space | API | ✓ |
| B-AUTH-02 | A duplicate email is 409 with a Hebrew message | API | |
| B-AUTH-03 | Wrong password is 401 with "אימייל או סיסמה שגויים" | API | |
| B-AUTH-04 | `GET /api/users/me` without a cookie is 401 | API | ✓ |
| B-AUTH-05 | `PATCH /api/users/me` rejects unknown fields and future relationship dates | API | ✓ |
| B-AUTH-06 | Responses never contain `passwordHash` or `googleId`; space members expose only id, name and avatar | API | ✓ |
| B-AUTH-07 | A new user lands on the welcome page; skipping continues to the requested page, including a `/couple?code=` link | E2E | ✓ |
| B-AUTH-08 | First-time visitors are sent to sign-up, returning visitors to login | E2E | |

## Spaces and pairing

| ID | Behavior | Level | |
|---|---|---|---|
| B-PAIR-01 | A non-member's space is 404, as is a malformed space id | API | ✓ |
| B-PAIR-02 | An invite code is 8 characters from an unambiguous alphabet and joins case-insensitively | API | ✓ |
| B-PAIR-03 | Joining with your own code, an unknown code or a used code fails (400 / 404) | API | ✓ |
| B-PAIR-04 | A paired user can neither create an invite nor join a third person (409) | API | ✓ |
| B-PAIR-05 | On pairing, the inviter's start date wins, and a partner with no name gets the name the other entered; an existing name is never overwritten | API | ✓ |
| B-PAIR-06 | Pairing moves no personal content | API | ✓ |
| B-PAIR-07 | Either partner can change the shared start date; the other sees it | API, E2E | ✓ |
| B-PAIR-08 | `PATCH /api/couple` when not paired is 404 | API | ✓ |
| B-PAIR-09 | Disconnect hides the couple space for both; its content is unreachable; disconnecting again is 404 | API | ✓ |
| B-PAIR-10 | The same two people reconnecting get their old space back; pairing with someone new creates a new empty space | API | ✓ |
| B-PAIR-11 | The journal switch appears only once paired; after disconnect the invite card returns | E2E | ✓ |
| B-PAIR-12 | Names in the top bar: both names in the shared journal (and before pairing), only your own in the personal one | E2E | ✓ |
| B-PAIR-13 | The chosen journal (שלנו / שלי) survives a reload | E2E | ✓ |

## What each journal shows

| ID | Behavior | Level | |
|---|---|---|---|
| B-SCOPE-01 | The couple journal lists only the couple space | API | ✓ |
| B-SCOPE-02 | The personal journal lists the personal space plus the active couple space; each row keeps its own `spaceId` | API | ✓ |
| B-SCOPE-03 | A partner never sees the other's personal items, in any journal | API, E2E | ✓ |
| B-SCOPE-04 | Editing or deleting a shared item works through its own space and is 404 through the personal space | API | ✓ |
| B-SCOPE-05 | "לשתף גם ביומן הזוגי" on create puts the item in the couple space; without it, it stays personal | API, E2E | ✓ |
| B-SCOPE-06 | `POST .../:id/move` shares later; moving into a space you are not in fails | API | ✓ |
| B-SCOPE-07 | Shared items show "משותף" (with the author's name when it is the partner) in the personal journal | E2E | ✓ |
| B-SCOPE-08 | After disconnect, the personal journal shows only the user's own items | API | ✓ |

## Events and calendar

| ID | Behavior | Level | |
|---|---|---|---|
| B-CAL-01 | Yearly events repeat in later years; a birthday shows the age; 29 February falls on 28 February in other years | Unit | ✓ |
| B-CAL-02 | Weeks start on Sunday; the week view has 7 days; the year view has 12 months | Unit, E2E | ✓ |
| B-CAL-03 | Today is highlighted; days with events are marked | E2E | ✓ |
| B-CAL-04 | View and date live in the URL (`?view=&date=`) and survive a reload | E2E | ✓ |
| B-CAL-05 | A new or edited event updates the calendar and the day list without a reload | E2E | ✓ |
| B-CAL-06 | A partner's shared event appears on its own; a private one never does | E2E | ✓ |
| B-CAL-07 | Clicking an event opens it for editing; clicking a month in the year view opens that month | E2E | ✓ |
| B-CAL-08 | No sideways scroll in any view at 390px or 1440px | E2E | ✓ |
| B-CAL-09 | The coming week's events appear in the reminder banner on the home page | E2E | |

## Memories and photos

| ID | Behavior | Level | |
|---|---|---|---|
| B-MEM-01 | A memory lists its photos oldest first | API | ✓ |
| B-MEM-02 | Photo files are served only to members, with `private, max-age=2592000, immutable`; the thumbnail is served with `?size=thumb` | API | ✓ |
| B-MEM-03 | A partner cannot read the other's staged or private photos | API | ✓ |
| B-MEM-04 | Deleting a memory deletes its photos and their files | API | ✓ |
| B-MEM-05 | Sharing a memory moves its photos to the couple space; the partner can then see them | API | ✓ |
| B-MEM-06 | Uploads validate latitude and longitude and require a file | API | ✓ |
| B-MEM-07 | Memory cards show the collage; tapping a photo opens the large viewer, not the edit form | E2E | ✓ |
| B-MEM-08 | Memory lists include each photo's latitude and longitude, for members only | API | ✓ |

## Photo import

| ID | Behavior | Level | |
|---|---|---|---|
| B-IMP-01 | A gap in time or a jump in distance starts a new moment; days away from home merge into one trip | Unit, API | ✓ |
| B-IMP-02 | A photo without location joins the moment of its evening; an undated photo is set aside | Unit, API | ✓ |
| B-IMP-03 | A late-night UTC photo lands on the next local day | API | ✓ |
| B-IMP-04 | Every moment gets a title and a mood without AI | API | ✓ |
| B-IMP-05 | Saving creates the memories and deletes the left-out photos; saving the same photos again fails | API | ✓ |
| B-IMP-06 | You cannot import into, or plan with photos of, a space you are not in | API | ✓ |
| B-IMP-07 | Auto mode is the default; the two people seen most are preselected; moments without them are left out | E2E | ✓ |
| B-IMP-08 | Review mode: moments without the couple start unchecked and marked "בלי אתכם"; unselecting the couple checks every moment | E2E | ✓ |
| B-IMP-09 | If no faces are found, every moment is kept | E2E | ✓ |
| B-IMP-10 | Undated and unreadable photos are counted and reported | E2E | ✓ |
| B-IMP-11 | The folder button exists only on computers, not on touch devices | E2E | ✓ |
| B-IMP-12 | The save bar stays above the phone's bottom bar | E2E | ✓ |

## Home page and photo map

| ID | Behavior | Level | |
|---|---|---|---|
| B-HOME-01 | Order: the title "המרחב שלנו", then the map, then "לוח השנה שלנו" at full width below it | E2E | ✓ |
| B-HOME-02 | A heart beats beside the title, about once a second; under reduced motion it is still; the personal journal shows "המרחב שלי" without it | E2E | ✓ |
| B-HOME-03 | "ביחד מאז" shows the start date and the day count | E2E | ✓ |
| B-HOME-04 | No community content on the home page | E2E | ✓ |
| B-HOME-05 | Every located memory is on the map, alone or in a group; a memory without location is not | E2E | ✓ |
| B-HOME-06 | Nearby memories form a group with a count; clicking it zooms in until they separate | E2E | ✓ |
| B-HOME-07 | Clicking a pin opens its memory; hovering names it | E2E | ✓ |
| B-HOME-08 | The chip counts the memories on the map and brings them all back into view | E2E | ✓ |
| B-HOME-09 | A data refresh does not move the map | E2E | ✓ |
| B-HOME-10 | An empty map explains itself and links to the import | E2E | ✓ |
| B-HOME-11 | New users see "בואו נכיר אתכם" and the invite, below the map | E2E | ✓ |
| B-HOME-12 | Map tiles: signed out is 401, off-map coordinates are 404, tiles load through `/api/map/tiles` | API, E2E | ✓ |
| B-HOME-13 | The browser contacts no outside service on the home page | E2E | ✓ |

## Navigation

| ID | Behavior | Level | |
|---|---|---|---|
| B-NAV-01 | Sidebar: "המרחב שלנו" with memories, events, ideas and partner; then "קהילה" with notifications, profile and privacy; settings at the bottom | E2E | ✓ |
| B-NAV-02 | The area the user is in is tinted; profiles (`/u/…`) and shared memories (`/m/…`) count as community | E2E | ✓ |
| B-NAV-03 | Phone bar: בית · חוויות · + · קהילה · עוד; "קהילה" stays lit on every community screen; events light "עוד" | E2E | ✓ |
| B-NAV-04 | Community screens on phones show their own links, feed first | E2E | ✓ |
| B-NAV-05 | "עוד" lists our space, the community and the account | E2E | ✓ |
| B-NAV-06 | The unread count shows on the bell, the sidebar and "קהילה", and clears after opening notifications | E2E | ✓ |

## Social layer

| ID | Behavior | Level | |
|---|---|---|---|
| B-SOC-01 | A profile is created on first use: private, generated handle; the couple profile shows both names and both partners share it | API | ✓ |
| B-SOC-02 | Handles: invalid and reserved are rejected, taken is 409, stored lowercase; availability is checked while typing | API, E2E | ✓ |
| B-SOC-03 | Memories start private; a private memory and its photos are hidden from everyone but members | API | ✓ |
| B-SOC-04 | Making a memory public with a private profile is 409 `profile_private`; the client then offers to make the profile public | API, E2E | ✓ |
| B-SOC-05 | A link memory opens for anyone with the URL, even signed out, with its photos; it is never listed in feeds or on the profile | API | ✓ |
| B-SOC-06 | A public memory appears in explore, and in the following feed only after following; for others it has no `spaceId` and `isMine` is false | API | ✓ |
| B-SOC-07 | The directory lists public profiles only, with search | API | ✓ |
| B-SOC-08 | A like counts once per profile; the journal shows the like count | API | ✓ |
| B-SOC-09 | Comments come as threads one level deep; answering a reply joins its thread; replies count as comments | API | ✓ |
| B-SOC-10 | Comment likes count once per profile; unliking works; an anonymous viewer never has `likedByMe` | API | ✓ |
| B-SOC-11 | Notifications: follow, like (once), comment, reply, comment like (once per liker); never about yourself; the partner sees the couple's notifications | API | ✓ |
| B-SOC-12 | Deleting a comment removes its replies, likes and the notifications about them | API | ✓ |
| B-SOC-13 | A tag is pending (visible only to the memory's owners) until the tagged profile approves; only in shared content | API | ✓ |
| B-SOC-14 | Stories last 24 hours; private stories reach members only; followers see public ones; owners see a view count, never who | API | ✓ |
| B-SOC-15 | A photo story needs a photo; a public story cannot point at a private memory | API | ✓ |
| B-SOC-16 | Blocking hides both ways, removes follows and declines pending tags; unblocking restores visibility | API | ✓ |
| B-SOC-17 | Lockdown makes the profile, every memory and active story private; a signed-out link stops working | API, E2E | ✓ |
| B-SOC-18 | A disconnected couple's profile and memories disappear | API | ✓ |
| B-SOC-19 | Bad ids are 404, a bad feed tab is 400, an empty comment is 400 | API | ✓ |
| B-SOC-20 | Double-tapping a photo likes it; a fast double click on an arrow does not | E2E | ✓ |
| B-SOC-21 | Hebrew wording adapts: plural for couple profiles, "/ה" forms for people | Unit | ✓ |

## Photo viewers

| ID | Behavior | Level | |
|---|---|---|---|
| B-VIEW-01 | Feed carousel: arrows at the same height, the counter matches the photo shown, the end arrow fades | E2E | ✓ |
| B-VIEW-02 | Large viewer: fully opaque, the photo fits the screen uncropped, the left arrow moves forward (RTL) | E2E | ✓ |
| B-VIEW-03 | Arrow keys move the viewer; Escape closes only the top layer | E2E | ✓ |

## Layout

| ID | Behavior | Level | |
|---|---|---|---|
| B-LAY-01 | No sideways scroll on the main pages at 390px | E2E | ✓ |
| B-LAY-02 | A focused field scrolls into view above the phone's bottom bar | E2E | ✓ |

## Migrations

| ID | Behavior | Level | |
|---|---|---|---|
| B-MIG-01 | Every migration's `down` keeps existing rows and indexes (see `0009`) | API | ✓ |
| B-MIG-02 | A fresh database migrates to the latest version on startup | API | ✓ |
