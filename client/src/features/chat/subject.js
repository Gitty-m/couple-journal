import { COURTESY, TIES, word } from './vocabulary.js';

export const without = (text, source) => text.replace(word(source), '$1').replace(/\s+/g, ' ').trim();
const EDGES = /^[\s,.:;!?-]+|[\s,.:;!?-]+$/g;

/**
 * What is left of a request without its dates and hours (`cut`: { start, end } each, or null), its verb and the like
 * (`drop`) and its courtesies: the name of the thing itself.
 */
export function subjectOf(text, { cut = [], drop = [] }) {
  let rest = text;
  for (const { start, end } of cut.filter(Boolean).sort((a, b) => b.start - a.start))
    rest = rest.slice(0, start) + rest.slice(end);
  rest = rest.replace(/\s+/g, ' ').trim();
  for (const source of [...drop, COURTESY, COURTESY]) rest = without(rest, source);
  for (let before = null; before !== rest;) {
    before = rest;
    rest = rest.replace(EDGES, '').replace(new RegExp(`^(?:${TIES})(?=\\s|$)\\s*`), '');
  }
  return rest;
}
