import { useId } from 'react';
import { createPortal } from 'react-dom';
import { useDialog } from '../../hooks/useDialog.js';

/**
 * A question before something happens. Asked through `useConfirm()` (context/ConfirmContext.jsx), never directly.
 * One button is the main one, and the focus starts there: the way back when it has a name of its own (`cancelLabel`),
 * and otherwise the action. A destructive action (`tone: 'danger'`) never starts with the focus.
 */
export default function ConfirmDialog({ title, body, confirmLabel, cancelLabel, tone, onAnswer }) {
  const id = useId();
  const ref = useDialog(() => onAnswer(false));
  const isDanger = tone === 'danger';
  const startsBack = isDanger || Boolean(cancelLabel);
  const actionClass = cancelLabel ? 'btn ghost' : 'btn';

  return createPortal(
    <dialog
      ref={ref}
      className="modal confirm"
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={body ? `${id}-body` : undefined}
    >
      <div className="modal-backdrop" onClick={() => onAnswer(false)} />
      <div className="modal-card">
        <h2 id={`${id}-title`}>{title}</h2>
        {body && (
          <div id={`${id}-body`} className="confirm-body">
            {body}
          </div>
        )}
        <div className="confirm-actions">
          <button
            type="button"
            className={isDanger ? 'btn danger' : actionClass}
            data-autofocus={startsBack ? undefined : ''}
            onClick={(e) => {
              // A deletion leaves in a few light pieces (features/motion/leave.js)
              if (isDanger) e.currentTarget.closest('dialog').dataset.leave = 'shatter';
              onAnswer(true);
            }}
          >
            {confirmLabel}
          </button>
          <button
            type="button"
            className={cancelLabel ? 'btn' : 'btn ghost'}
            data-autofocus={startsBack ? '' : undefined}
            onClick={() => onAnswer(false)}
          >
            {cancelLabel ?? 'ביטול'}
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
