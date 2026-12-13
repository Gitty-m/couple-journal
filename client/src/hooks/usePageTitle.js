import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const APP_NAME = 'יומן זוגי';

/**
 * The server names the tab after a shared memory or profile opened by its link (server/src/utils/pageHead.js).
 * Moving on from there, the tab is the app's again. Used once, in AppRouter.
 */
export function usePageTitle() {
  const { pathname } = useLocation();
  const opened = useRef(pathname);
  useEffect(() => {
    if (pathname !== opened.current) document.title = APP_NAME;
  }, [pathname]);
}
