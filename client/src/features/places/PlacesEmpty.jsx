import { Link } from 'react-router-dom';
import TypedPlaces from './TypedPlaces.jsx';

const GHOSTS = ['המקום הראשון', 'הטיול הבא', 'ועוד אחד'];

/**
 * Before any photo with a place: the passport that will fill up, drawn empty. A globe in lines with the path still to
 * come, the stamps that will be there, and the way to start. Places already written in memories (`typed`) are listed
 * under it, so the page never says there are none.
 */
export default function PlacesEmpty({ typed = [] }) {
  return (
    <>
      <section className="card places-empty">
        <svg className="places-empty-globe" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="84" className="pe-sphere" />
          <ellipse cx="100" cy="100" rx="40" ry="84" className="pe-line" />
          <ellipse cx="100" cy="100" rx="70" ry="84" className="pe-line" />
          <line x1="100" y1="16" x2="100" y2="184" className="pe-line" />
          <ellipse cx="100" cy="100" rx="84" ry="30" className="pe-line" />
          <line x1="16" y1="100" x2="184" y2="100" className="pe-line" />
          <path d="M58 128 C 78 70, 128 60, 146 84" className="pe-path" />
          <circle cx="58" cy="128" r="6" className="pe-pin" />
          <path d="M146 70 c-7 0-12 5-12 11 0 9 12 19 12 19 s12-10 12-19 c0-6-5-11-12-11z" className="pe-pin" />
          <circle cx="146" cy="81" r="4" className="pe-pin-hole" />
        </svg>
        <div className="places-empty-text">
          <h2>{typed.length ? 'הגלובוס מחכה לתמונה הראשונה עם מיקום' : 'הדרכון שלכם מחכה לחותמת הראשונה'}</h2>
          <p className="muted">
            {typed.length ? '' : 'הדרכון עוד ריק. '}
            תמונות שצולמו עם מיקום יסמנו כאן כל מקום שהייתם בו, על הגלובוס ובחותמות.
          </p>
          <Link to="/memories/import" className="btn empty-cta">
            ייבוא תמונות
          </Link>
          <ul className="places-empty-stamps" aria-hidden="true">
            {GHOSTS.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      </section>
      {typed.length > 0 && <TypedPlaces places={typed} />}
    </>
  );
}
