import { useState } from 'react';
import { memoriesApi } from '../../api/memories.api.js';
import { MEMORY_VISIBILITY, MEMORY_VISIBILITY_ORDER, visibilityLabel } from '../../constants/visibility.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import Modal from '../../components/common/Modal.jsx';
import GoPublicForm from './GoPublicForm.jsx';

const DONE_MESSAGE = {
  private: 'החוויה פרטית',
  link: 'הקישור הועתק, אפשר לשלוח אותו למי שתרצו',
  public: 'פורסם בפרופיל ובפיד',
};

/**
 * Who sees a memory besides us, YouTube style: private (the default) · link · public.
 * Choosing public while the profile is private first asks to make the profile public (GoPublicForm).
 */
export default function VisibilityPicker({ memory, onChange, className = 'vis-chip' }) {
  const showToast = useToast();
  const { coupleSpace } = useSpace();
  const [open, setOpen] = useState(false);
  const [goPublic, setGoPublic] = useState(false);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(null);
  const current = MEMORY_VISIBILITY[memory.visibility];
  const isCouple = coupleSpace?.id === memory.spaceId;
  // Out of the journal goes only what its writer chose; the partner can still make it private.
  const { user } = useAuth();
  const isOthers = Boolean(memory.createdBy && user && memory.createdBy !== user.id);

  const close = () => {
    setOpen(false);
    setGoPublic(false);
    setError(null);
  };

  const apply = async (visibility) => {
    setPending(visibility);
    setError(null);
    try {
      await memoriesApi.setVisibility(memory.spaceId, memory.id, visibility);
      if (visibility === 'link')
        await navigator.clipboard?.writeText(`${window.location.origin}/m/${memory.id}`).catch(() => {});
      onChange(visibility);
      showToast(DONE_MESSAGE[visibility]);
      close();
    } catch (err) {
      if (err.details?.code === 'profile_private') setGoPublic(true);
      else setError(err);
    } finally {
      setPending(null);
    }
  };

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => setOpen(true)}
        aria-label={`מי רואה: ${visibilityLabel(memory.visibility, isCouple)}`}
      >
        <Icon name={current.icon} size={15} />
        {visibilityLabel(memory.visibility, isCouple)}
      </button>

      {open && (
        <Modal title={goPublic ? 'שיתוף עם כולם' : 'מי רואה את החוויה?'} onClose={close}>
          {goPublic ? (
            <GoPublicForm spaceId={memory.spaceId} onDone={() => apply('public')} onCancel={() => setGoPublic(false)} />
          ) : (
            <div className="vis-options" role="radiogroup" aria-label="מי רואה">
              {MEMORY_VISIBILITY_ORDER.map((key) => {
                const option = MEMORY_VISIBILITY[key];
                const on = memory.visibility === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={`row vis-option${on ? ' on' : ''}`}
                    disabled={pending !== null || (isOthers && key !== 'private' && !on)}
                    onClick={() => (on ? close() : apply(key))}
                  >
                    <span className="badge" aria-hidden="true">
                      <Icon name={option.icon} size={20} />
                    </span>
                    <span className="body">
                      <span className="title">{visibilityLabel(key, isCouple)}</span>
                      <span className="sub">{option.who}</span>
                    </span>
                    {pending === key ? (
                      <span className="muted">...</span>
                    ) : (
                      on && <Icon name="check" size={20} className="vis-check" />
                    )}
                  </button>
                );
              })}
              <ErrorMessage error={error} />
              <p className="muted vis-note">
                {isOthers
                  ? 'לשתף אותה מחוץ ליומן אפשר רק מהחשבון שכתב אותה. להחזיר לפרטי אפשר תמיד.'
                  : `תמיד אפשר להחזיר לפרטי בלחיצה. תגובות שנכתבו כשהחוויה הייתה פרטית נשארות ${isCouple ? 'רק ביניכם' : 'רק אצלך'}.`}
              </p>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
