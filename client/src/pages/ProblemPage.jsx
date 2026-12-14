import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PlainPage from '../components/layout/PlainPage.jsx';
import ProblemForm from '../features/problems/ProblemForm.jsx';
import { problemDetails } from '../features/problems/problemDetails.js';

/** "דיווח על בעיה": to whoever runs the journal. It stands on its own, so it opens also when the rest doesn't. */
export default function ProblemPage() {
  const [params] = useSearchParams();
  const [details] = useState(() => problemDetails(params));
  const [sent, setSent] = useState(false);
  const received = useRef(null);

  // The button that was pressed is gone with the form: go on from the answer
  useEffect(() => {
    if (sent) received.current.focus();
  }, [sent]);

  return (
    <PlainPage title="דיווח על בעיה">
      {sent ? (
        <div className="card empty">
          <h2 ref={received} tabIndex={-1} className="empty-title">
            הדיווח התקבל
          </h2>
          <p>תודה. הוא מחכה למי שמנהל את היומן.</p>
          <Link to="/" className="btn small empty-cta">
            חזרה ליומן
          </Link>
        </div>
      ) : (
        <>
          <p className="muted">משהו לא עובד או לא ברור? מי שמנהל את היומן יקרא את זה.</p>
          <ProblemForm details={details} onSent={() => setSent(true)} />
        </>
      )}
    </PlainPage>
  );
}
