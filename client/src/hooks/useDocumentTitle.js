import { useEffect } from 'react';

const APP_NAME = 'יומן זוגי';

/** The tab's title names the screen, so the history, the tabs and a screen reader tell where one is. */
export function useDocumentTitle(title) {
  useEffect(() => {
    if (!title) return undefined;
    document.title = `${title} · ${APP_NAME}`;
    return () => {
      document.title = APP_NAME;
    };
  }, [title]);
}
