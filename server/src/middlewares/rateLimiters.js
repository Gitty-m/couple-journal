import rateLimit from 'express-rate-limit';

/** Slows down password guessing on login/register. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'יותר מדי ניסיונות, נסו שוב בעוד כמה דקות' } },
});
