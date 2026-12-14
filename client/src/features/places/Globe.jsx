import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { photosApi } from '../../api/photos.api.js';
import Icon from '../../components/common/Icon.jsx';
import { createGlobe } from './globe.js';
import { MAX_ZOOM } from './globeCamera.js';

const ZOOM_STEP = 2.2;
/** From this width words stand beside the globe (see .journey-words), and it moves by this share to leave them room. */
const WORDS_BESIDE = { fromPx: 860, aside: 0.17 };

/**
 * The journey on the Earth: a pin for each place, and the trails between them drawn one after the other. It's turned by
 * dragging, and comes closer with two fingers or the buttons. The pins are a picture: the passport below says the same to
 * whoever can't see or press them. `ref` gets { flyTo(place), flyHop(index, ms), showAll() }; `onPick(place)` hears a
 * pressed pin, and `onTouch` a hand on the globe.
 */
export default function Globe({ journey, onPick, onTouch, ref }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const pins = useRef([]);
  const globe = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [isMissing, setMissing] = useState(false);

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      globe.current = createGlobe(canvas.current, { journey, pins: pins.current, still, onZoom: setZoom });
    } catch {
      setMissing(true); // No WebGL here: the passport has it all
      return undefined;
    }
    const observer = new ResizeObserver(() => {
      const { offsetWidth: width, offsetHeight: height } = box.current;
      globe.current.resize(width, height, width >= WORDS_BESIDE.fromPx ? WORDS_BESIDE.aside : 0);
    });
    observer.observe(box.current);
    return () => {
      observer.disconnect();
      globe.current.destroy();
      globe.current = null;
    };
  }, [journey]);

  useImperativeHandle(
    ref,
    () => ({
      flyTo: (place) => globe.current?.flyTo(place),
      flyHop: (index, ms) => globe.current?.flyHop(index, ms),
      showAll: () => globe.current?.showAll(),
    }),
    [],
  );

  const pick = (place, i) => {
    // A pin that stands for a few comes apart; one place opens.
    const isGroup = Number(pins.current[i].dataset.count || 1) > place.memories.length;
    globe.current.flyTo(place, isGroup ? Math.min(Math.max(zoom, 1) * 3.5, MAX_ZOOM) : undefined);
    if (!isGroup || zoom === MAX_ZOOM) onPick(place);
  };

  if (isMissing) {
    return <p className="globe globe-missing">הדפדפן הזה לא מצליח להציג את הגלובוס. כל המקומות נמצאים בדרכון.</p>;
  }
  return (
    <div ref={box} className={zoom > 1.05 ? 'globe close' : 'globe'} dir="ltr">
      <canvas
        ref={canvas}
        role="img"
        aria-label="גלובוס עם המקומות שביקרתם בהם והמסלולים ביניהם"
        onPointerDown={onTouch}
      />
      <div aria-hidden="true">
        {journey.places.map((place, i) => (
          <button
            key={place.id}
            ref={(node) => {
              if (node) pins.current[i] = node;
            }}
            type="button"
            tabIndex={-1}
            hidden
            className="globe-pin"
            title={place.name}
            onClick={() => pick(place, i)}
          >
            <img src={photosApi.fileUrl(place.memories[0].photos[0], 'thumb')} alt="" draggable={false} />
          </button>
        ))}
      </div>
      <div className="globe-tools">
        <button type="button" className="icon-btn" aria-label="התקרבות" onClick={() => globe.current.zoomBy(ZOOM_STEP)}>
          <Icon name="plus" size={18} />
        </button>
        <button type="button" className="icon-btn" aria-label="כל העולם" onClick={() => globe.current.showAll()}>
          <Icon name="globe" size={18} />
        </button>
      </div>
    </div>
  );
}
