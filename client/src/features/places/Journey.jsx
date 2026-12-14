import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { photosApi } from '../../api/photos.api.js';
import Icon from '../../components/common/Icon.jsx';
import { formatDate } from '../../utils/dates.js';
import Globe from './Globe.jsx';
import { AROUND_THE_WORLD_KM, journeyOf } from './journey.js';
import PassportStamps from './PassportStamps.jsx';
import { useTour } from './useTour.js';

const whole = (number) => Math.round(number).toLocaleString('he-IL');

/** How much of the way around the world: "4%", "פעם אחת", "2.5 פעמים". */
function aroundTheWorld(km) {
  const times = km / AROUND_THE_WORLD_KM;
  if (times < 1) return `${times < 0.01 ? '1' : whole(times * 100)}%`;
  return `${times.toLocaleString('he-IL', { maximumFractionDigits: 1 })}×`;
}

/** The rank the couple earned, and how far they went. */
function JourneyWords({ journey, children }) {
  const numbers = [
    ['מקומות', whole(journey.places.length)],
    ['ק״מ ביחד', whole(journey.km)],
    ['מסביב לעולם', journey.km ? aroundTheWorld(journey.km) : '0%'],
  ];
  return (
    <div className="journey-words">
      <p className="journey-rank">
        <span>הדרגה שלכם</span>
        <b>{journey.rank}</b>
      </p>
      <dl className="journey-numbers">
        {numbers.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd dir="ltr">{value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  );
}

/** The globe with the couple's rank and distances, and a passport of their places; picking one shows its memories. */
export default function Journey({ memories }) {
  // A refresh that changed nothing here leaves the globe as it is, in the middle of its way too.
  const key = memories.map((m) => `${m.id}:${m.updatedAt}:${m.photos[0]?.id}`).join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const journey = useMemo(() => journeyOf(memories), [key]);
  const [pickedId, setPickedId] = useState(null);
  const globe = useRef(null);
  const view = useRef(null);
  const tour = useTour(globe, journey.hops);
  const isTouring = tour.index !== null;
  const picked = !isTouring && journey.places.find((place) => place.id === pickedId);
  const shown = isTouring ? [journey.hops[tour.index].to.memory] : picked?.memories;

  const stopTour = () => {
    tour.stop();
    globe.current.showAll();
  };
  const pick = (place) => {
    tour.stop();
    setPickedId(place.id);
  };
  const pickStamp = (place) => {
    pick(place);
    globe.current.flyTo(place);
    // The stamps are below the globe, where the place and its memories show
    view.current.scrollIntoView({ block: 'nearest' });
  };

  return (
    <div className="journey">
      <div className="journey-scene">
        <div ref={view} className="journey-view">
          <Globe ref={globe} journey={journey} onPick={pick} onTouch={tour.stop} />
          {shown && (
            <section
              className="journey-picked"
              aria-label={isTouring ? 'עכשיו במסע' : `החוויות ב${picked.name}`}
              aria-live={isTouring ? 'polite' : undefined}
            >
              {shown.map((memory) => (
                <Link key={memory.id} to={`/memories/${memory.id}`} className="row">
                  <img className="today-strip-picture" src={photosApi.fileUrl(memory.photos[0], 'thumb')} alt="" />
                  <span className="body">
                    <span className="title">{memory.title}</span>
                    <span className="sub">{formatDate(memory.date)}</span>
                  </span>
                </Link>
              ))}
            </section>
          )}
        </div>
        <JourneyWords journey={journey}>
          {journey.hops.length > 0 && (
            <button type="button" className="btn journey-play" onClick={isTouring ? stopTour : tour.start}>
              <Icon name={isTouring ? 'pause' : 'play'} size={17} filled />
              {isTouring ? 'עצירה' : 'לצאת למסע'}
            </button>
          )}
        </JourneyWords>
      </div>
      <h2 className="section-title">הדרכון</h2>
      <PassportStamps places={journey.places} picked={picked} onPick={pickStamp} />
    </div>
  );
}
