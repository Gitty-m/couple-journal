const APP_NAME = 'יומן זוגי';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (character) => ENTITIES[character]);

const meta = (key, name, content) => `<meta ${key}="${name}" content="${escapeHtml(content)}" />`;

/**
 * The app's page with a head for this address: the title and picture a link to it shows elsewhere (`preview`, see
 * sharePreview.service.js), and `noindex` unless search engines may list it. `url` is its full address, and
 * `version` is what the open app compares with the server's, to know that there is a newer one.
 */
export function withHead(html, { preview, url, version }) {
  const tags = [meta('name', 'app-version', version)];
  if (!preview?.indexable) tags.push(meta('name', 'robots', 'noindex'));
  if (preview) {
    tags.push(
      meta('property', 'og:type', 'article'),
      meta('property', 'og:site_name', APP_NAME),
      meta('property', 'og:locale', 'he_IL'),
      meta('property', 'og:url', url),
      meta('property', 'og:title', preview.title),
      meta('name', 'twitter:card', preview.imagePath ? 'summary_large_image' : 'summary'),
    );
    if (preview.description) tags.push(meta('property', 'og:description', preview.description));
    if (preview.imagePath) tags.push(meta('property', 'og:image', new URL(preview.imagePath, url).href));
  }
  const title = preview ? `${preview.title} · ${APP_NAME}` : APP_NAME;
  // A function, since user text may hold "$&", which replace() would fill in.
  return html.replace(/<title>.*?<\/title>/s, () => [`<title>${escapeHtml(title)}</title>`, ...tags].join('\n    '));
}
