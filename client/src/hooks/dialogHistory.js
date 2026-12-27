/**
 * "Back" (the browser's button, or a swipe on an iPhone) closes what is open over the page, instead of leaving the page
 * under it. While a dialog is open the history holds one more entry for the same address, marked `MARK`: going back from
 * it closes the dialog on top. Closed any other way, that entry is taken out again. The router never hears of any of it.
 */
const MARK = 'dialogOpen';

const isMarked = () => Boolean(window.history.state?.[MARK]);

/** Open dialogs that "back" closes, innermost last: { close }. */
const open = [];
let isCovered = () => false;
/** Going back over our own entry, with nothing to do when it arrives. */
let cleaning = false;
/** The router's number for the page under the dialogs: another one means the page itself was left. */
let pageIndex = null;

function mark() {
  if (!isMarked()) window.history.pushState({ ...window.history.state, [MARK]: true }, '');
}

/** Takes our entry out, once nothing is open: not at once, since what closes a dialog may open the next one. */
function clean() {
  setTimeout(() => {
    if (open.length > 0 || cleaning || !isMarked()) return;
    cleaning = true;
    window.history.back();
  }, 0);
}

function onPop(e) {
  if (cleaning) {
    e.stopImmediatePropagation();
    cleaning = false;
    // Another dialog opened on the way
    if (open.length > 0) mark();
    return;
  }
  if (isMarked()) {
    e.stopImmediatePropagation();
    // A dialog that was open here once: there is nothing to come back to, so on to the page itself
    if (open.length === 0) clean();
    return;
  }
  if (open.length === 0 || (window.history.state?.idx ?? null) !== pageIndex) return;
  e.stopImmediatePropagation();
  if (!isCovered()) open.at(-1).close();
  // Still open: it asked something first, or there is another one under it
  setTimeout(() => open.length > 0 && !cleaning && mark(), 0);
}

if (typeof window !== 'undefined') {
  // Before the router's own listener, which isn't there yet
  window.addEventListener('popstate', onPop, true);
  // Reloaded with a dialog open, which isn't there any more
  if (isMarked()) clean();
}

/** `close` runs on "back" while this dialog is the one on top. Returns what to call when it's gone. */
export function openInHistory(close) {
  const layer = { close };
  open.push(layer);
  if (!cleaning) {
    pageIndex = window.history.state?.idx ?? null;
    mark();
  }
  return () => {
    open.splice(open.indexOf(layer), 1);
    if (open.length === 0) clean();
  };
}

/** While `covered()` is true (the lock is over everything), "back" closes nothing. */
export function whileCovered(covered) {
  isCovered = covered;
}

/** How long to wait for a dialog that is closing now. */
const LEAVING_MS = 1000;

/** Resolves once no dialog is open and its entry is gone, for a page that takes the place of the one under it. */
export async function dialogsLeft() {
  const until = Date.now() + LEAVING_MS;
  while ((open.length > 0 || cleaning || isMarked()) && Date.now() < until)
    await new Promise((resolve) => setTimeout(resolve, 10));
}
