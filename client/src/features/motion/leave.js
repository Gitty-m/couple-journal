/**
 * The last moment of a dialog, after it has really closed: the focus has gone back and the page works at once, and
 * only a copy of its card (and its dimmed backdrop) stays on top for a fraction of a second.
 * - `fade`: the copy sinks back into the page.
 * - `shatter`: after a deletion, the copy breaks into a few light pieces that drift apart and fade.
 * Nothing at all when the device asks for less motion, or the browser can't animate elements.
 */

const FADE_MS = 200;
const SHATTER_MS = 520;
const COLUMNS = 4;
const ROWS = 3;

/** Until when pieces of a deletion are on the screen: a dialog under it then leaves without a copy, not over them. */
let shatteringUntil = 0;

const calm = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;

/** A copy of `card` at the same place on the screen, with what was typed in it, that nobody can touch. */
function copyOf(card, rect) {
  const copy = card.cloneNode(true);
  const fields = card.querySelectorAll('input, textarea, select');
  copy.querySelectorAll('input, textarea, select').forEach((field, i) => {
    if (field.type === 'file') return;
    field.value = fields[i].value;
  });
  copy.removeAttribute('id');
  copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  copy.classList.add('leaving');
  Object.assign(copy.style, {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    maxHeight: 'none',
    animation: 'none',
    overflow: 'hidden',
  });
  return copy;
}

function backdropFading(ms) {
  const backdrop = document.createElement('div');
  backdrop.className = 'leaving-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  document.body.append(backdrop);
  backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }).onfinish =
    () => backdrop.remove();
}

function fade(card, rect) {
  if (Date.now() < shatteringUntil) return;
  const copy = copyOf(card, rect);
  // Inside the dialog's own layer it would go with the dialog: on the page, above everything
  document.body.append(copy);
  copy.animate(
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'translateY(6px) scale(0.97)' },
    ],
    { duration: FADE_MS, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' },
  ).onfinish = () => copy.remove();
  backdropFading(FADE_MS);
}

/** A small, steady scatter: the same dialog always breaks the same way, and nothing flies far. */
function drift(i) {
  const column = i % COLUMNS;
  const row = Math.floor(i / COLUMNS);
  const x = (column - (COLUMNS - 1) / 2) * 14 + ((i * 7) % 5) - 2;
  const y = (row - (ROWS - 1) / 2) * 12 + 18;
  const turn = ((i * 37) % 13) - 6;
  return { x, y, turn };
}

function shatter(card, rect) {
  shatteringUntil = Date.now() + SHATTER_MS;
  const pieces = [];
  for (let i = 0; i < COLUMNS * ROWS; i++) {
    const piece = copyOf(card, rect);
    const column = i % COLUMNS;
    const row = Math.floor(i / COLUMNS);
    const left = (column * 100) / COLUMNS;
    const top = (row * 100) / ROWS;
    // Each piece reaches a pixel into its neighbours, so no hairline shows between them before they part.
    const edge = (percent) => `max(0px, calc(${percent}% - 1px))`;
    piece.style.clipPath = `inset(${edge(top)} ${edge(100 - left - 100 / COLUMNS)} ${edge(100 - top - 100 / ROWS)} ${edge(left)})`;
    pieces.push(piece);
  }
  document.body.append(...pieces);
  pieces.forEach((piece, i) => {
    const { x, y, turn } = drift(i);
    piece.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 1, transform: `translate(${x * 0.3}px, ${y * 0.2}px) rotate(${turn * 0.3}deg)`, offset: 0.25 },
        { opacity: 0, transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(0.92)` },
      ],
      { duration: SHATTER_MS, delay: (i % COLUMNS) * 18, easing: 'cubic-bezier(0.3, 0, 0.6, 1)', fill: 'both' },
    ).onfinish = () => piece.remove();
  });
  backdropFading(SHATTER_MS * 0.7);
}

/** Shows `dialog` leaving, as `dialog.dataset.leave` says ('shatter', or a fade). Call it just before it closes. */
export function leave(dialog) {
  if (calm() || typeof Element.prototype.animate !== 'function') return;
  const card = dialog.querySelector('.modal-card');
  if (!card || !dialog.open) return;
  const rect = card.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;
  try {
    if (dialog.dataset.leave === 'shatter') shatter(card, rect);
    else fade(card, rect);
  } catch {
    // Only a picture of leaving: nothing depends on it
  }
}
