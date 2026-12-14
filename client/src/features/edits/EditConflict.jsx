import { useEffect, useRef } from 'react';

/**
 * Over "שמירה", when the item was changed in the journal since its form was opened: nothing was saved yet, and what the
 * form holds now is what will be. `edit` comes from useConcurrentEdit.
 */
export default function EditConflict({ edit }) {
  const { conflict, takeTheirs } = edit;
  const box = useRef(null);
  const current = conflict?.current;
  useEffect(() => {
    if (current) box.current.focus();
  }, [current]);

  if (!conflict) return null;
  const { taken, clashing, theirs } = conflict;
  return (
    <section className="edit-conflict" ref={box} tabIndex={-1} role="alert">
      <p>
        <b>בינתיים מישהו שינה את זה ביומן.</b> מה שכתוב כאן עוד לא נשמר.
      </p>
      {taken.length > 0 && <p>עודכן גם בטופס: {taken.join(', ')}.</p>}
      {clashing.length > 0 && (
        <>
          <p>מה ששיניתם שניכם נשאר כמו שכתוב בטופס. זה מה שכתוב ביומן:</p>
          <dl>
            {clashing.map((field) => (
              <div key={field.label}>
                <dt>{field.label}</dt>
                <dd>{field.show(theirs) || 'ריק'}</dd>
                <button type="button" className="btn ghost small" onClick={() => takeTheirs(field)}>
                  להשתמש בזה <span className="sr-only">{field.label}</span>
                </button>
              </div>
            ))}
          </dl>
        </>
      )}
      <p>אפשר לעבור על הטופס, ואז לשמור שוב.</p>
    </section>
  );
}
