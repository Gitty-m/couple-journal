import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isRealSecret } from './jwtSecret.js';

const env = process.env.NODE_ENV || 'development';
const isProduction = env === 'production';

const builtClient = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../client/dist');

if (isProduction && !isRealSecret(process.env.JWT_SECRET)) {
  throw new Error('JWT_SECRET must be set in production, to a long random string of your own (server/.env)');
}

// 0 means no limit.
const storageQuotaMb = process.env.STORAGE_QUOTA_MB ? Number(process.env.STORAGE_QUOTA_MB) : 5120;
if (!(storageQuotaMb >= 0)) throw new Error('STORAGE_QUOTA_MB must be a number of megabytes (0: no limit)');

export const config = Object.freeze({
  env,
  isProduction,
  port: Number(process.env.PORT) || 4000,
  // Who can reach the server directly: only this computer, unless HOST says otherwise (0.0.0.0 in a container).
  // Everyone else comes through a proxy (Vite, Tailscale), which is what `trust proxy` in app.js counts on.
  host: process.env.HOST || '127.0.0.1',

  // The built React app, which the server serves in production (in development Vite does), or from CLIENT_DIST.
  client: {
    served: isProduction || Boolean(process.env.CLIENT_DIST),
    dist: path.resolve(process.env.CLIENT_DIST || builtClient),
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-only-secret-do-not-use-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '30d',
  },

  auth: {
    cookieName: 'zugi_token',
    cookieMaxAgeMs: 30 * 24 * 60 * 60 * 1000,
  },

  db: {
    // DATABASE_URL (e.g. postgres://...) takes precedence over the local SQLite file.
    url: process.env.DATABASE_URL || '',
    sqliteStorage: process.env.SQLITE_STORAGE || 'data/zugi.sqlite',
  },

  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
  },

  uploads: {
    dir: process.env.UPLOADS_DIR || 'data/uploads',
    // How much room the photos of one space may take.
    quotaBytes: storageQuotaMb === 0 ? Infinity : storageQuotaMb * 1024 * 1024,
    // Room always left free on the photos' disk, for the database and its backups: past it, no upload is taken.
    minFreeBytes: (Number(process.env.UPLOADS_MIN_FREE_MB) || 1024) * 1024 * 1024,
  },

  // Copies of the database and the photos (`npm run backup`), and of the database before every migration.
  backup: {
    dir: process.env.BACKUP_DIR || 'data/backups',
    // How many are kept; older ones are deleted.
    keep: Math.max(1, Number(process.env.BACKUP_KEEP) || 7),
    // The running server makes one by itself once a day, unless this is "off".
    auto: process.env.BACKUP_AUTO !== 'off',
    // Only for tests: where to look for drives, instead of the computer's own.
    driveRoots: (process.env.BACKUP_DRIVE_ROOTS || '').split(',').filter(Boolean),
  },

  // Reminders on the phone. Push services want a way to reach whoever runs the server: a mailto: or https address.
  // Without one, the journal's own https address (from the page that turned reminders on) is given.
  push: {
    contact: process.env.PUSH_CONTACT || '',
  },

  // Parts of the community, each on unless it's set to "off". Nothing stored changes: switched on again, all is back.
  features: {
    stories: process.env.FEATURE_STORIES !== 'off',
    tags: process.env.FEATURE_TAGS !== 'off',
    explore: process.env.FEATURE_EXPLORE !== 'off',
  },

  // Optional: with an API key the photo import asks Claude to title and describe each moment.
  ai: {
    apiKey: process.env.ANTHROPIC_API_KEY || '',
    model: process.env.AI_MODEL || 'claude-opus-5-5',
  },

  // Place names for photo locations come from OpenStreetMap's Nominatim (free, max 1 request/second).
  geocoding: {
    enabled: process.env.GEOCODING !== 'off',
    // OpenStreetMap asks every app to identify itself.
    userAgent: process.env.GEOCODING_USER_AGENT || 'zugi-couple-journal/0.1',
  },
});
