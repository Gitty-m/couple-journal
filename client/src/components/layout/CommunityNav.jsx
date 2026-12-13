import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import CommunityLinks from './CommunityLinks.jsx';

/** The community's own navigation, at the top of its screens. Outside them, "קהילה" is one quiet link. */
export default function CommunityNav() {
  const { pathname } = useLocation();
  const ref = useRef(null);

  // The links are wider than a phone: the one for this page is always in view. Only the row moves, never the page.
  useLayoutEffect(() => {
    ref.current.querySelector('a.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [pathname]);

  return (
    <nav ref={ref} className="community-nav" aria-label="קהילה">
      <CommunityLinks iconSize={16} />
    </nav>
  );
}
