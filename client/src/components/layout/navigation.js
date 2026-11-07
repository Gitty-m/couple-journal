/**
 * The app's destinations, with their icon (see components/common/Icon.jsx). Phones show home, feed and memories in
 * the bottom bar and the rest under "עוד"; desktops list all of them in the sidebar, in these groups.
 */
export const HOME_LINK = { to: '/', icon: 'home', label: 'בית', end: true };
export const FEED_LINK = { to: '/feed', icon: 'sparkles', label: 'פיד' };
export const MEMORIES_LINK = { to: '/memories', icon: 'image', label: 'חוויות' };

/** The journal. */
export const MAIN_LINKS = [HOME_LINK, MEMORIES_LINK, { to: '/events', icon: 'calendar', label: 'אירועים' }];

/** The social side, led by the feed (which also suggests profiles to follow). `badge: 'notifications'` shows the unread count. */
export const SOCIAL_LINKS = [
  FEED_LINK,
  { to: '/profile', icon: 'user', label: 'הפרופיל' },
  { to: '/notifications', icon: 'bell', label: 'התראות', badge: 'notifications' },
  { to: '/privacy', icon: 'shield', label: 'מרכז הפרטיות' },
];

export const MORE_LINKS = [
  { to: '/ideas', icon: 'lightbulb', label: 'רעיונות' },
  { to: '/couple', icon: 'users', label: 'בן/בת הזוג' },
  { to: '/settings', icon: 'settings', label: 'הגדרות' },
];
