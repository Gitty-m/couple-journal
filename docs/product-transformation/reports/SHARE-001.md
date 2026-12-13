# SHARE-001 · Link previews (Open Graph) and `noindex` rules

- Date: 2026-12-13
- Status set: DONE
- Commits: the commit that adds this report

## What changed
- `sharePreview.service.js` decides what `/m/:id` and `/u/:handle` show, through `audience.service.js` as an anonymous viewer. `utils/pageHead.js` writes it into the page, escaped.
- Everything that isn't public carries `noindex`, the app's own pages included.
- The browser tab has the shared memory's name, and the app's name again after moving on (`usePageTitle`).

## Migrations and dependencies
None.

## Verification
`server/test/link-previews.test.js`: public, by link, private, deleted, unknown, text that looks like code, https behind the proxy, a profile that went private, a disconnected couple. The image's address answers without a cookie. The browser test for sharing checks the tab's name. All gates pass.

## Deviations from the spec
- `index.html` is read for each page rather than once at startup: building the client while the server runs would otherwise leave it naming files that are gone.
- A preview that fails is logged, and the page is sent without it.

## Discovered
None.

## Pending
Pasting a link into WhatsApp, on a phone: it needs the journal running and a phone in its Tailscale network. While the journal is there, only devices in that network can open a link or see its preview.
