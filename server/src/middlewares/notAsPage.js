/**
 * The API's answers are for the app, not for the address bar: when the browser says the user opened an address as a
 * page (Sec-Fetch-Mode: navigate), a JSON answer is replaced by the app itself, which shows its lock if the device is
 * locked. So typing /api/... on a locked phone shows no journal. Files (photos, recordings, the copy) are answered as
 * usual: opening a photo in a new tab is a navigation too, and needs the item's own address. The copy of everything has
 * its own rule (onlyFromTheApp).
 */
export function notAsPage(req, res, next) {
  if (req.get('sec-fetch-mode') === 'navigate') {
    res.json = () => res.redirect(303, '/');
  }
  next();
}

/**
 * The whole journal in one file, at an address that is the same for everyone: only from the app's own button, which a
 * locked device doesn't show. Typed in the address bar, or followed from another site, it opens the app instead.
 */
export function onlyFromTheApp(req, res, next) {
  const isElsewhere = (req.get('sec-fetch-site') ?? 'same-origin') !== 'same-origin';
  if (isElsewhere && req.get('sec-fetch-mode') === 'navigate') return res.redirect(303, '/');
  next();
}
