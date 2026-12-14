import { Link } from 'react-router-dom';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAppLayout } from '../../hooks/useAppLayout.js';
import Icon from '../../components/common/Icon.jsx';

/** On the home page of a journal with no memories yet, where they will be: how to begin. */
export default function FirstSteps() {
  const { coupleSpace, isPrivate } = useSpace();
  const { openDialog } = useAppLayout();
  return (
    <section className="card first-steps" aria-label="איך מתחילים">
      <h2>כאן יופיעו כל החוויות {isPrivate ? 'שלך' : 'שלכם'}</h2>
      <div className="first-steps-actions">
        <button type="button" className="btn" onClick={() => openDialog('memory')}>
          <Icon name="pencil" size={17} />
          לכתוב חוויה ראשונה
        </button>
        {!coupleSpace && (
          <Link to="/couple" className="btn ghost">
            <Icon name="mail" size={17} />
            להזמין בן או בת זוג
          </Link>
        )}
      </div>
      <p>
        כבר יש תמונות? <Link to="/memories/import">היומן יכול להיבנות מהן</Link>
      </p>
    </section>
  );
}
