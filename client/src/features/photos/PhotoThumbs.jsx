import { useState } from 'react';
import { photosApi } from '../../api/photos.api.js';
import PhotoLightbox from './PhotoLightbox.jsx';

const forLightbox = (photo) => ({
  id: photo.id,
  src: photosApi.fileUrl(photo, 'full'),
  preview: photosApi.fileUrl(photo, 'thumb'),
  width: photo.width,
  height: photo.height,
});

/**
 * Photo previews: a row (`layout="row"`), or a collage with the first photo large (`layout="mosaic"`).
 * When there are more than `max`, the last one shows "+N". With `zoomable`, tapping one opens all of them large
 * (PhotoLightbox), titled `caption`.
 */
export default function PhotoThumbs({ photos, max = 4, layout = 'row', zoomable = false, caption }) {
  const [open, setOpen] = useState(null);
  if (!photos?.length) return null;
  const shown = photos.slice(0, max);
  const extra = photos.length - shown.length;
  // The collage shows a big photo when there's one, two halves for two, and big + two for three or more.
  const className = layout === 'mosaic' ? `photo-thumbs photo-mosaic n${shown.length}` : 'photo-thumbs';

  const content = (photo, i) => (
    <>
      <img src={photosApi.fileUrl(photo, layout === 'mosaic' && i === 0 ? 'full' : 'thumb')} alt="" loading="lazy" />
      {extra > 0 && i === shown.length - 1 && <span className="photo-more">+{extra}</span>}
    </>
  );

  return (
    <span className={className}>
      {shown.map((photo, i) =>
        zoomable ? (
          <button
            key={photo.id}
            type="button"
            className="photo-thumb"
            onClick={() => setOpen(i)}
            aria-label={`הגדלת התמונה (${i + 1} מתוך ${photos.length})`}
          >
            {content(photo, i)}
          </button>
        ) : (
          <span key={photo.id} className="photo-thumb">
            {content(photo, i)}
          </span>
        ),
      )}
      {open !== null && (
        <PhotoLightbox photos={photos.map(forLightbox)} start={open} caption={caption} onClose={() => setOpen(null)} />
      )}
    </span>
  );
}
