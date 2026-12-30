import { useEffect, useRef, useState } from 'react';
import { questionsApi } from '../../api/questions.api.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAppLayout } from '../../hooks/useAppLayout.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import Settling from '../home/Settling.jsx';
import { useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useKept } from '../../hooks/useKept.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { formatDate } from '../../utils/dates.js';
import { ownStore } from '../../utils/ownStore.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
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
            waiting="אין תשובה מהיום הזה. התשובה שלך מוצגת רק לך."
          />
        </li>
      ))}
    </ol>
  );
}

/** Writing today's answer, or changing it, in the tab it opened from. What was written is kept on this device until it's
 * sent (useKept). It opens with the cursor at the end, ready to type. */
function AnswerForm({ spaceId, today, onSaved, onClose }) {
  const kept = useKept(`question:${spaceId}:${today.day}`, today.mine ?? '');
  useDirtyGuard(kept.changed);
  const field = useRef(null);
  useEffect(() => {
    const text = field.current;
    text.focus({ preventScroll: true });
    text.setSelectionRange(text.value.length, text.value.length);
  }, []);
  const save = useSubmit(async (event) => {
    event.preventDefault();
    const answered = await questionsApi.answer(spaceId, kept.value);
    kept.forget();
    onSaved(answered);
  });
  const close = () => {
    kept.forget();
    onClose();
  };
  return (
    <form onSubmit={save.run} className="answer-tab open" id={`answer-${spaceId}`}>
      <label htmlFor={`answer-field-${spaceId}`} className="answer-who">
        התשובה שלך
      </label>
      <textarea
        ref={field}
        id={`answer-field-${spaceId}`}
        rows={3}
        maxLength={MAX}
        required
        placeholder="מה עולה לך?"
        value={kept.value}
        onChange={(e) => kept.set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !kept.changed) {
            e.stopPropagation();
            close();
          }
        }}
      />
      <ErrorMessage error={save.error} />
      <div className="question-actions">
        <button type="button" className="btn small ghost" onClick={close}>
          ביטול
        </button>
        <button type="submit" className="btn small" disabled={save.pending || !kept.value.trim()}>
          {today.mine ? 'שמירה' : 'שליחה'}
        </button>
      </div>
    </form>
  );
}

/** Whether something was written for today's answer and not sent yet: the tab then opens with it. */
function hasDraft(userId, spaceId, day) {
  const kept = userId && ownStore.read(userId, `kept:question:${spaceId}:${day}`);
  return Boolean(kept?.value);
}

/**
 * On the couple journal's home: one question a day for both. Each sees the other's answer only after answering too,
 * so neither answer leans on the other. Nothing in a personal journal or before the partner joined.
 */
export default function QuestionOfTheDay() {
  const { currentSpace, isPrivate } = useSpace();
  const { user } = useAuth();
  const { dataVersion } = useAppLayout();
  const loaded = useAsyncData(
    () => (isPrivate ? Promise.resolve(null) : questionsApi.today(currentSpace.id).catch(() => null)),
    [currentSpace.id, isPrivate],
    { version: dataVersion },
  );
  const [writing, setWriting] = useState(null);
  const [showEarlier, setShowEarlier] = useState(false);
  const opener = useRef(null);
  const today = loaded.data;
  if (!today) return <Settling of={loaded} />;
  const partnerName = today.partnerName || 'בן/בת הזוג';
  const open = writing ?? (!today.mine && hasDraft(user?.id, currentSpace.id, today.day));
  let hint = `התשובה של ${partnerName} תיפתח כששניכם עונים.`;
  if (today.partnerAnswered && !today.mine) hint = `התשובה של ${partnerName} כבר כאן, ותיפתח אחרי התשובה שלך.`;
  const closeWriting = () => {
    setWriting(false);
    requestAnimationFrame(() => opener.current?.focus());
  };

  return (
    <section className="card question-today" aria-labelledby="question-today-title">
      <div className="question-head">
        <h2 id="question-today-title">
          <Icon name="message" size={16} />
          שאלת היום
        </h2>
        <button type="button" className="link-btn" onClick={() => setShowEarlier((shown) => !shown)}>
          {showEarlier ? 'סגירה' : 'ימים קודמים'}
        </button>
      </div>
      <p className="question-text">{today.question}</p>
      <div className="question-tabs">
        {open ? (
          <AnswerForm
            key={`${currentSpace.id}/${today.day}`}
            spaceId={currentSpace.id}
            today={today}
            onSaved={(answered) => {
              loaded.setData(() => answered);
              closeWriting();
            }}
            onClose={closeWriting}
          />
        ) : (
          <button
            ref={opener}
            type="button"
            className={today.mine ? 'answer-tab mine' : 'answer-tab mine empty'}
            aria-expanded="false"
            aria-controls={`answer-${currentSpace.id}`}
            onClick={() => setWriting(true)}
          >
            <span className="answer-who">התשובה שלך</span>
            <span className="answer-text">{today.mine || 'לכתוב את התשובה שלי'}</span>
            <span className="answer-cue" aria-hidden="true">
              <Icon name="pencil" size={15} />
            </span>
            <span className="sr-only">{today.mine ? ', לשינוי' : ''}</span>
          </button>
        )}
        <div className={today.partner ? 'answer-tab partner' : 'answer-tab partner locked'}>
          <span className="answer-who">{partnerName}</span>
          {today.partner ? (
            <span className="answer-text">{today.partner}</span>
          ) : (
            <span className="answer-text muted">
              <Icon name="lock" size={14} />
              {today.mine ? 'עוד אין תשובה. שלך נשמרת כאן, ומחר ב״ימים קודמים״.' : hint}
            </span>
          )}
        </div>
      </div>
      {showEarlier && <EarlierDays spaceId={currentSpace.id} partnerName={partnerName} />}
    </section>
  );
}
