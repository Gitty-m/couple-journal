import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext(null);

/** Over everything, an open dialog included. Browsers without popovers (Safari before 17) show it as usual. */
const showOnTop = (element) => {
  element?.showPopover?.();
};

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null); // { text, key }
  const timer = useRef();

  const showToast = useCallback((text) => {
    setToast({ text, key: Date.now() });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {toast && (
        <div key={toast.key} ref={showOnTop} popover="manual" className="toast" role="status">
          {toast.text}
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
