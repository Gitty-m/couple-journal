import { socialApi } from '../../api/social.api.js';
import { useSlides } from '../../hooks/useSlides.js';
import SlideArrows from '../../components/common/SlideArrows.jsx';

/** A memory's photos: swiped sideways or moved with the arrows, with dots. Double-tapping likes (handled by the card). */
export default function PhotoCarousel({ photos, onDoubleTap }) {
  const { ref, index, onScroll, goTo } = useSlides(photos.length);

  return (
    <div className="carousel" onDoubleClick={onDoubleTap}>
      <div className="carousel-track" ref={ref} onScroll={onScroll}>
        {photos.map((photo) => (
          <img key={photo.id} src={socialApi.photoUrl(photo.id, 'full')} alt="" loading="lazy" draggable="false" />
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <SlideArrows index={index} count={photos.length} goTo={goTo} />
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
