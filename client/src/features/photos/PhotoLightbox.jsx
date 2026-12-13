import { useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../../components/common/Icon.jsx';
import { useModalLayer } from '../../components/common/Modal.jsx';
import SlideArrows from '../../components/common/SlideArrows.jsx';
import { useSlides } from '../../hooks/useSlides.js';

/**
 * Photos shown large over everything, one at a time: swipe, or use the arrows or arrow keys (RTL: left is "next").
 * Escape, ✕ or a tap beside the photo closes it. photos: [{ id, src, preview, width, height }], where `preview` is a
 * small version that's already loaded, shown until `src` arrives (the size keeps its place meanwhile).
 */
export default function PhotoLightbox({ photos, start = 0, caption, onClose }) {
  const { ref, index, onScroll, goTo } = useSlides(photos.length, start);
  useModalLayer(onClose);

  // Opens on the photo that was tapped. Once: later the user is the one who moves.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => goTo(start, 'auto'), []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') goTo(index + 1);
      else if (e.key === 'ArrowRight') goTo(index - 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  return createPortal(
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={caption || 'תמונות'}>
      <div className="lightbox-track" ref={ref} onScroll={onScroll}>
        {photos.map((photo) => {
          const ratio = photo.width && photo.height ? photo.width / photo.height : null;
          return (
            <div key={photo.id} className="lightbox-slide" onClick={(e) => e.target === e.currentTarget && onClose()}>
              <img
                src={photo.src}
                alt=""
                draggable="false"
                className={ratio ? 'sized' : undefined}
                style={{ backgroundImage: `url("${photo.preview}")`, ...(ratio && { '--ratio': ratio }) }}
              />
            </div>
          );
        })}
      </div>
      <div className="lightbox-bar">
        {photos.length > 1 && (
          <span className="lightbox-count">
            {index + 1}/{photos.length}
          </span>
        )}
        <span className="lightbox-caption">{caption}</span>
        <button type="button" className="lightbox-close" onClick={onClose} aria-label="סגירה">
          <Icon name="x" size={20} />
        </button>
      </div>
      {photos.length > 1 && <SlideArrows index={index} count={photos.length} goTo={goTo} />}
    </div>,
    document.body,
  );
}
