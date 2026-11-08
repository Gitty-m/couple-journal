/** Story kinds offered when creating one. Keys match the server's STORY_KINDS. */
export const STORY_KINDS = [
  { value: 'photo', icon: 'camera', label: 'תמונה' },
  { value: 'text', icon: 'type', label: 'טקסט' },
  { value: 'profile', icon: 'user-plus', label: 'המלצה' },
  { value: 'memory', icon: 'image', label: 'חוויה' },
];

/** Backgrounds for text stories: glowing gradients. Keys match the server's STORY_BACKGROUNDS. */
export const STORY_BACKGROUNDS = {
  rose: 'linear-gradient(160deg, #ff7a9c, #e0479e 55%, #8b2a8f)',
  sunset: 'linear-gradient(160deg, #ffc46b, #ff6f6f 50%, #c0388f)',
  ocean: 'linear-gradient(160deg, #3ef0cf, #2b9dff 52%, #3a2fb5)',
  night: 'linear-gradient(160deg, #3a2550, #1c1230 55%, #0d0a12)',
  mint: 'linear-gradient(160deg, #8af5c9, #2fd1a6 50%, #138a8a)',
  gold: 'linear-gradient(160deg, #ffe08a, #ffb35c 50%, #e0603f)',
};

/** How long each story shows before moving on, in ms. Cards (a profile or a memory) get a little more time. */
export const STORY_DURATION_MS = { photo: 5000, text: 6000, profile: 7000, memory: 7000 };
