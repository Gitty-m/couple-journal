import { useState } from 'react';
import { usersApi } from '../../api/users.api.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { countLabel } from '../../utils/text.js';
import LoadStatus from '../../components/common/LoadStatus.jsx';
import Icon from '../../components/common/Icon.jsx';

/** After pressing, so a second press doesn't ask for a second copy while the browser is still starting the first. */
const STARTING_MS = 8000;

const sizeLabel = (bytes) => {
  const mb = bytes / 1024 / 1024;
  if (mb < 1) return 'פחות מ־1MB';
  return mb < 1000 ? `בערך ${Math.round(mb)}MB` : `בערך ${(mb / 1024).toFixed(1)}GB`;
};

/** A copy of everything in the journals, to keep: one ZIP, which the browser downloads by itself. */
export default function ExportCard() {
  const { coupleSpace } = useSpace();
  const loaded = useAsyncData(() => usersApi.exportSummary());
  const [starting, setStarting] = useState(false);
  const summary = loaded.data;

  const start = (e) => {
    if (starting) {
      e.preventDefault();
      return;
    }
    setStarting(true);
    setTimeout(() => setStarting(false), STARTING_MS);
  };

  return (
    <section id="export">
      <h2 className="section-title">עותק לשמירה</h2>
      <div className="card stack">
        <p className="muted">
          כל החוויות, התמונות, האירועים והרעיונות{' '}
          {coupleSpace ? 'שביומן האישי שלך וביומן הזוגי' : 'שביומן שלך, וגם ביומן הזוגי אם נותק ב־30 הימים האחרונים'},
          בקובץ ZIP אחד. יש בו דף שאפשר לקרוא בכל מכשיר, גם בלי אינטרנט.
        </p>
        <LoadStatus of={loaded} title="לא הצלחנו לבדוק מה יש ביומן" shape={null} compact />
        {/* A line from the start: what is below doesn't move away from under a finger once it's known */}
        {loaded.loading && !summary && <p className="muted">בודקים כמה יש ביומן...</p>}
        {summary && (
          <p className="muted">
            {countLabel(summary.memories, 'חוויה אחת', 'חוויות')}, {countLabel(summary.photos, 'תמונה אחת', 'תמונות')},{' '}
            {summary.media > 0 && `${countLabel(summary.media, 'הקלטה או סרטון אחד', 'הקלטות וסרטונים')}, `}
            {sizeLabel(summary.bytes)}.
          </p>
        )}
        <a href={usersApi.exportUrl} download className="btn ghost" aria-disabled={starting} onClick={start}>
          <Icon name="download" size={17} />
          {starting ? 'ההורדה מתחילה...' : 'הורדת עותק'}
        </a>
        <p className="muted hint">הקובץ לא מוצפן: מי שיחזיק בו יוכל לקרוא הכול. כדאי לשמור אותו במקום פרטי.</p>
      </div>
    </section>
  );
}
