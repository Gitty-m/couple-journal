import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { photosApi } from '../../api/photos.api.js';
import Icon from '../../components/common/Icon.jsx';
import { createGlobe } from './globe.js';
import { MAX_ZOOM } from './globeCamera.js';

const ZOOM_STEP = 2.2;

/**
 * The journey on a globe: a pin for each place, and the trails between them drawn one after the other. It's turned by
 * dragging, and comes closer with the buttons. The pins are a picture: the list of places beside the globe says the
 * same to whoever can't see or press them. `ref` gets { flyTo(place) }; `onPick(place)` hears a pressed pin.
 */
export default function Globe({ journey, onPick, ref }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const pins = useRef([]);
  const globe = useRef(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    globe.current = createGlobe(canvas.current, { journey, pins: pins.current, still, onZoom: setZoom });
    const observer = new ResizeObserver(() => globe.current.resize(box.current.offsetWidth, box.current.offsetHeight));
    observer.observe(box.current);
    return () => {
      observer.disconnect();
      globe.current.destroy();
    };
  }, [journey]);

  useImperativeHandle(ref, () => ({ flyTo: (place) => globe.current.flyTo(place) }), []);

  const pick = (place, i) => {
    // A pin that stands for a few comes apart; one place opens.
    const isGroup = Number(pins.current[i].dataset.count || 1) > place.memories.length;
    globe.current.flyTo(place, isGroup ? Math.min(zoom * 3, MAX_ZOOM) : undefined);
    if (!isGroup || zoom === MAX_ZOOM) onPick(place);
  };

  return (
    <div ref={box} className={zoom > 1.05 ? 'globe close' : 'globe'} dir="ltr">
      <canvas ref={canvas} role="img" aria-label="גלובוס עם המקומות שביקרתם בהם והמסלולים ביניהם" />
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
