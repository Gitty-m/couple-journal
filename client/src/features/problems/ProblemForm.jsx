import { useState } from 'react';
import { problemsApi } from '../../api/problems.api.js';
import { useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import FormField from '../../components/common/FormField.jsx';

const MAX_TEXT = 1000;

/** What happened, in the user's words, and exactly what goes with it. `details`: see problemDetails. */
export default function ProblemForm({ details, onSent }) {
  const [text, setText] = useState('');
  const [left, setLeft] = useState(() => new Set());
  useDirtyGuard(text.trim() !== '');

  const toggle = (key) =>
    setLeft((keys) => {
      const next = new Set(keys);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const send = useSubmit(async () => {
    const sent = details.filter(([key]) => !left.has(key)).map(([key, , value]) => [key, value]);
    await problemsApi.send(text, Object.fromEntries(sent));
    onSent();
  });

  return (
    <form
      className="card form"
      onSubmit={(e) => {
        e.preventDefault();
        send.run();
      }}
    >
      <FormField
        label="מה קרה?"
        as="textarea"
        rows={5}
        required
        maxLength={MAX_TEXT}
        placeholder="מה ניסית לעשות, ומה קרה במקום"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <fieldset className="problem-details">
        <legend>מה יצורף לדיווח</legend>
        {details.map(([key, label, value]) => (
          <label key={key} className="check">
            <input type="checkbox" checked={!left.has(key)} onChange={() => toggle(key)} />
            <span>
              {label}: <bdi>{value}</bdi>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="hint muted">
        שום דבר מהיומן לא מצורף, גם לא תמונות או צילום מסך. השם שלך לא נשלח: אם חשוב לך לקבל תשובה, אפשר לכתוב למעלה איך
        לחזור אליך.
      </p>
      <ErrorMessage error={send.error} />
      <button className="btn block" disabled={send.pending || !text.trim()}>
        {send.pending ? 'שולחים...' : 'שליחה'}
      </button>
    </form>
  );
}
