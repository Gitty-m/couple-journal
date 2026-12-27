import { connection } from '../../api/connection.js';

/**
 * A photo that couldn't be loaded (without a connection, one that wasn't opened here before) shows as a soft light, as what
 * has no photo does, and not as the browser's sign of a broken picture. It's asked for again once there is a connection.
 */
const NOTHING = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const MISSING = 'photo-missing';
const isPhoto = (src) => new URL(src, window.location.origin).pathname.startsWith('/api/');

export function softenMissingPhotos() {
  document.addEventListener(
    'error',
    ({ target: image }) => {
      if (!(image instanceof HTMLImageElement) || image.classList.contains(MISSING) || !isPhoto(image.src)) return;
      image.dataset.missing = image.src;
      image.classList.add(MISSING);
      image.src = NOTHING;
    },
    true,
  );
  connection.subscribe(() => {
    if (!connection.isOnline()) return;
    for (const image of document.querySelectorAll(`img.${MISSING}`)) {
      image.classList.remove(MISSING);
      if (image.src === NOTHING) image.src = image.dataset.missing;
    }
  });
}
