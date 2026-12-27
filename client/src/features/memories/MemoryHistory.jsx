import { useState } from 'react';
import { memoriesApi } from '../../api/memories.api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import { formatDate, timeAgo } from '../../utils/dates.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

const PREVIEW = 160;
const preview = (text) => (text.length > PREVIEW ? `${text.slice(0, PREVIEW)}…` : text);
const whoChanged = (version) =>
  version.replacedByMe ? 'שינוי שלך' : `שינוי של ${version.replacedByName || 'בן/בת הזוג'}`;

/**
 * What a memory said before its edits in the last 30 days, to bring one back: an edit that erased words, a partner's
 * too, can be undone. Opens on request, since most memories are never edited.
 */
export default function MemoryHistory({ memory, onRestored }) {
  const [versions, setVersions] = useState(null);
  const confirm = useConfirm();
  const showToast = useToast();
  const load = useSubmit(async () => setVersions(await memoriesApi.versions(memory.spaceId, memory.id)));
  const restore = useSubmit(async (version) => {
    const ok = await confirm({
      title: 'להחזיר את הגרסה הזו?',
      body: 'מה שכתוב עכשיו לא יימחק: הוא יישמר כאן, ואפשר יהיה להחזיר גם אותו.',
      confirmLabel: 'להחזיר',
    });
    if (!ok) return;
    onRestored(await memoriesApi.restoreVersion(memory.spaceId, memory.id, version.id));
    setVersions(await memoriesApi.versions(memory.spaceId, memory.id));
    showToast('הגרסה הקודמת חזרה');
  });

  if (!versions)
    return (
      <div className="memory-history">
        <button type="button" className="link-btn" disabled={load.pending} onClick={() => load.run()}>
          שינויים קודמים
        </button>
        <ErrorMessage error={load.error} />
      </div>
    );

  return (
    <section className="memory-history" aria-label="שינויים קודמים">
      <h2 className="section-title">שינויים קודמים</h2>
      {versions.length === 0 ? (
        <p className="muted">אין שינויים ב־30 הימים האחרונים.</p>
      ) : (
        <ol className="list grouped">
          {versions.map((version) => (
            <li className="row history-row" key={version.id}>
              <div className="body">
                <span className="sub">
                  {whoChanged(version)} {timeAgo(version.replacedAt)}. לפני זה היה כתוב:
                </span>
                <span className="title">{version.title}</span>
                <span className="sub">
                  {formatDate(version.date)}
                  {version.place && ` · ${version.place}`}
                </span>
                {version.onlyMe && <span className="sub">מלפני השיתוף. רק אצלך זה מופיע.</span>}
                {version.text && <span className="history-text">{preview(version.text)}</span>}
              </div>
              <button
                type="button"
                className="btn small ghost"
                disabled={restore.pending}
                onClick={() => restore.run(version)}
              >
                להחזיר
              </button>
            </li>
          ))}
        </ol>
      )}
      <ErrorMessage error={restore.error} />
      <p className="muted small-note">גרסאות נשמרות 30 יום.</p>
    </section>
  );
}
