import { useId } from 'react';
import { createPortal } from 'react-dom';
import { useDialog } from '../../hooks/useDialog.js';

/**
 * A question before something happens. Asked through `useConfirm()` (context/ConfirmContext.jsx), never directly.
 * The focus starts on the way back when the action is destructive (`tone: 'danger'`), and on the action otherwise.
 */
export default function ConfirmDialog({ title, body, confirmLabel, cancelLabel, tone, onAnswer }) {
  const id = useId();
  const ref = useDialog(() => onAnswer(false));
  const isDanger = tone === 'danger';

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
            className={isDanger ? 'btn danger' : 'btn'}
            data-autofocus={isDanger ? undefined : ''}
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
            data-autofocus={isDanger ? '' : undefined}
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
