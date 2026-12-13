import { createContext, useCallback, useContext, useState } from 'react';
import { flushSync } from 'react-dom';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [question, setQuestion] = useState(null);

  const confirm = useCallback(
    (details) => new Promise((resolve) => setQuestion({ key: Date.now(), details, resolve })),
    [],
  );

  const answer = (yes) => {
    // The question is gone before anything acts on the answer, so the focus goes back one dialog at a time.
    flushSync(() => setQuestion(null));
    question.resolve(yes);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {question && <ConfirmDialog key={question.key} {...question.details} onAnswer={answer} />}
    </ConfirmContext.Provider>
  );
}

/**
 * `confirm({ title, body, confirmLabel, cancelLabel, tone })` asks in a dialog and gives a promise of true or false.
 * `tone: 'danger'` is for what can't be undone. A `cancelLabel` (instead of "ביטול") makes the way back the main button.
 */
export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return ctx;
}
