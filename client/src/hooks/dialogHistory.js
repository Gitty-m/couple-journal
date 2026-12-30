/**
 * "Back" (the browser's button, or a swipe on an iPhone) closes what is open over the page, instead of leaving the page
 * under it. A dialog adds one more entry to the history for the same address, marked 'dialog': going back from it closes the
 * dialog on top. Closed any other way, the entry stays, and then:
 * - the next page takes its place, and the next dialog on this page uses it again;
 * - going back from it goes on, past the page itself, so no press is lost.
 * The router never hears of any of it. It has the numbers of its entries in `idx`, and ours has that of the page under it.
 */
const MARK = 'over';
/** Marks: a dialog over the page before it, or another page that came instead of it, which "back" shouldn't show again. */
const [DIALOG, INSTEAD] = ['dialog', 'instead'];

const markOf = (state) => state?.[MARK] ?? null;
const indexOf = (state) => state?.idx ?? null;

/** Open dialogs that "back" closes, innermost last: { close }. */
const open = [];
let isCovered = () => false;
/** The entry we're at, as it was before the browser moved from it. */
let here = null;

/** What the history does by itself, under what we add to it (`follow`). */
const own = {};

function mark() {
  if (markOf(window.history.state)) return;
  here = { ...window.history.state, [MARK]: DIALOG };
  own.pushState(here, '');
}

function onPop(e) {
  const left = here;
  here = window.history.state;
  const isOver = markOf(left) && !markOf(here) && indexOf(left) === indexOf(here);
  if (!isOver) {
    // Forward, to a dialog that isn't open any more: the same page
    if (markOf(here) === DIALOG && indexOf(left) === indexOf(here)) e.stopImmediatePropagation();
    return;
  }
  e.stopImmediatePropagation();
  if (open.length === 0) {
    window.history.back();
    return;
  }
  if (!isCovered()) open.at(-1).close();
  if (markOf(left) === INSTEAD) window.history.forward();
  // Still open: it asked something first, or there is another one under it
  else setTimeout(() => open.length > 0 && mark(), 0);
}

/** The router's own moves, from an entry of ours: a new page takes its place, and one that replaces the page stays over it. */
function follow(history) {
  own.pushState = history.pushState.bind(history);
  own.replaceState = history.replaceState.bind(history);
  history.pushState = (state, title, url) => {
    if (markOf(history.state) === DIALOG) own.replaceState(state, title, url);
    else own.pushState(state, title, url);
    here = state;
  };
  history.replaceState = (state, title, url) => {
    const isSamePage = !url || new URL(url, window.location.href).pathname === window.location.pathname;
    const before = markOf(history.state);
    here = before ? { ...state, [MARK]: before === DIALOG && isSamePage ? DIALOG : INSTEAD } : state;
    own.replaceState(here, title, url);
  };
  here = history.state;
}

if (typeof window !== 'undefined' && window.history) {
  follow(window.history);
  // Before the router's own listener, which isn't there yet
  window.addEventListener('popstate', onPop, true);
}

/** `close` runs on "back" while this dialog is the one on top. Returns what to call when it's gone. */
export function openInHistory(close) {
  const layer = { close, then: [] };
  open.push(layer);
  mark();
  return () => {
    open.splice(open.indexOf(layer), 1);
    layer.then.splice(0).forEach((go) => go());
  };
}

/**
 * Runs `go` once the dialog on top is gone, or at once when none is open. For a dialog whose own act leaves the page
 * under it (deleting a memory from its page): the dialog goes first, in the same moment, so a "back" can't come in
 * between and find it still open over a page that is already another (it would close it and stay).
 */
export function afterTopDialog(go) {
  const top = open.at(-1);
  if (top) top.then.push(go);
  else go();
}

/** While `covered()` is true (the lock is over everything), "back" closes nothing. */
export function whileCovered(covered) {
  isCovered = covered;
}
