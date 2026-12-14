import { useCallback, useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useDialog } from '../../hooks/useDialog.js';
import { CLEAN, DirtyContext } from '../../hooks/useDirtyGuard.js';
import Icon from './Icon.jsx';

const UNSAVED = {
  title: 'לצאת בלי לשמור?',
  body: 'השינויים שעשית לא יישמרו.',
  confirmLabel: 'לצאת בלי לשמור',
  cancelLabel: 'להמשיך לערוך',
  tone: 'danger',
};

/** A dialog with a title. Closing it asks first while a form inside has something unsaved (`useDirtyGuard`). */
export default function Modal({ title, onClose, children }) {
  const confirm = useConfirm();
  const titleId = useId();
  const heading = useRef(null);
  const form = useRef(CLEAN);
  const reportForm = useCallback((state) => {
    form.current = state;
  }, []);

  const close = async () => {
    if (form.current.dirty && !(await confirm(UNSAVED))) return;
    form.current.leave();
    onClose();
  };
  const ref = useDialog(close);

  // On the title and not on the first field, so phones don't open the keyboard. A new title is a new dialog in the
  // same place (what to add, and then its form).
  useLayoutEffect(() => heading.current.focus(), [title]);

  return createPortal(
    <dialog ref={ref} className="modal" aria-labelledby={titleId}>
      {/* An element and not ::backdrop: a click that started inside the card and ended out here doesn't count */}
      <div className="modal-backdrop" onClick={close} />
      <div className="modal-card">
        <button type="button" className="icon-btn modal-x" onClick={close} aria-label="סגירה">
          <Icon name="x" size={20} />
        </button>
        <h2 ref={heading} id={titleId} tabIndex={-1}>
          {title}
        </h2>
        <DirtyContext.Provider value={reportForm}>{children}</DirtyContext.Provider>
      </div>
    </dialog>,
    document.body,
  );
}
