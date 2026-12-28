import { Link } from 'react-router-dom';

const NOT_ON_GLOBE = 'אין להם תמונה עם מיקום, ולכן הם לא על הגלובוס.';

/**
 * Places written in memories without a photo that has a location: they aren't on the globe, so they are listed here,
 * each one opening its memories. When the globe itself can't be loaded (no connection), all the places are, with a `note`.
 */
export default function TypedPlaces({ places, title = 'מקומות שכתבתם בחוויות', note = NOT_ON_GLOBE }) {
  if (places.length === 0) return null;
  return (
    <section className="typed-places">
      <h2 className="section-title">{title}</h2>
      <p className="muted">{note}</p>
      <ul className="tag-list">
        {places.map((place) => (
          <li key={place}>
            <Link className="tag-chip" to={`/memories?place=${encodeURIComponent(place)}`}>
              {place}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
