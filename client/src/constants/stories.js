/** Story kinds offered when creating one. Keys match the server's STORY_KINDS. */
export const STORY_KINDS = [
  { value: 'photo', icon: 'camera', label: 'תמונה' },
  { value: 'text', icon: 'type', label: 'טקסט' },
  { value: 'profile', icon: 'user-plus', label: 'המלצה' },
  { value: 'memory', icon: 'image', label: 'חוויה' },
];

/** Backgrounds for text stories: deep, muted tones. Keys match the server's STORY_BACKGROUNDS. */
export const STORY_BACKGROUNDS = {
  rose: 'linear-gradient(160deg, #c45c72, #9e3247 58%, #6b1e31)',
  sunset: 'linear-gradient(160deg, #e7b27c, #c66b59 55%, #8b394e)',
  ocean: 'linear-gradient(160deg, #78a7b6, #3f6d86 55%, #22394f)',
  night: 'linear-gradient(160deg, #40353a, #261f22 60%, #141012)',
  mint: 'linear-gradient(160deg, #adc9b8, #6e9a85 55%, #3d6656)',
  gold: 'linear-gradient(160deg, #ead4a7, #c29d66 55%, #8a693b)',
};

/** How long each story shows before moving on, in ms. Cards (a profile or a memory) get a little more time. */
export const STORY_DURATION_MS = { photo: 5000, text: 6000, profile: 7000, memory: 7000 };
