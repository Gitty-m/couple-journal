import rateLimit from 'express-rate-limit';
import { userService } from '../services/user.service.js';
import { knowsDevice } from '../utils/deviceCookie.js';

/** Slows down password guessing on login/register. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'יותר מדי ניסיונות, נסו שוב בעוד כמה דקות' } },
});

/**
 * Wrong passwords for one account, from anywhere: the per-address limit above doesn't stop guessing spread over many
 * addresses. Only failures count, and a browser that signed in to this account before (deviceCookie.js) is let through,
 * so whoever guesses can't keep the owner out. Runs after validateBody, which lowers the email's case.
 */
export const accountGuessLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `login:${req.body.email}`,
  skip: async (req) => knowsDevice(req, await userService.findByEmail(req.body.email)),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      message:
        'יותר מדי סיסמאות שגויות לחשבון הזה בשעה האחרונה. אפשר לנסות שוב בעוד שעה, או להתחבר ממכשיר שכבר התחברתם ממנו',
    },
  },
});

/** Recovery codes for one account: 10 wrong ones an hour, from anywhere. A code is far too long to guess anyway. */
export const recoveryGuessLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `recover:${req.body.email}`,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'יותר מדי קודים שגויים לחשבון הזה בשעה האחרונה. אפשר לנסות שוב בעוד שעה' } },
});

/**
 * Sign-up says when an email already has an account (there is no mail to say it in), so asking about many is stopped:
 * only those answers count, and a family signing up from one home isn't bothered.
 */
export const takenEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  requestWasSuccessful: (_req, res) => res.statusCode !== 409,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'יותר מדי ניסיונות הרשמה, נסו שוב בעוד שעה' } },
});

/**
 * Writing in the journals, counted by user: far more than people write, a wall for a program that fills the disk. An
 * import and a restore are one request each.
 */
export const journalWriteLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 1000,
  skip: (req) => req.method === 'GET',
  keyGenerator: (req) => req.user.id,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'נשמרו הרבה מאוד דברים בשעה האחרונה, נסו שוב מאוחר יותר' } },
});

/** Likes, comments, follows, tags and stories: generous for people, a wall for spam. */
export const socialWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'יותר מדי פעולות בזמן קצר, נסו שוב בעוד כמה דקות' } },
});

/** Public reads of the community: plenty for a person scrolling, a wall for collecting it all. Photos aren't counted. */
export const socialReadLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  skip: (req) => req.path.startsWith('/photos/'),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'יותר מדי בקשות בזמן קצר, נסו שוב בעוד דקה' } },
});

/**
 * Every photo upload (memories, stories, profile pictures), counted by user: an import of 1,000 photos passes.
 * Goes after requireAuth, and before the file is read.
 */
export const photoUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 1500,
  keyGenerator: (req) => req.user.id,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'העליתם הרבה תמונות בשעה האחרונה, נסו שוב מאוחר יותר' } },
});

/** Problems with the app, which anyone can write about. */
export const problemLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'נשלחו כמה דיווחים בשעה האחרונה. אפשר לנסות שוב מאוחר יותר' } },
});

/** A copy of both journals reads every photo in them. */
export const exportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.user.id,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'הורדת כמה עותקים בשעה האחרונה. אפשר לנסות שוב מאוחר יותר' } },
});

/** Restoring from a copy reads and stores every photo in it: a few times an hour is plenty. */
export const restoreLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => req.user.id,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'היו כמה שחזורים בשעה האחרונה. אפשר לנסות שוב מאוחר יותר' } },
});

/** Each photo import plan can call the AI model many times, so keep repeats in check. */
export const photoImportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'יותר מדי ייבואים בשעה האחרונה, נסו שוב מאוחר יותר' } },
});

/** A test reminder: enough to try it on each phone, not enough to flood one. */
export const pushTestLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => req.user.id,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'נשלחו כמה הודעות ניסיון. אפשר לנסות שוב בעוד כמה דקות' } },
});
