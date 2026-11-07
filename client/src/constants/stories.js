/** Story kinds offered when creating one. Keys match the server's STORY_KINDS. */
export const STORY_KINDS = [
  { value: 'photo', emoji: '📷', label: 'תמונה' },
  { value: 'text', emoji: '✍️', label: 'טקסט' },
  { value: 'profile', emoji: '💌', label: 'המלצה' },
  { value: 'memory', emoji: '📸', label: 'חוויה' },
];

/** Backgrounds for text stories. Keys match the server's STORY_BACKGROUNDS. */
export const STORY_BACKGROUNDS = {
  rose: 'linear-gradient(160deg, #f59aa5, #e8657a 55%, #c94a6c)',
  sunset: 'linear-gradient(160deg, #ffcf6f, #f6866a 50%, #d9577a)',
  ocean: 'linear-gradient(160deg, #7fd3e6, #4f8fd8 55%, #5b4fc4)',
  night: 'linear-gradient(160deg, #3a2a4f, #241a33 60%, #120c1c)',
  mint: 'linear-gradient(160deg, #b8f0cf, #5cc8a1 55%, #2f8f7a)',
  gold: 'linear-gradient(160deg, #ffe7a3, #d9a35b 55%, #a8743a)',
};

/** How long each story shows before moving on, in ms. Cards (a profile or a memory) get a little more time. */
export const STORY_DURATION_MS = { photo: 5000, text: 6000, profile: 7000, memory: 7000 };
