/** Story kinds offered when creating one. Keys match the server's STORY_KINDS. */
export const STORY_KINDS = [
  { value: 'photo', icon: 'camera', label: 'תמונה' },
  { value: 'text', icon: 'type', label: 'טקסט' },
  { value: 'profile', icon: 'user-plus', label: 'המלצה' },
  { value: 'memory', icon: 'image', label: 'חוויה' },
];

/** Backgrounds for text stories: the journal's colors, dark enough for white words. Keys match the server's STORY_BACKGROUNDS. */
export const STORY_BACKGROUNDS = {
  rose: '#d63a5c',
  sunset: '#a94a00',
  ocean: '#1a647b',
  night: '#262a3a',
  mint: '#2a6b44',
  gold: '#855600',
};

/** How long each story shows before moving on, in ms. Cards (a profile or a memory) get a little more time. */
export const STORY_DURATION_MS = { photo: 5000, text: 6000, profile: 7000, memory: 7000 };
