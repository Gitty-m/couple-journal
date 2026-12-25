import { useId, useState } from 'react';
import { usersApi } from '../../api/users.api.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAppLayout } from '../../hooks/useAppLayout.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { countLabel } from '../../utils/text.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

/** What came back, in a sentence or two. */
function resultLines(result) {
  const brought = [
    result.memories && countLabel(result.memories, 'חוויה אחת', 'חוויות'),
    result.photos && countLabel(result.photos, 'תמונה אחת', 'תמונות'),
    result.media && countLabel(result.media, 'הקלטה או סרטון אחד', 'הקלטות וסרטונים'),
    result.events && countLabel(result.events, 'אירוע אחד', 'אירועים'),
    result.ideas && countLabel(result.ideas, 'רעיון אחד', 'רעיונות'),
  ].filter(Boolean);
  const lines = [];
  if (brought.length) lines.push(`חזרו ליומן: ${brought.join(', ')}.`);
  else if (!result.waiting.length) lines.push('לא היה מה להחזיר: הכול כבר ביומן.');
  if (result.alreadyThere)
    lines.push(`${countLabel(result.alreadyThere, 'פריט אחד', 'פריטים')} כבר היו ביומן ונשארו כמו שהם.`);
  if (result.missingPhotos)
    lines.push(`${countLabel(result.missingPhotos, 'תמונה אחת', 'תמונות')} לא היו תקינות בעותק ולא הוחזרו.`);
  if (result.missingMedia)
    lines.push(
      `${countLabel(result.missingMedia, 'הקלטה או סרטון אחד', 'הקלטות וסרטונים')} לא היו תקינים בעותק ולא הוחזרו.`,
    );
  if (result.skipped) lines.push(`${countLabel(result.skipped, 'פריט אחד', 'פריטים')} בעותק לא היו תקינים ודולגו.`);
  if (result.full) lines.push('נגמר המקום לתמונות, אז השחזור נעצר באמצע. מה שחזר נשאר.');
  return lines;
}

/** The shared journal in the copy isn't the one of now (or there is none): only the one restoring says where it goes. */
function WaitingJournal({ waiting, partner, hasCouple, pending, onChoose }) {
  const names = [...new Set(waiting.flatMap(({ members }) => members))].join(' ו');
  const memories = waiting.reduce((sum, journal) => sum + journal.memories, 0);
  return (
    <div className="stack" role="group" aria-label="היומן המשותף שבעותק">
      <p>
        בעותק יש גם יומן משותף{names && ` (${names})`}, עם {countLabel(memories, 'חוויה אחת', 'חוויות')}.{' '}
        {hasCouple
          ? 'לא נראה שזה היומן המשותף של עכשיו, ולכן הוא עוד לא חזר.'
          : 'אין לך עכשיו יומן משותף, ולכן הוא עוד לא חזר.'}{' '}
        לאן להחזיר אותו?
      </p>
      <button type="button" className="btn" disabled={pending} onClick={() => onChoose('personal')}>
        ליומן האישי שלי, רק אני אראה
      </button>
      {hasCouple && (
        <button type="button" className="btn ghost" disabled={pending} onClick={() => onChoose('couple')}>
          ליומן המשותף עם {partner?.name || 'בן/בת הזוג'}
        </button>
      )}
    </div>
  );
}

/**
 * Restoring from a copy (the ZIP that ExportCard downloads): each journal in it comes back into the journal of the same
 * kind, as private memories written by me. What is already there stays, so trying twice changes nothing.
 */
export default function RestoreCard() {
  const inputId = useId();
  const { refreshData } = useAppLayout();
  const { coupleSpace, partner, reloadSpaces } = useSpace();
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const restore = useSubmit(async (coupleInto) => {
    setResult(await usersApi.restore(file, coupleInto));
    reloadSpaces();
    refreshData();
  });

  return (
    <section id="restore">
      <h2 className="section-title">שחזור מעותק</h2>
      <div className="card stack">
        <p className="muted">
          בוחרים את קובץ ה־ZIP של עותק שהורדתם, והחוויות, התמונות, האירועים והרעיונות שבו חוזרים ליומן. מה שכבר ביומן לא
          משתכפל, והחוויות חוזרות פרטיות. תגובות ותשובות לשאלת היום לא חוזרות. את התשובות אפשר לקרוא בקובץ index.html
          שבתוך העותק.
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
        {result?.waiting.length > 0 && (
          <WaitingJournal
            waiting={result.waiting}
            partner={partner}
            hasCouple={Boolean(coupleSpace)}
            pending={restore.pending}
            onChoose={(where) => restore.run(where)}
          />
        )}
      </div>
    </section>
  );
}
