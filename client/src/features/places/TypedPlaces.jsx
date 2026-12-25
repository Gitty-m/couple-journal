import { Link } from 'react-router-dom';

/**
 * Places written in memories without a photo that has a location: they aren't on the globe, so they are listed here,
 * each one opening its memories.
 */
export default function TypedPlaces({ places, title = 'מקומות שכתבתם בחוויות' }) {
  return (
    <section className="typed-places">
      <h2 className="section-title">{title}</h2>
      <p className="muted">אין להם תמונה עם מיקום, ולכן הם לא על הגלובוס.</p>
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
