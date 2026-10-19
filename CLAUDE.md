# CLAUDE.md

Couple's journal web app ("יומן זוגי"). Hebrew, RTL, mobile-first. npm workspaces monorepo: `server/` (Express API) + `client/` (React SPA).

The owner wants every change to keep a professional, consistent, layered structure. Follow the conventions below on every change; don't take shortcuts that bypass a layer.

## Commands

- `npm run dev` — server (:4000, `node --watch`) + client (:5173, Vite proxies `/api` to :4000)
- `npm run build` — builds the client into `client/dist`
- `npm start` — production server (serves `client/dist` when `NODE_ENV=production`)

## Server (`server/src`) — request flow

`routes` → `middlewares` (requireAuth, validateBody) → `controllers` → `services` → `models`

- **routes/**: one file per resource, mounted in `routes/index.js`. Only wiring: path + middlewares + controller method.
- **validators/**: a zod schema for every request body. Shared pieces live in `validators/common.js` (`isoDate`, `requiredText`, `optionalText`). Error messages are in Hebrew.
- **controllers/**: thin HTTP layer. Read `req`, call a service, send a response. No DB access, no business rules. Express 5 forwards async errors, so no try/catch.
- **services/**: business logic and every DB query. Throw `AppError` (from `utils/AppError.js`) for expected failures. User-owned resources use `createUserOwnedCrudService`, which scopes every query by `userId`. Never query a user-owned model without `userId`.
- **models/**: Sequelize classes. Associations live in `models/index.js`. Columns are camelCase in JS and snake_case in the DB (`underscored: true`). `User.toJSON()` strips credentials.
- **Errors**: `middlewares/errorHandler.js` turns errors into `{ error: { message, details? } }`.
- **Auth**: JWT in the httpOnly cookie `zugi_token`. Signup takes email + password only, and profile fields are filled in afterwards via `PATCH /api/users/me`. Google sign-in verifies the ID token on the server (`google-auth-library`). Sign-in responses are `{ user, isNewUser }`.
- **Schema changes**: `sequelize.sync()` runs on startup for now. Switch to migrations before the first real deployment.

### Adding a resource (server)

Add a model (and its association in `models/index.js`), a validator, a service, a controller and a routes file, then mount the routes in `routes/index.js`.

## Client (`client/src`)

- **api/**: all HTTP goes through `api/http.js` (throws `ApiError` with a Hebrew message). One file per resource; use `createResourceApi` for CRUD.
- **pages/**: one component per route, registered in `router/AppRouter.jsx`. Guards are in `router/guards.jsx`.
- **features/<domain>/**: domain components (forms, rows, cards). **components/**: generic UI only (`common/`, `layout/`, `auth/`).
- **State**: `AuthContext` (user, sign-in methods, `updateProfile`), `ToastContext`. Pages load data with `useAsyncData(loader, [dataVersion])`. Forms use `useSubmit` for pending and error state.
- **Dialogs**: `AppLayout` owns the add/edit modals. Pages call `openDialog(kind, item)` from `useAppLayout()`. After a save, `dataVersion` bumps and pages reload.
- **Dates**: always go through `utils/dates.js`. `YYYY-MM-DD` strings are parsed as local dates.
- **Display constants** (labels, emojis) live in `constants/`. Their keys must match the server enums (`EVENT_TYPES`, `IDEA_CATEGORIES`).
- **Styling**: `styles/global.css` with CSS variables on `:root` and dark mode through `prefers-color-scheme`. Use the existing classes (`card`, `row`, `btn`, `field`, `chips`, `section-title`) before adding new ones.
- **Semantics**: clickable rows and cards are `<button>` or `<Link>`. Only phrasing content (spans) goes inside buttons.

## UI copy

All user-facing text is in Hebrew. Keep the main interface minimal. Advanced options go under "עוד" (More).
