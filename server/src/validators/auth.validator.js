import { z } from 'zod';
import { COMMON_PASSWORDS } from '../data/commonPasswords.js';

/** The message when the field wasn't sent at all; a wrong type keeps zod's own. */
const whenMissing = (message) => ({ error: (issue) => (issue.input === undefined ? message : undefined) });

const email = z.string(whenMissing('נא להזין אימייל')).trim().toLowerCase().email('אימייל לא תקין').max(254);

/** For new passwords only: shorter ones from before still sign in. */
export const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
/** bcrypt reads only this many bytes: anything after it would not count, so a new password can't be longer. */
const MAX_PASSWORD_BYTES = 72;

/** A password chosen now (signing up, or a change). */
export const newPassword = z
  .string(whenMissing('נא להזין סיסמה'))
  .min(MIN_PASSWORD_LENGTH, `הסיסמה צריכה להכיל לפחות ${MIN_PASSWORD_LENGTH} תווים`)
  .refine((value) => Buffer.byteLength(value) <= MAX_PASSWORD_BYTES, 'הסיסמה ארוכה מדי')
  .refine(
    (value) => !COMMON_PASSWORDS.has(value.toLowerCase()) && !/^(.)\1+$/.test(value),
    'זו סיסמה נפוצה מדי, שמנחשים אותה ראשונה. כדאי לבחור משהו שקשה לנחש, למשל כמה מילים יחד',
  );

export const registerSchema = z.object({ email, password: newPassword });

/** The current one is needed when the account has a password at all (one that signs in only with Google has none). */
export const changePasswordSchema = z.object({
  currentPassword: z.string().max(MAX_PASSWORD_LENGTH).optional(),
  newPassword,
});

export const loginSchema = z.object({
  email,
  password: z.string(whenMissing('נא להזין סיסמה')).min(1, 'נא להזין סיסמה').max(MAX_PASSWORD_LENGTH),
});

/** A new password with a saved recovery code (recoveryService). */
export const recoverSchema = z.object({
  email,
  code: z.string(whenMissing('נא להזין את קוד השחזור')).trim().min(1, 'נא להזין את קוד השחזור').max(64),
  newPassword,
});

/** Making a recovery code asks for the current password, like changing it does. */
export const recoveryCodeSchema = z.object({ currentPassword: z.string().max(MAX_PASSWORD_LENGTH).optional() });

export const googleSchema = z.object({
  credential: z.string(whenMissing('חסר טוקן של Google')).min(10),
});

/** Deleting the account: the password, or the account's email for one that signs in only with Google. */
export const deleteAccountSchema = z.object({
  password: z.string().max(MAX_PASSWORD_LENGTH).optional(),
  email: z.string().max(254).optional(),
});
