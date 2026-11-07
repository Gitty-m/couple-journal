# CLAUDE.md

Couple's journal web app ("יומן זוגי") with a privacy-first social layer (profiles, feed, stories). Hebrew, RTL, mobile-first. npm workspaces monorepo: `server/` (Express API) + `client/` (React SPA).

The owner wants every change to keep a professional, consistent, layered structure. Follow the conventions below on every change; don't take shortcuts that bypass a layer.

## Commands

- `npm run dev` — server (:4000, `node --watch`) + client (:5173, Vite proxies `/api` to :4000)
- `npm run build` — builds the client into `client/dist`
- `npm start` — production server (serves `client/dist` when `NODE_ENV=production`)
- `npm run db:migrate -w server` / `npm run db:rollback -w server` — apply pending migrations / revert the last one

## Server (`server/src`) — request flow

`routes` → `middlewares` (requireAuth / optionalAuth, requireSpaceMember, loadActingProfile / resolveViewer, validateBody / validateQuery) → `controllers` → `services` → `models`

- **routes/**: one file per resource, mounted in `routes/index.js`. Only wiring: path + middlewares + controller method. Path ids go through `router.param('<name>', uuidParam)`: a non-UUID id is a 404, never a database error.
- **validators/**: a zod schema for every request body and query string (`validateQuery`; Express 5's `req.query` is a getter, so the parsed result shadows it). Shared pieces live in `validators/common.js` (`isoDate`, `requiredText`, `optionalText`, `uuid`). Error messages are in Hebrew.
- **controllers/**: thin HTTP layer. Read `req`, call a service, send a response. No DB access, no business rules. Express 5 forwards async errors, so no try/catch.
- **services/**: business logic and every DB query. Throw `AppError` (from `utils/AppError.js`) for expected failures. Content (events, memories, ideas) lives in a space and uses `createSpaceScopedCrudService` (with `createSpaceScopedCrudController`), which scopes every query by `req.space.id`. Never query content without `spaceId`, and never trust a space id the user is not a member of: resolve it through `spaceService.getForMember`.
- **models/**: Sequelize classes. Associations live in `models/index.js`. Columns are camelCase in JS and snake_case in the DB (`underscored: true`). `User.toJSON()` strips credentials.
- **Errors**: `middlewares/errorHandler.js` turns errors into `{ error: { message, details? } }`.
- **Auth**: JWT in the httpOnly cookie `zugi_token`. Signup takes email + password only, and profile fields are filled in afterwards via `PATCH /api/users/me`. Google sign-in verifies the ID token on the server (`google-auth-library`). Sign-in responses are `{ user, isNewUser }`.
- **Schema changes**: only through a new numbered file in `db/migrations/` (Umzug, exports `up`/`down`, receives `{ queryInterface, Sequelize }`, snake_case column names). Pending migrations run on startup. Never edit an applied migration and never use `sequelize.sync()`. To drop a column in `down`, remove its index and run `ALTER TABLE … DROP COLUMN` (see `0009`): on SQLite, `removeColumn` rebuilds the table and silently loses its indexes and `ON DELETE` rules.
- **Spaces**: every user has a `personal` space (private, created with the user in `userService.create`) and at most one active `couple` space shared with their partner. Membership is in `SpaceMember`. Content routes are mounted under `/api/spaces/:spaceId/...` in `routes/space.routes.js`, behind `requireSpaceMember`, which sets `req.space` or answers 404. Content rows have `spaceId` and `createdBy`. `POST .../:id/move` moves an item to another of the user's spaces (sharing).
- **What each journal shows.** Every row lives in exactly one space and is never duplicated. The couple journal lists only the couple space. The personal journal lists the personal space *plus* the active couple space (`createSpaceScopedCrudService.list`), so whatever is added in the couple journal shows in both partners' personal journals too. Personal content reaches the couple space only when the user approves it: the "לשתף גם ביומן הזוגי" checkbox when creating, or the share button (`POST .../:id/move`) later. Nothing is moved automatically, not even on pairing.
- **Couple profile.** `Space.relationshipStart` is the shared start date (`PATCH /api/couple`), and `User.relationshipStart` is used only before pairing. On pairing, `gatherCoupleFacts` copies the start date (the inviter's wins) and gives a partner with no name the name the other one entered for them.
- **Couple pairing** (`couple.service.js`): an invite code (8 chars, 7 days), joined with `POST /api/couple/join`. Disconnecting sets `endedAt`: the space is hidden from both but kept, and the same two people reconnecting get it back.

- **Photos** (`Photo`, files on disk via `photoStorage.service.js` in `UPLOADS_DIR`, default `data/uploads`): each photo is two JPEGs, `<id>.jpg` and `<id>.thumb.jpg`, that the browser already resized, plus EXIF metadata (`takenAt`, `takenOn` = the camera's local day, `latitude`, `longitude`). They're served at `GET .../photos/:id/file?size=thumb`, behind `requireSpaceMember`. A photo with no `memoryId` is "staged" (part of an unfinished import) and is deleted after a day (`removeAbandoned` on startup). A memory owns its photos: deleting it deletes them and their files, and moving it moves them (`memory.service.js`).
- **Photo import** (`photoImport.service.js`): `POST .../photo-import/plan` groups staged photos into moments (`photoMoments.js`). A new moment starts after a gap in time or a jump in distance. Days in the same area away from "home" (the area with the most days) merge into one trip. Then it names places (`geocoding.service.js`, Nominatim, 1 req/s, cached) and describes each moment. `POST .../photo-import` saves the approved moments as memories and deletes the photos that were left out. Nothing is saved before the user approves.
- **Social layer: a privacy-first network, "a bit like YouTube".** Everything is private by default, and sharing is one explicit click.
  - **Profiles** (`Profile`, one per space). The personal journal's profile is "שלי"; the couple's is "שלנו". A profile is created on first use (`profileService.getOrCreateForSpace`) as private, with a generated `zugi1234` handle. **The journal you're in is the profile you act as:** social writes go under `/api/spaces/:spaceId/...`, where `loadActingProfile` sets `req.profile` and `req.viewer`.
  - **Who sees what lives in one place, `audience.service.js`. Every social query and write must go through it; never write visibility rules elsewhere.**
    - A *viewer* is `{ userId, profile (acting), spaceIds (the user's active spaces), blocked (both directions) }`, or anonymous.
    - Members always see everything in their own spaces.
    - Memories have `visibility`: `private` (the default), `link` (anyone with the URL, even signed out, never listed), or `public` (listed on the profile and in feeds, but only while the profile is public).
    - Making a memory public while the profile is private is a 409 with `details.code: 'profile_private'`. The client then shows `GoPublicForm`.
    - A disconnected couple's profile and content disappear (`isActive`).
    - Blocking hides both ways and drops follows and pending tags between the two profiles.
    - Empty `NOT IN` matches nothing in SQL, so always use `audienceService.notBlocked(viewer)`.
  - **Public reads** (`/api/social`, `social.routes.js`) work signed out: profiles, the directory, profile memories/tagged/stories, a memory, its comments, and photos (`socialPhoto.service.js` checks what each photo belongs to: an avatar, a memory or a story). They use `optionalAuth` plus `resolveViewer`. A signed-in user passes `?as=<spaceId>` to look as that journal's profile.
  - **Feeds** (`socialMemory.service.js`): `following` (followed profiles and our own) and `explore` (all public profiles). Both are ordered by `memories.published_at`, which is set the first time a memory is made public. Pages use a `before` cursor.
  - **Tags** (`Tag`, on a memory or a story) start `pending` and show anywhere only after the tagged profile approves them. Only public profiles can be tagged, and only in shared content.
  - **Stories** (`Story`) last 24h. They have `kind` (photo / text / profile recommendation / memory) and `visibility` (`private` = only the space's members, `public` = followers' bar and the profile). A public story can't point at a private memory. Expired stories are deleted hourly with their images (`server.js`). Owners see a view count, never who viewed.
  - **Comments** (`MemoryComment`, `engagement.service.js`) come as threads: replies are one level deep (`parentId` is always a top-level comment, so answering a reply joins its thread), and comments have likes (`CommentLike`). The replied-to author is notified (`reply`), and so is the memory's profile (`comment`) unless it's the same one. Deleting a comment takes its replies, likes and the notifications about them along (database cascades, `notifications.comment_id`).
  - **Notifications** (`Notification`): follow, like, comment, reply, comment_like, tag, recommend. `notify` never notifies a profile about itself and doesn't repeat follow, like or comment_like.
  - **Privacy center** (`privacy.service.js`): a summary, plus `lockdown`, which makes the profile, every memory of the space and its active stories private.
  - Social writes use `socialWriteLimiter`.
  - Photos have a `purpose`: `memory`, `story` (`storyId`) or `avatar`. Only staged memory photos expire.
- **AI** (`aiDescriber.service.js`): optional. It is active only when `ANTHROPIC_API_KEY` is set (`AI_MODEL` picks the model). Each moment sends up to 3 thumbnails to Claude with a JSON-schema output (title, text, mood). On any failure or refusal it returns null, and the import falls back to a place-based title. The import must keep working without AI.

### Adding a resource (server)

Add a migration, a model (and its association in `models/index.js`), a validator, a service, a controller and a routes file, then mount the routes in `routes/index.js` (or under `/:spaceId` in `routes/space.routes.js` if it is couple/personal content).

## Client (`client/src`)

- **api/**: all HTTP goes through `api/http.js` (throws `ApiError` with a Hebrew message). One file per resource; space content uses `createSpaceResourceApi` (every call takes a `spaceId`).
- **pages/**: one component per route, registered in `router/AppRouter.jsx`. Guards are in `router/guards.jsx`.
- **features/<domain>/**: domain components (forms, rows, cards). **components/**: generic UI only (`common/`, `layout/`, `auth/`).
- **State**: `AuthContext` (user, sign-in methods, `updateProfile`), `SpaceContext` (`currentSpace`, `personalSpace`, `coupleSpace`, `partner`, `relationshipStart`, `isPrivate`, `isSharedItem`, `spaceIdForNew`, `itemLabel`, `setMode`), `ToastContext`. Pages load content from `currentSpace.id` with `useAsyncData(loader, [currentSpace.id, dataVersion])`. Creating goes to `spaceIdForNew(shareWithCouple)` (with `ShareWithCoupleField` in the form), while editing or deleting always uses the item's own `spaceId`, since the personal journal also lists shared items. Copy says "שלנו" unless `isPrivate` ("שלי"). Forms use `useSubmit` for pending and error state.
- **Dialogs**: `AppLayout` owns the add/edit modals. Pages call `openDialog(kind, item)` from `useAppLayout()`. After a save, `dataVersion` bumps and pages reload. `AppLayout` also refreshes on its own (`useAutoRefresh`, see "Partner sync").
- **Dates**: always go through `utils/dates.js`. `YYYY-MM-DD` strings are parsed as local dates. Weeks start on Sunday. `occurrencesBetween` expands yearly events into each year (Feb 29 falls on Feb 28 in other years).
- **Calendar** (`features/calendar/Calendar.jsx`, shown on the home page and not a separate page): day, week, month and year views over the events the page already loaded. Each view in `calendarViews.js` defines `range`, `step` and `title`. The view and date live in the URL (`?view=month&date=YYYY-MM-DD`). Its CSS uses container queries (`.calendar`), so it adapts to the column it's placed in.
- **Photo import** (`pages/PhotoImportPage.jsx` at `/memories/import`, `features/photos/`): `usePhotoImport` runs pick → upload → plan → faces, then one of two modes. "לבנות לבד" (`auto`, the default) goes who → saved → done. "אני אבחר ואתקן" (`review`) goes review → save. **Finding the couple** (`coupleFaces.js`) runs only in the browser: `@vladmandic/face-api` reads the previews, faces are grouped into people, and the two people in the most photos are the guess (`CouplePicker` lets the user fix it). Moments without them are left out (auto) or start unchecked (review). Face data is never sent or stored. The models are served at `/models/face-api/` straight from the package by the `faceModels` plugin in `vite.config.js`, and `prepareFaceRecognition` warms them up during the upload, because the first run compiles GPU programs (~20s). If recognition fails, every moment is kept. `preparePhoto` reads EXIF (`exifr`) and resizes in the browser (1920px + 480px preview), so uploads are small and carry no EXIF. Images the browser can't open (HEIC outside Safari) are counted and skipped. `PhotoThumbs` shows photo previews (memory cards, the memory form, the review). Photo URLs use the photo's own `spaceId`.
- **Social** (`features/social/`, `features/stories/`):
  - **Context.** `SocialContext` (inside `AppLayout`, so it follows the journal switch) holds the acting profile, `setProfile`/`reloadProfile`, and the unread notifications count. The count is polled every 30s and drives the badges on the bell, the sidebar and "עוד". `useSocial()` returns null on public pages opened signed out, so components must handle that (e.g. `FollowButton` turns into a "join" link).
  - **Shared links.** `/u/:handle` and `/m/:id` sit under `SignedInOrPublic` (in `router/guards.jsx`): `AppLayout` when signed in, `PublicLayout` when not. `PublicLayout` gives the same outlet context.
  - **Visibility.** `VisibilityPicker` (🔒/🔗/🌍) changes visibility immediately, not on "שמירה". On `profile_private` it opens `GoPublicForm`.
  - **Finding profiles** happens only in the feed: `ProfileSuggestions` (profiles worth knowing, plus a search by name or @handle) sits beside the feed on desktop and in the "גילוי" tab on phones. There's no separate directory page.
  - **Comments.** `CommentsSection` shows threads (`CommentItem`): likes, replies, folded when a thread has more than 2. Answering a reply starts with its `@handle`, and `@handles` in comments link to profiles.
  - **Forms inside modals.** A form inside a modal must call `e.stopPropagation()` on submit: React bubbles events through portals, so an inner form would submit the outer one (e.g. the memory form).
  - **Modals stack.** Escape closes only the top one (`components/common/Modal.jsx`). `AppLayout` refreshes data whenever a dialog closes, since some changes inside dialogs apply immediately.
  - **Stories.** `StoriesBar` shows ours first, then unseen. In `StoryViewer` (RTL) the left side is "next", holding pauses, and progress is a CSS animation whose `animationend` moves on. `StoryComposer` previews live through the same `StoryContent`.
  - **Wording.** Hebrew wording adapts: plural for couple profiles ("אהבו") and "/ה" forms for people ("אהב/ה"), see `notificationText.js`.
  - **Display constants** are in `constants/visibility.js` and `constants/stories.js` (their keys match the server enums).
- **Partner sync**: once paired, `AppLayout` refreshes every 20s in both journals (the personal one lists shared items too), and whenever the tab regains focus.
- **Display constants** (labels, emojis) live in `constants/`. Their keys must match the server enums (`EVENT_TYPES`, `IDEA_CATEGORIES`). The `couple` flag in `constants/eventTypes.js` only makes the form suggest sharing.
- **Styling**: `styles/global.css` with CSS variables on `:root` and dark mode through `prefers-color-scheme`. Use the existing classes (`card`, `row`, `btn`, `field`, `chips`, `section-title`) before adding new ones.
- **Responsive**: one app with two layouts, chosen in CSS (bottom of `global.css`). Phone styles are the default. 768px+ (tablet) widens content and turns `.list-grid`, `.timeline` and `.columns` into grids. 1024px+ (desktop) shows `<Sidebar>` instead of the top bar (`.phone-only`) and `<BottomNav>`, and enables the page layouts `.home-grid`, `.ideas-layout` and `.feed-layout` (the feed with a suggestions column). Navigation destinations live in `components/layout/navigation.js`, in three groups: the journal (`MAIN_LINKS`), the network (`SOCIAL_LINKS`, led by the feed) and the rest (`MORE_LINKS`). The phone's bottom bar is בית · פיד · + · חוויות · עוד, and "עוד" lists the network (feed first) and the rest. New pages should look right on a phone first, then use these classes to fill wider screens.
- **Semantics**: clickable rows and cards are `<button>` or `<Link>`. Only phrasing content (spans) goes inside buttons.

## UI copy

All user-facing text is in Hebrew. Keep the main interface minimal. Advanced options go under "עוד" (More).
