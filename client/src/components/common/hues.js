/**
 * Each place in the journal has a color of its own, so its bubble reads at a glance (the sidebar, the bottom bar, "עוד" and
 * the settings). Picked by the icon it shows; the colors are in bloom.css (.hue-*).
 */
const HUE_OF_ICON = {
  heart: 'rose',
  message: 'pink',
  home: 'rose',
  image: 'coral',
  'map-pin': 'teal',
  calendar: 'violet',
  lightbulb: 'amber',
  users: 'pink',
  search: 'sky',
  globe: 'green',
  sparkles: 'green',
  bell: 'amber',
  user: 'sky',
  shield: 'teal',
  clock: 'indigo',
  settings: 'slate',
  grid: 'slate',
  lock: 'indigo',
  download: 'teal',
  trash: 'coral',
  alert: 'amber',
  ban: 'rose',
  accessibility: 'sky',
  file: 'slate',
  wine: 'pink',
  book: 'indigo',
  eye: 'sky',
  send: 'teal',
  bookmark: 'violet',
  mic: 'teal',
  video: 'indigo',
};

/** The class that gives an element the color of `icon` (or the journal's rose). */
export const hueOf = (icon) => `hue-${HUE_OF_ICON[icon] ?? 'rose'}`;
