/**
 * The app's destinations. Phones show home, feed and memories in the bottom bar and the rest under "עוד";
 * desktops list all of them in the sidebar, in these groups.
 */
export const HOME_LINK = { to: '/', emoji: '🏠', label: 'בית', end: true };
export const FEED_LINK = { to: '/feed', emoji: '✨', label: 'פיד' };
export const MEMORIES_LINK = { to: '/memories', emoji: '📸', label: 'חוויות' };

/** The journal. */
export const MAIN_LINKS = [HOME_LINK, FEED_LINK, MEMORIES_LINK, { to: '/events', emoji: '📅', label: 'אירועים' }];

/** The social side. `badge: 'notifications'` shows the unread count. */
export const SOCIAL_LINKS = [
  { to: '/profiles', emoji: '🔎', label: 'גילוי פרופילים' },
  { to: '/profile', emoji: '👤', label: 'הפרופיל' },
  { to: '/notifications', emoji: '🔔', label: 'התראות', badge: 'notifications' },
  { to: '/privacy', emoji: '🛡️', label: 'מרכז הפרטיות' },
];

export const MORE_LINKS = [
  { to: '/ideas', emoji: '💡', label: 'רעיונות' },
  { to: '/couple', emoji: '💑', label: 'בן/בת הזוג' },
  { to: '/settings', emoji: '⚙️', label: 'הגדרות' },
];
