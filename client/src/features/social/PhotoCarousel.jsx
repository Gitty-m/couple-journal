import { useRef, useState } from 'react';
import { socialApi } from '../../api/social.api.js';

/** A memory's photos, swiped sideways, with dots. Double-tapping likes (handled by the card). */
export default function PhotoCarousel({ photos, onDoubleTap }) {
  const [index, setIndex] = useState(0);
  const track = useRef(null);

  // RTL scrolls with negative scrollLeft in some browsers, so use its size only.
  const onScroll = () => setIndex(Math.round(Math.abs(track.current.scrollLeft) / track.current.clientWidth));

  return (
    <div className="carousel" onDoubleClick={onDoubleTap}>
      <div className="carousel-track" ref={track} onScroll={onScroll}>
        {photos.map((photo) => (
          <img key={photo.id} src={socialApi.photoUrl(photo.id, 'full')} alt="" loading="lazy" draggable="false" />
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <span className="carousel-count">
            {index + 1}/{photos.length}
          </span>
          <div className="carousel-dots" aria-hidden="true">
            {photos.map((photo, i) => (
              <span key={photo.id} className={i === index ? 'on' : undefined} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
