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
 * A row of photo previews; when there are more than `max`, the last one shows "+N".
 * With `zoomable`, tapping one opens all of them large (PhotoLightbox), titled `caption`.
 */
export default function PhotoThumbs({ photos, max = 4, zoomable = false, caption }) {
  const [open, setOpen] = useState(null);
  if (!photos?.length) return null;
  const shown = photos.slice(0, max);
  const extra = photos.length - shown.length;

  const content = (photo, i) => (
    <>
      <img src={photosApi.fileUrl(photo, 'thumb')} alt="" loading="lazy" />
      {extra > 0 && i === shown.length - 1 && <span className="photo-more">+{extra}</span>}
    </>
  );

  return (
    <span className="photo-thumbs">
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
