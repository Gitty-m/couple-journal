/**
 * The app's destinations, with their icon (see components/common/Icon.jsx), in two areas: our space (the private
 * journal, where the app opens) and the community (the social network, on screens of its own). The sidebar shows
 * our space with its pages, and the community as one link; phones show home, memories and the community in the bottom
 * bar and the rest under "עוד". The community's pages are linked at the top of its own screens (CommunityNav), and
 * wherever "קהילה" is held or right-clicked.
 */
export const HOME_LINK = { to: '/', icon: 'home', label: 'בית', end: true };
export const MEMORIES_LINK = { to: '/memories', icon: 'image', label: 'חוויות' };
export const COMMUNITY_LINK = { to: '/feed', icon: 'globe', label: 'קהילה' };

/** Our space's name: the shared journal is "ours", the personal one "mine". */
export const spaceTitle = (isPrivate) => (isPrivate ? 'המרחב שלי' : 'המרחב שלנו');

/** Our space's pages, besides its home. Search isn't one: a small magnifier beside the name, and a button on the memories. */
export const SPACE_LINKS = [
  MEMORIES_LINK,
  { to: '/places', icon: 'map-pin', label: 'מקומות' },
  { to: '/events', icon: 'calendar', label: 'אירועים' },
  { to: '/ideas', icon: 'lightbulb', label: 'רעיונות' },
  { to: '/couple', icon: 'users', label: 'אנחנו' },
];

/** The community's pages, led by the feed. `badge: 'notifications'` shows the unread count. */
export const COMMUNITY_LINKS = [
  { to: '/feed', icon: 'sparkles', label: 'פיד' },
  { to: '/notifications', icon: 'bell', label: 'התראות', badge: 'notifications' },
  { to: '/profile', icon: 'user', label: 'הפרופיל' },
  { to: '/privacy', icon: 'shield', label: 'מרכז הפרטיות' },
];

export const ACCOUNT_LINKS = [
  { to: '/activity', icon: 'clock', label: 'הפעילות שלי' },
  { to: '/settings', icon: 'settings', label: 'הגדרות' },
];

// Profiles and memories opened by their link are community screens too.
const AREA_PATHS = {
  space: [HOME_LINK.to, ...SPACE_LINKS.map((l) => l.to)],
  community: [...COMMUNITY_LINKS.map((l) => l.to), '/u', '/m'],
};

const within = (pathname, base) =>
  base === '/' ? pathname === '/' : pathname === base || pathname.startsWith(`${base}/`);

/** Which area a path is in: 'space', 'community', or null (the account pages and "עוד"). */
export function areaOf(pathname) {
  return Object.keys(AREA_PATHS).find((area) => AREA_PATHS[area].some((base) => within(pathname, base))) ?? null;
}
