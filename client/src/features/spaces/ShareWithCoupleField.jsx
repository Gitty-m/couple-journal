import { useSpace } from '../../context/SpaceContext.jsx';

/**
 * "Also share in the couple journal" for a new item created in the personal journal.
 * Unchecked by default: nothing personal reaches the partner without the user approving it.
 * Shown only when paired and looking at the personal journal.
 */
export default function ShareWithCoupleField({ checked, onChange, suggest = false }) {
  const { isPrivate } = useSpace();
  if (!isPrivate) return null;

  return (
    <>
      <label className="check">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        💑 לשתף גם ביומן הזוגי
      </label>
      {suggest && !checked && <p className="muted hint">💡 תאריך ששייך לשניכם — כדאי לשתף</p>}
    </>
  );
}
