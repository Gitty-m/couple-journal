/** Ideas for the words of a memory, shown under its text while it's empty. Our own words, fit for one writer or two. */
export const WRITING_PROMPTS = Object.freeze([
  'מה הדבר הראשון שעולה כשנזכרים ברגע הזה?',
  'מה הצחיק הכי הרבה?',
  'איך הרגיש האוויר: חם, קר, ריח מיוחד?',
  'מה נאמר שם שכדאי לזכור מילה במילה?',
  'מה היה לא מתוכנן?',
  'מה אכלתם או שתיתם?',
  'איזה שיר התנגן, בראש או ברמקול?',
  'מה היה הרגע הכי שקט?',
  'מה רוצים לספר על זה בעוד עשר שנים?',
  'מי עוד היה שם, ומה הוא הוסיף?',
  'מה הפתיע?',
  'מה היה קשה, ומה עזר?',
  'איזה פרט קטן אף אחד אחר לא היה שם לב אליו?',
  'למה דווקא הרגע הזה ראוי ליומן?',
  'איך נגמר היום?',
  'מה היה חוזרים לעשות שוב?',
  'איזה צבע או אור זכור מהמקום?',
  'מה הרגשת כשזה התחיל, ומה כשזה נגמר?',
]);

/** Another prompt than `current`, picked by `random` (0 ≤ n < 1). */
export function otherPrompt(current, random = Math.random, prompts = WRITING_PROMPTS) {
  const others = prompts.filter((prompt) => prompt !== current);
  return others[Math.floor(random() * others.length)] ?? current;
}
