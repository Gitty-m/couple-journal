import { z } from 'zod';

const email = z
  .string({ required_error: 'נא להזין אימייל' })
  .trim()
  .toLowerCase()
  .email('אימייל לא תקין')
  .max(254);

export const registerSchema = z.object({
  email,
  password: z
    .string({ required_error: 'נא להזין סיסמה' })
    .min(6, 'הסיסמה צריכה להכיל לפחות 6 תווים')
    .max(128, 'הסיסמה ארוכה מדי'),
});

export const loginSchema = z.object({
  email,
  password: z.string({ required_error: 'נא להזין סיסמה' }).min(1, 'נא להזין סיסמה').max(128),
});

export const googleSchema = z.object({
  credential: z.string({ required_error: 'חסר טוקן של Google' }).min(10),
});
