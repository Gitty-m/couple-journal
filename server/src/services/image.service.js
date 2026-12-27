import sharp from 'sharp';
import { AppError } from '../utils/AppError.js';
import { createLimiter } from '../utils/concurrency.js';

/** Longest side, in pixels, of a stored photo and of its preview. */
const FULL_SIZE = 1920;
const THUMB_SIZE = 480;
const TINY_SIZE = 16;

const INPUT = { failOn: 'error', limitInputPixels: 50_000_000 };

// Only what we accept is ever parsed, whatever a file claims to be (sharp also reads SVG, TIFF and more).
sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({ operation: ['VipsForeignLoadJpeg', 'VipsForeignLoadPng', 'VipsForeignLoadWebp'] });
// Nothing is asked for twice, so nothing is worth keeping.
sharp.cache(false);

// A large photo takes a lot of memory while it's open.
const takeTurn = createLimiter(2);

const fit = (size) => ({ width: size, height: size, fit: 'inside', withoutEnlargement: true });

/**
 * Images as we keep them. Whatever was uploaded is opened and written again: upright, no larger than needed, as a
 * JPEG without any metadata (a camera writes the exact place inside the file).
 */
export const imageService = {
  /** The stored versions of an image: { full, thumb, width, height }. Anything that isn't a whole image is refused. */
  process(buffer) {
    return takeTurn(async () => {
      try {
        const full = await sharp(buffer, INPUT)
          .rotate() // as the camera was held
          .resize(fit(FULL_SIZE))
          .flatten({ background: '#fff' }) // JPEG has no transparency
          .jpeg({ quality: 82, mozjpeg: true })
          .toBuffer({ resolveWithObject: true });
        const thumb = await sharp(full.data).resize(fit(THUMB_SIZE)).jpeg({ quality: 75, mozjpeg: true }).toBuffer();
        return { full: full.data, thumb, width: full.info.width, height: full.info.height };
      } catch {
        throw AppError.badRequest('הקובץ אינו תמונה תקינה');
      }
    });
  },

  /** A picture as 16 x 16 dots, their colors one after another. At another size or quality it's almost the same. */
  tiny(buffer) {
    return sharp(buffer, INPUT)
      .toColourspace('srgb')
      .removeAlpha()
      .resize(TINY_SIZE, TINY_SIZE, { fit: 'fill' })
      .raw()
      .toBuffer();
  },

  /** Whether a stored image and its preview are already as `process` makes them. */
  async isClean({ full, thumb }) {
    const check = async (buffer, size) => {
      const m = await sharp(buffer, INPUT).metadata();
      return (
        m.format === 'jpeg' &&
        Math.max(m.width, m.height) <= size &&
        !(m.exif || m.xmp || m.iptc || m.icc || m.orientation)
      );
    };
    const checks = await Promise.all([check(full, FULL_SIZE), check(thumb, THUMB_SIZE)]).catch(() => [false]);
    return checks.every(Boolean);
  },
};
