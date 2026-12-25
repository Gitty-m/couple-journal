import { useState } from 'react';
import { questionsApi } from '../../api/questions.api.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAppLayout } from '../../hooks/useAppLayout.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useKept } from '../../hooks/useKept.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { formatDate } from '../../utils/dates.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import FormField from '../../components/common/FormField.jsx';
import Icon from '../../components/common/Icon.jsx';

const MAX = 1000;

function Answers({ mine, partner, partnerName, waiting }) {
  return (
    <dl className="question-answers">
      <div>
        <dt>התשובה שלך</dt>
        <dd>{mine}</dd>
      </div>
      <div>
        <dt>{partnerName}</dt>
        <dd>{partner ?? <span className="muted">{waiting}</span>}</dd>
      </div>
    </dl>
  );
}

function EarlierDays({ spaceId, partnerName }) {
  const days = useAsyncData(() => questionsApi.history(spaceId), [spaceId]);
  if (days.loading) return <p className="muted">טוען…</p>;
  if (days.error) return <ErrorMessage error={days.error} />;
  if (!days.data.length) return <p className="muted">עוד אין ימים קודמים שענית בהם.</p>;
  return (
    <ol className="question-history">
      {days.data.map((day) => (
        <li key={day.day}>
          <p className="question-history-q">
            <b>{day.question}</b> <span className="muted">· {formatDate(day.day)}</span>
          </p>
          <Answers
            mine={day.mine}
            partner={day.partner}
            partnerName={partnerName}
            waiting="לא ענה/תה ביום הזה. רק את/ה רואה את התשובה שלך."
          />
        </li>
      ))}
    </ol>
  );
}

/** Writing today's answer, or changing it. What was written is kept on this device until it's sent (useKept). */
function AnswerForm({ spaceId, today, hint, onSaved, onCancel }) {
  const kept = useKept(`question:${spaceId}:${today.day}`, today.mine ?? '');
  useDirtyGuard(kept.changed);
  const save = useSubmit(async (event) => {
    event.preventDefault();
    const answered = await questionsApi.answer(spaceId, kept.value);
    kept.forget();
    onSaved(answered);
  });
  return (
    <form onSubmit={save.run} className="question-form">
      <FormField
        label="התשובה שלך"
        as="textarea"
        rows={3}
        maxLength={MAX}
        required
        value={kept.value}
        onChange={(e) => kept.set(e.target.value)}
      />
      <p className="muted">{hint}</p>
      <ErrorMessage error={save.error} />
      <div className="question-actions">
        {onCancel && (
          <button
            type="button"
            className="btn small ghost"
            onClick={() => {
              kept.forget();
              onCancel();
            }}
          >
            ביטול
          </button>
        )}
        <button type="submit" className="btn small" disabled={save.pending || !kept.value.trim()}>
          {onCancel ? 'שמירה' : 'שליחה'}
        </button>
      </div>
    </form>
  );
}

/**
 * On the couple journal's home: one question a day for both. Each sees the other's answer only after answering too,
 * so neither answer leans on the other. Nothing in a personal journal or before the partner joined.
 */
export default function QuestionOfTheDay() {
  const { currentSpace, isPrivate } = useSpace();
  const { dataVersion } = useAppLayout();
  const loaded = useAsyncData(
    () => (isPrivate ? Promise.resolve(null) : questionsApi.today(currentSpace.id).catch(() => null)),
    [currentSpace.id, isPrivate],
    { version: dataVersion },
  );
  const [editing, setEditing] = useState(false);
  const [showEarlier, setShowEarlier] = useState(false);
  const today = loaded.data;
  if (!today) return null;
  const partnerName = today.partnerName || 'בן/בת הזוג';
  const writing = !today.mine || editing;
  let hint = `התשובה של ${partnerName} תיפתח כששניכם עונים.`;
  if (today.partnerAnswered && !today.mine) hint = `${partnerName} כבר ענה/תה. התשובה נפתחת כשגם את/ה עונה.`;

  return (
    <section className="card question-today" aria-labelledby="question-today-title">
      <div className="question-head">
        <h2 id="question-today-title">
          <Icon name="message" size={18} />
          שאלת היום
        </h2>
        <button type="button" className="btn small ghost" onClick={() => setShowEarlier((open) => !open)}>
          {showEarlier ? 'סגירה' : 'ימים קודמים'}
        </button>
      </div>
      <p className="question-text">{today.question}</p>
      {writing ? (
        <AnswerForm
          key={`${currentSpace.id}/${today.day}`}
          spaceId={currentSpace.id}
          today={today}
          hint={hint}
          onSaved={(answered) => {
            loaded.setData(() => answered);
            setEditing(false);
          }}
          onCancel={editing ? () => setEditing(false) : undefined}
        />
      ) : (
        <>
          <Answers
            mine={today.mine}
            partner={today.partner}
            partnerName={partnerName}
            waiting="עוד לא ענה/תה. התשובה שלך נשמרת כאן, ומחר ב״ימים קודמים״."
          />
          <button type="button" className="btn small ghost" onClick={() => setEditing(true)}>
            <Icon name="pencil" size={15} />
            עריכת התשובה שלי
          </button>
        </>
      )}
      {showEarlier && <EarlierDays spaceId={currentSpace.id} partnerName={partnerName} />}
    </section>
  );
}
