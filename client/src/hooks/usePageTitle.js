import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const APP_NAME = 'יומן זוגי';

/**
 * The server names the tab after a shared memory or profile opened by its link (server/src/utils/pageHead.js).
 * Moving on from there, the tab is the app's again. Used once, in AppRouter. A layout effect, so it runs before the new
 * page's own title (useDocumentTitle, a plain effect): as a plain effect it ran after it, being the parent's, and left
 * every page opened from inside the app named only "יומן זוגי".
 */
export function usePageTitle() {
  const { pathname } = useLocation();
  const opened = useRef(pathname);
  useLayoutEffect(() => {
    if (pathname !== opened.current) document.title = APP_NAME;
  }, [pathname]);
}
