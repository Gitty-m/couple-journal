import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';

/** Open layers (modals, the photo viewer), innermost last: Escape closes only the top one, and the page scrolls again when all are closed. */
const stack = [];

/** Makes the calling component a layer over the page: the page behind stops scrolling, and Escape closes the top layer. */
export function useModalLayer(onClose) {
  const token = useRef({});
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const me = token.current;
    stack.push(me);
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && stack.at(-1) === me && onCloseRef.current();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(me), 1);
      if (stack.length === 0) document.body.style.overflow = '';
    };
  }, []);
}

export default function Modal({ title, onClose, children }) {
  useModalLayer(onClose);

  return createPortal(
    <div className="modal">
      <div className="modal-backdrop" onClick={onClose} />
      <div className="modal-card" role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className="icon-btn modal-x" onClick={onClose} aria-label="סגירה">
          <Icon name="x" size={20} />
        </button>
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  );
}
