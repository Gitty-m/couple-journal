import { createContext, useContext, useEffect, useState } from 'react';

/** How a form tells the <Modal> around it whether it holds something unsaved. */
export const DirtyContext = createContext(null);

/** While `dirty`, closing the dialog this form is in asks first. Saving isn't affected. */
export function useDirtyGuard(dirty) {
  const report = useContext(DirtyContext);
  useEffect(() => {
    report?.(dirty);
    return () => report?.(false);
  }, [report, dirty]);
}

/** Whether `value` (plain data) is different from what it was at first. */
export function useChanged(value) {
  const now = JSON.stringify(value);
  const [first] = useState(now);
  return now !== first;
}
