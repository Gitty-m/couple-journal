import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext(null);

const SHOWN_MS = 2200;
/** Longer when there is something to press. */
const WITH_ACTION_MS = 6000;

/** Over everything, an open dialog included. Browsers without popovers (Safari before 17) show it as usual. */
const showOnTop = (element) => {
  element?.showPopover?.();
};

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null); // { text, action, key }
  const timer = useRef();

  /** A short message, with an optional button: `action` is { label, run }. */
  const showToast = useCallback((text, action = null) => {
    setToast({ text, action, key: Date.now() });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), action ? WITH_ACTION_MS : SHOWN_MS);
  }, []);

  const runAction = () => {
    clearTimeout(timer.current);
    setToast(null);
    toast.action.run();
  };

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {toast && (
        <div key={toast.key} ref={showOnTop} popover="manual" className="toast" role="status">
          {toast.text}
          {toast.action && (
            <button type="button" className="toast-action" onClick={runAction}>
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
