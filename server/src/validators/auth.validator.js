import { z } from 'zod';

const email = z.string({ required_error: 'נא להזין אימייל' }).trim().toLowerCase().email('אימייל לא תקין').max(254);

/** For new passwords only: shorter ones from before still sign in. */
export const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export const registerSchema = z.object({
  email,
  password: z
    .string({ required_error: 'נא להזין סיסמה' })
    .min(MIN_PASSWORD_LENGTH, `הסיסמה צריכה להכיל לפחות ${MIN_PASSWORD_LENGTH} תווים`)
    .max(MAX_PASSWORD_LENGTH, 'הסיסמה ארוכה מדי'),
});

export const loginSchema = z.object({
  email,
  password: z.string({ required_error: 'נא להזין סיסמה' }).min(1, 'נא להזין סיסמה').max(MAX_PASSWORD_LENGTH),
});

export const googleSchema = z.object({
  credential: z.string({ required_error: 'חסר טוקן של Google' }).min(10),
});
