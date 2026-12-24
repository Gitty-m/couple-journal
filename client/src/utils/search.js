/**
 * Finding words in Hebrew text the way people type them: without niqqud, with or without final letters, and through
 * the one-letter prefixes Hebrew glues to a word (ו ה ב ל מ ש כ, up to two of them: "ובחיפה" finds "חיפה").
 * Each word of the query must start some word of the text. A query word read without its prefix ("בחיפה" as "חיפה")
 * must be a whole word of the text, of 3 letters at least, so "שמש" doesn't find "משהו" through "מש".
 */

const NIQQUD = /[\u0591-\u05C7]/g;
const FINALS = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const PREFIX_LETTERS = 'והבלמשכ';
const MAX_PREFIXES = 2;

/** Lower case, no niqqud or punctuation, final letters as ordinary ones. */
export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(NIQQUD, '')
    .replace(/[ךםןףץ]/g, (letter) => FINALS[letter])
    .replace(/["'״׳`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** The word, and the word without one or two prefix letters (only while at least two letters remain). */
function stems(word) {
  const forms = [word];
  let rest = word;
  for (let i = 0; i < MAX_PREFIXES && rest.length > 2 && PREFIX_LETTERS.includes(rest[0]); i++) {
    rest = rest.slice(1);
    forms.push(rest);
  }
  return forms;
}

/** The query's words, normalized; an empty query has none. */
export function queryWords(query) {
  const text = normalize(query);
  return text ? text.split(' ') : [];
}

const MIN_STEM = 3;

/** Whether every word of the query begins some word of these texts (also once its prefixes are taken off). */
export function matches(words, ...texts) {
  if (words.length === 0) return false;
  const textWords = normalize(texts.filter(Boolean).join(' ')).split(' ').flatMap(stems);
  return words.every((word) => {
    if (textWords.some((w) => w.startsWith(word))) return true;
    const bare = stems(word)
      .slice(1)
      .filter((form) => form.length >= MIN_STEM);
    return bare.some((form) => textWords.includes(form));
  });
}
