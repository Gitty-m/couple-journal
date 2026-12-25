import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { AppError } from '../utils/AppError.js';
import { authService } from './auth.service.js';
import { userService } from './user.service.js';

/** Letters and digits that can't be mistaken for each other when copied by hand (no 0/O, 1/I/L). 32 of them. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const GROUPS = 5;
const GROUP = 4; // 20 characters: about 100 bits, far beyond guessing even without the limits on tries
const WRONG = 'האימייל או קוד השחזור לא נכונים';

/** The code as it is compared: capitals, without spaces and dashes, so it can be typed loosely. */
const plain = (code) => String(code).toUpperCase().replace(/[\s-]/g, '');
const hashOf = (code) => createHash('sha256').update(plain(code)).digest('hex');
const NOBODY = hashOf('no account has this code');

/**
 * A recovery code: made in the settings and saved by the owner, it sets a new password once, without email (the app
 * sends none). Making a new one replaces the old one.
 */
export const recoveryService = {
  /** A new code for `user`, shown once: "ABCD-EFGH-…". The current password is checked first, when there is one. */
  async make(user, { currentPassword }) {
    await authService.checkPassword(user, currentPassword);
    if (!user.passwordHash) throw AppError.badRequest('לחשבון שנכנס רק עם Google אין סיסמה לשחזר');
    let raw = '';
    for (let i = 0; i < GROUPS * GROUP; i += 1) raw += ALPHABET[randomInt(ALPHABET.length)];
    const code = raw.match(new RegExp(`.{${GROUP}}`, 'g')).join('-');
    await user.update({ recoveryCodeHash: hashOf(code), recoveryCodeAt: new Date() });
    return code;
  },

  /** No code any more: a lost note can't be used. */
  async remove(user) {
    await user.update({ recoveryCodeHash: null, recoveryCodeAt: null });
  },

  /**
   * A new password with the code. The code is used up, and every open session ends. The same answer whether the email
   * has no account, the account has no code, or the code is wrong. Returns the user, to sign in on this device.
   */
  async recover({ email, code, newPassword }) {
    const user = await userService.findByEmail(email);
    const expected = Buffer.from(user?.recoveryCodeHash ?? NOBODY);
    const given = Buffer.from(hashOf(code));
    if (!timingSafeEqual(expected, given) || !user?.recoveryCodeHash) throw AppError.unauthorized(WRONG);
    await user.update({ recoveryCodeHash: null, recoveryCodeAt: null });
    return authService.setPassword(user, newPassword);
  },
};
