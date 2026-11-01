import { photosApi } from '../../api/photos.api.js';

/** A row of photo previews; when there are more than `max`, the last one shows "+N". */
export default function PhotoThumbs({ photos, max = 4 }) {
  if (!photos?.length) return null;
  const shown = photos.slice(0, max);
  const extra = photos.length - shown.length;

  return (
    <span className="photo-thumbs">
      {shown.map((photo, i) => (
        <span key={photo.id} className="photo-thumb">
          <img src={photosApi.fileUrl(photo, 'thumb')} alt="" loading="lazy" />
          {extra > 0 && i === shown.length - 1 && <span className="photo-more">+{extra}</span>}
        </span>
      ))}
    </span>
  );
}
