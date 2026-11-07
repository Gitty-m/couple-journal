import rateLimit from 'express-rate-limit';

/** Slows down password guessing on login/register. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'יותר מדי ניסיונות, נסו שוב בעוד כמה דקות' } },
});

/** Likes, comments, follows, tags and stories: generous for people, a wall for spam. */
export const socialWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'יותר מדי פעולות בזמן קצר, נסו שוב בעוד כמה דקות' } },
});

/** Each photo import plan can call the AI model many times, so keep repeats in check. */
export const photoImportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'יותר מדי ייבואים בשעה האחרונה, נסו שוב מאוחר יותר' } },
});
