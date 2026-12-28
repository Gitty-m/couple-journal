import { plainText } from './dateWords.js';

const YES = 'כן|בטח|ברור|כמובן|בהחלט|יאללה|אוקיי?|בסדר|סבבה|נכון|מאשר|מאשרת|בבקשה|תודה|לגמרי';
const NO = 'לא|תודה|עזוב|עזבי|עזבו|בעצם|לא צריך|אין צורך|תשאיר|תשאירי|ככה|אל';
const only = (source) => new RegExp(`^(?:(?:${source})(?: |$))+$`);
const wordsOf = (text) =>
  plainText(text)
    .replace(/[,.!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * What was written right after a question that has buttons: the button it means ({ label, run }), or null when it isn't an
 * answer to it. The words of a button are that button, "כן" is the one that says yes, and "לא" is the one that says no, or
 * leaves everything as it was.
 */
export function buttonFor(message, input) {
  const buttons = message?.buttons ?? [];
  const said = wordsOf(input);
  const named = buttons.find(({ label }) => wordsOf(label) === said);
  if (named) return named;
  const yes = buttons.find(({ label }) => /^כן(?=,|$)/.test(label));
  if (!yes) return null;
  if (only(YES).test(said)) return yes;
  if (!/^(?:לא|בעצם לא|עזבו?|עזוב)(?= |$)/.test(said) || !only(NO).test(said)) return null;
  return (
    buttons.find(({ label }) => /^לא(?=,|$)/.test(label)) ?? {
      label: 'לא',
      run: () => ({ text: 'בסדר, הכול נשאר כמו שהיה.' }),
    }
  );
}
