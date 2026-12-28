/**
 * Light or dark: the page's colors (styles/dark.css), chosen in the settings for this device. The journal is light
 * until someone chooses otherwise; "like the device" follows the phone or computer as it changes (at night, say). Kept in localStorage for the device, not the account, so the
 * sign-in page has it too: it says nothing about anyone.
 */
const KEY = 'zugi_theme';
const PAGE_COLORS = { light: '#faf8f6', dark: '#15161c' }; // the browser's bar on a phone, as the page

export const THEMES = [
  { value: 'system', label: 'כמו במכשיר' },
  { value: 'light', label: 'בהיר' },
  { value: 'dark', label: 'כהה' },
];

const deviceIsDark = () => Boolean(globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches);

/** 'system', 'light' or 'dark'; light when nothing was chosen. */
export function readTheme() {
  try {
    const saved = localStorage.getItem(KEY);
    return THEMES.some((theme) => theme.value === saved) ? saved : 'light';
  } catch {
    return 'light';
  }
}

/** What the page shows for a choice: 'light' or 'dark'. */
export const resolveTheme = (choice, isDark = deviceIsDark()) =>
  choice === 'dark' || (choice === 'system' && isDark) ? 'dark' : 'light';

export function applyTheme(choice = readTheme()) {
  const theme = resolveTheme(choice);
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PAGE_COLORS[theme]);
  return theme;
}

/** Saves the choice for this device and shows it at once. */
export function saveTheme(choice) {
  try {
    if (choice === 'light') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    // A private window keeps nothing: the choice holds until the page closes
  }
  applyTheme(choice);
}

/** Once, when the app starts: follows the device, and a choice made in another tab. */
export function followTheme() {
  applyTheme();
  globalThis.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme());
  window.addEventListener('storage', (event) => (event.key === KEY || event.key === null) && applyTheme());
  // Paper is white: what is printed or saved as a PDF is in the light colors, all of them
  window.addEventListener('beforeprint', () => (document.documentElement.dataset.theme = 'light'));
  window.addEventListener('afterprint', () => applyTheme());
}
