import { formatDate } from '../../utils/dates.js';
import { countLabel } from '../../utils/text.js';

const INKS = ['rose', 'violet', 'mint', 'amber', 'sky'];

/** The places as stamps in a passport, the most visited first. `picked`: the one whose memories show. */
export default function PassportStamps({ places, picked, onPick }) {
  return (
    <ul className="stamps">
      {places.map((place, i) => (
        <li key={place.id}>
          <button
            type="button"
            className={`stamp ink-${INKS[i % INKS.length]}${picked?.id === place.id ? ' on' : ''}`}
            aria-pressed={picked?.id === place.id}
            onClick={() => onPick(place)}
          >
            <b>{place.name}</b>
            <span>{countLabel(place.memories.length, 'ביקור אחד', 'ביקורים')}</span>
            <small>{formatDate(place.since, { month: 'short', year: 'numeric' })}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}
