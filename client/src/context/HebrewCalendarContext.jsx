import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const HebrewCalendarContext = createContext(null);

const KEY = 'zugi:hebrew-calendar';

function readChoice() {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

function saveChoice(shown) {
  try {
    localStorage.setItem(KEY, shown ? 'on' : 'off');
  } catch {
    // Storage may be unavailable (private mode): the choice then lasts until the page closes.
  }
}

/** Whether the calendar also speaks Hebrew dates: on until switched off in the settings, and kept on the device. */
export function HebrewCalendarProvider({ children }) {
  const [showHebrew, setShown] = useState(readChoice);
  const setShowHebrew = useCallback((shown) => {
    setShown(shown);
    saveChoice(shown);
  }, []);
  const value = useMemo(() => ({ showHebrew, setShowHebrew }), [showHebrew, setShowHebrew]);
  return <HebrewCalendarContext.Provider value={value}>{children}</HebrewCalendarContext.Provider>;
}

export function useHebrewCalendar() {
  const ctx = useContext(HebrewCalendarContext);
  if (!ctx) throw new Error('useHebrewCalendar must be used inside <HebrewCalendarProvider>');
  return ctx;
}
