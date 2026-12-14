import { Link, useLocation } from 'react-router-dom';
import PlainPage from '../../components/layout/PlainPage.jsx';
import { DOCUMENTS, titleOf } from './documents.js';

/** One of the documents: that it's a draft, its content (`<section>`s), and the way to the other ones. */
export default function DocumentPage({ path, children }) {
  const { state } = useLocation();
  return (
    <PlainPage title={titleOf(path)}>
      <p className="document-draft">
        <b>טיוטה, 15 בדצמבר 2026.</b> כתוב כאן מה שהיומן עושה היום בפועל. עורך דין לא בדק את המסמך, ומה שמסומן ״להשלמה״
        עוד לא הוחלט.
      </p>
      <div className="document">{children}</div>
      <nav className="document-others" aria-label="מסמכים נוספים">
        {DOCUMENTS.filter(([address]) => address !== path).map(([address, title]) => (
          <Link key={address} to={address} state={state}>
            {title}
          </Link>
        ))}
      </nav>
    </PlainPage>
  );
}
