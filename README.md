<div align="center">

# 💕 Couple Journal · יומן זוגי

**A private, shared journal for couples, with an opt-in social layer.**

[![CI](https://github.com/Gitty-m/couple-journal/actions/workflows/ci.yml/badge.svg)](https://github.com/Gitty-m/couple-journal/actions/workflows/ci.yml)
![Status](https://img.shields.io/badge/status-in%20development-orange)
![Node](https://img.shields.io/badge/node-24-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/react-19-61DAFB?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/express-5-000000?logo=express&logoColor=white)

</div>

> [!WARNING]
> **🚧 This project is under active development.**
>
> Features, data structures and APIs may change without notice, and it is not yet ready for production use.

---

## About

Couple Journal is a mobile-first web app (Hebrew, RTL) where two partners keep one shared journal together, alongside a personal journal for each of them. It brings together important dates, shared memories with photos, and ideas for dates and gifts.

On top of the journals sits a **privacy-first social layer**: everything starts private, and a memory or profile is shared by link or made public only when the couple chooses to.

## Features

**The journal**
- **Shared and personal journals** – each user gets a private journal; pairing with a partner by invite code opens a shared one, kept in sync between both.
- **Events and calendar** – birthdays, anniversaries and dates with yearly repeats, day/week/month/year views, Hebrew dates and holidays.
- **Memories with photos** – date and place suggested from photo metadata (EXIF), full-screen viewer, cover photo.
- **Build the journal from photos** – groups a folder of photos into moments, names places, and recognises the couple's faces in the browser.
- **A chat that runs the journal** – "schedule a movie on Thursday", "what do we have this month?"; understood in the browser, with every action reversible.
- **Places we've been** – a 3D globe of every place in the journal, with routes, distance travelled and a passport of stamps.
- **Trash** – deleted items wait 30 days and either partner can restore them.
- **Installable (PWA)** – opens full-screen from the home screen, with separate phone and desktop layouts.

**The social layer**
- Profiles for the personal and the shared journal, a feed (following / discover), likes, comments and replies.
- 24-hour stories, tags that need approval, notifications, blocking and reporting.
- A privacy centre that shows everything shared in one place, with "make everything private".

## Tech stack

| Layer | Technologies |
|-------|--------------|
| Client | React 19, React Router, Vite, three.js and d3-geo (globe), face-api (in-browser face recognition) |
| Server | Node.js, Express 5, Sequelize with Umzug migrations, SQLite |
| Auth | Email and password (bcrypt) or Google Sign-In, JWT in an httpOnly cookie |
| Validation | zod |
| Photos | sharp, exifr, OpenStreetMap Nominatim (place names), optional Claude API for moment titles |
| Quality | Vitest (API and unit tests), Playwright (end-to-end in Chromium, WebKit and Firefox), axe-core (accessibility), ESLint, Prettier, GitHub Actions |

## Getting started

**Prerequisites:** Node.js 24 (see `.nvmrc`) and npm.

```bash
git clone https://github.com/Gitty-m/couple-journal.git
cd couple-journal
npm install
cp server/.env.example server/.env
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:4000/api

The database schema is created and migrated automatically when the server starts.

> **Windows PowerShell:** if you see `running scripts is disabled on this system`, use `npm.cmd run dev`.

## Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Server and client in watch mode |
| `npm test` | Server API tests and client unit tests (Vitest) |
| `npm run e2e` | End-to-end tests in real browsers (run `npx playwright install` once first) |
| `npm run lint` | ESLint, warnings fail too |
| `npm run format:check` | Prettier check (`npm run format` fixes) |
| `npm run build` | Production build of the client into `client/dist` |
| `npm start` | Production server, serves `client/dist` when `NODE_ENV=production` |
| `npm run backup -w server` | Backs up the journal and its photos |

All tests run on a temporary database and never touch real data. GitHub Actions runs lint, format, tests, build and end-to-end tests on every push.

## Project structure

```
couple-journal/
├── client/            # React SPA (Vite)
│   └── src/
│       ├── api/       # HTTP layer, one module per resource
│       ├── features/  # Code grouped by domain: memories, events, calendar, places, social, stories...
│       ├── pages/     # One page per route
│       └── ...        # components, context, hooks, router, styles, utils
├── server/            # Express API
│   ├── src/           # routes → controllers → services → models, plus validators and middlewares
│   ├── scripts/       # Backup, home server, password reset, reports
│   └── test/          # API tests
├── e2e/               # Playwright end-to-end tests
└── docs/              # Guides and product documentation
```

## Documentation

The detailed guides are in Hebrew:

- [Configuration, backup and restore](docs/CONFIGURATION.md) – every `server/.env` setting, Google sign-in, backups
- [API reference](docs/API.md) – all REST endpoints
- [Running at home](docs/HOME_SERVER.md) – running the journal on your own computer for both phones, with Tailscale
- [iPhone checklist](docs/IPHONE_CHECK.md) – what to check on a real iPhone
- [Product roadmap](docs/product-transformation/README.md) – vision, audit and the plan ahead

## Roadmap

Development is ongoing. The current plan, priorities and task status are tracked in [MASTER_ROADMAP.md](docs/product-transformation/MASTER_ROADMAP.md).

## License

Copyright © 2026 Gitty-m. All rights reserved. The source is visible for reference; please ask before reusing it.
