import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { photosApi } from '../../api/photos.api.js';
import { formatDate } from '../../utils/dates.js';
import Globe from './Globe.jsx';
import { AROUND_THE_WORLD_KM, journeyOf } from './journey.js';
import PassportStamps from './PassportStamps.jsx';

const whole = (number) => Math.round(number).toLocaleString('he-IL');

/** How much of the way around the world: "4%", "פעם אחת", "2.5 פעמים". */
function aroundTheWorld(km) {
  const times = km / AROUND_THE_WORLD_KM;
  if (times < 1) return `${times < 0.01 ? '1' : whole(times * 100)}%`;
  return `${times.toLocaleString('he-IL', { maximumFractionDigits: 1 })}×`;
}

/** The globe, the couple's rank and distances, and a passport of their places; picking one shows its memories. */
export default function Journey({ memories }) {
  // A refresh that changed nothing here leaves the globe as it is, in the middle of its way too.
  const key = memories.map((m) => `${m.id}:${m.updatedAt}:${m.photos[0]?.id}`).join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const journey = useMemo(() => journeyOf(memories), [key]);
  const [pickedId, setPickedId] = useState(null);
  const globe = useRef(null);
  const stage = useRef(null);
  const picked = journey.places.find((place) => place.id === pickedId);

  const pick = (place) => setPickedId(place.id);
  const pickStamp = (place) => {
    pick(place);
    globe.current.flyTo(place);
    // On a phone the stamps are far below the globe, where the place and its memories show
    stage.current.scrollIntoView({ block: 'nearest' });
  };

  const numbers = [
    ['מקומות', whole(journey.places.length)],
    ['ק״מ ביחד', whole(journey.km)],
    ['מסביב לעולם', journey.km ? aroundTheWorld(journey.km) : '0%'],
  ];

  return (
    <div className="journey">
      <div ref={stage} className="journey-stage">
        <Globe ref={globe} journey={journey} onPick={pick} />
        {picked && (
          <section className="journey-picked" aria-label={`החוויות ב${picked.name}`}>
            {picked.memories.map((memory) => (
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
      <div className="journey-side">
        <p className="journey-rank">
          <span>הדרגה שלכם</span>
          <b className="grad-text">{journey.rank}</b>
        </p>
        <dl className="couple-numbers">
          {numbers.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd dir="ltr">{value}</dd>
            </div>
          ))}
        </dl>
        <h2 className="section-title">הדרכון</h2>
        <PassportStamps places={journey.places} picked={picked} onPick={pickStamp} />
      </div>
    </div>
  );
}
