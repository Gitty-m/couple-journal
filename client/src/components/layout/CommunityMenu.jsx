import { useEffect, useRef } from 'react';
import CommunityLinks from './CommunityLinks.jsx';

/** The community's pages above the phone's bottom bar, after holding "קהילה". Any press elsewhere closes it. */
export default function CommunityMenu({ onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const menu = ref.current;
    const opener = document.activeElement;
    const onPointerDown = (e) => !menu.contains(e.target) && onClose();
    const onKeyDown = (e) => e.key === 'Escape' && onClose();
    menu.querySelector('a').focus({ preventScroll: true });
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      if (menu.contains(document.activeElement)) opener?.focus({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div ref={ref} className="community-menu" role="group" aria-label="עמודי הקהילה">
      <CommunityLinks iconSize={18} onClick={onClose} />
    </div>
  );
}
