import { socialApi } from '../../api/social.api.js';
import { useSlides } from '../../hooks/useSlides.js';
import SlideArrows from '../../components/common/SlideArrows.jsx';

/**
 * A memory's photos: swiped sideways or moved with the arrows, with dots. In the feed, double-tapping likes
 * (handled by the card). In the journal, tapping one opens it (`onOpen(index)`), and `photoUrl` says where its
 * photos are.
 */
export default function PhotoCarousel({
  photos,
  photoUrl = (photo) => socialApi.photoUrl(photo.id, 'full'),
  onDoubleTap,
  onOpen,
}) {
  const { ref, index, onScroll, goTo } = useSlides(photos.length);
  const many = photos.length > 1;

  const onKeyDown = (e) => {
    const step = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; // RTL: left is "next"
    if (!step || !many) return;
    e.preventDefault();
    goTo(index + step);
  };

  return (
    <div className="carousel" onDoubleClick={onDoubleTap}>
      <div
        className="carousel-track"
        ref={ref}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        role="group"
        aria-label="תמונות החוויה"
        // Photos that open are buttons, which already bring the focus here
        tabIndex={many && !onOpen ? 0 : undefined}
      >
        {photos.map((photo, i) => {
          const img = <img key={photo.id} src={photoUrl(photo)} alt="" loading="lazy" draggable="false" />;
          return onOpen ? (
            <button
              key={photo.id}
              type="button"
              className="carousel-open"
              onClick={() => onOpen(i)}
              aria-label={`הגדלת התמונה (${i + 1} מתוך ${photos.length})`}
            >
              {img}
            </button>
          ) : (
            img
          );
        })}
      </div>
      {many && (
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
