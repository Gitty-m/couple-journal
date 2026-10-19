import 'dotenv/config';

const env = process.env.NODE_ENV || 'development';
const isProduction = env === 'production';

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

export const config = Object.freeze({
  env,
  isProduction,
  port: Number(process.env.PORT) || 4000,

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
});
