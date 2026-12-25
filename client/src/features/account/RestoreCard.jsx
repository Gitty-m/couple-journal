import { useId, useState } from 'react';
import { usersApi } from '../../api/users.api.js';
import { useAppLayout } from '../../hooks/useAppLayout.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { countLabel } from '../../utils/text.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

/** What came back, in a sentence or two. */
function resultLines(result) {
  const brought = [
    result.memories && countLabel(result.memories, 'חוויה אחת', 'חוויות'),
    result.photos && countLabel(result.photos, 'תמונה אחת', 'תמונות'),
    result.events && countLabel(result.events, 'אירוע אחד', 'אירועים'),
    result.ideas && countLabel(result.ideas, 'רעיון אחד', 'רעיונות'),
  ].filter(Boolean);
  const lines = [brought.length ? `חזרו ליומן: ${brought.join(', ')}.` : 'לא היה מה להחזיר: הכל כבר ביומן.'];
  if (result.alreadyThere)
    lines.push(`${countLabel(result.alreadyThere, 'פריט אחד', 'פריטים')} כבר היו ביומן ונשארו כמו שהם.`);
  if (result.missingPhotos)
    lines.push(`${countLabel(result.missingPhotos, 'תמונה אחת', 'תמונות')} לא היו תקינות בעותק ולא הוחזרו.`);
  if (result.skipped) lines.push(`${countLabel(result.skipped, 'פריט אחד', 'פריטים')} בעותק לא היו תקינים ודולגו.`);
  if (result.noCouple) lines.push('החלק של היומן הזוגי מחכה: אפשר לשחזר אותו שוב אחרי שתתחברו ליומן זוגי.');
  if (result.full) lines.push('נגמר המקום לתמונות, אז השחזור נעצר באמצע. מה שחזר נשאר.');
  return lines;
}

/**
 * Restoring from a copy (the ZIP that ExportCard downloads): each journal in it comes back into the journal of the same
 * kind, as private memories written by me. What is already there stays, so trying twice changes nothing.
 */
export default function RestoreCard() {
  const inputId = useId();
  const { refreshData } = useAppLayout();
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const restore = useSubmit(async () => {
    setResult(await usersApi.restore(file));
    refreshData();
  });

  return (
    <section id="restore">
      <h2 className="section-title">שחזור מעותק</h2>
      <div className="card stack">
        <p className="muted">
          בוחרים את קובץ ה־ZIP של עותק שהורדתם, והחוויות, התמונות, האירועים והרעיונות שבו חוזרים ליומן. מה שכבר ביומן לא
          משתכפל, והחוויות חוזרות פרטיות.
        </p>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            setResult(null);
            restore.run();
          }}
        >
          <div className="field">
            <label htmlFor={inputId}>קובץ העותק</label>
            <input
              id={inputId}
              type="file"
              accept=".zip,application/zip"
              required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <ErrorMessage error={restore.error} />
          <button className="btn ghost" disabled={!file || restore.pending}>
            {restore.pending ? 'משחזר… עם הרבה תמונות זה לוקח כמה דקות' : 'שחזור מהעותק'}
          </button>
        </form>
        {result && (
          <div role="status" className="restore-result">
            {resultLines(result).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
