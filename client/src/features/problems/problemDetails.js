import { appVersion } from '../../api/appVersion.js';
import { lastError } from '../../utils/lastError.js';

/** The parts of an address that say which screen it is. Whatever else is in it (an id, a name) says whose it is. */
const KNOWN = new Set(
  (
    'login register welcome memories import events places ideas more couple settings trash activity feed profile edit ' +
    'notifications privacy problem accessibility privacy-policy terms u m'
  ).split(' '),
);

/** "/memories/<id>" → "/memories/…". Without the query, which can hold an invitation's code. */
export const screenOf = (pathname) =>
  `/${pathname
    .split('/')
    .filter(Boolean)
    .map((part) => (KNOWN.has(part) ? part : '…'))
    .join('/')}`;

const BROWSERS = [
  ['Edge', /Edg(?:e|A|iOS)?\/(\d+)/],
  ['Samsung Internet', /SamsungBrowser\/(\d+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
  ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
  ['Safari', /Version\/(\d+)[\d.]* .*Safari/],
];
const SYSTEMS = [
  ['iPhone', /iPhone/],
  ['iPad', /iPad/],
  ['Android', /Android/],
  ['Windows', /Windows/],
  ['Mac', /Macintosh/],
  ['Linux', /Linux/],
];

/** "Safari 19, iPhone", from what the browser calls itself. */
export function browserOf(userAgent) {
  const [name, version] = BROWSERS.map(([label, pattern]) => [label, pattern.exec(userAgent)?.[1]]).find(
    ([, found]) => found,
  ) ?? ['דפדפן אחר'];
  const system = SYSTEMS.find(([, pattern]) => pattern.test(userAgent))?.[0];
  return [version ? `${name} ${version}` : name, system].filter(Boolean).join(', ');
}

/** Where someone writes about a problem, with the screen they're on and what went wrong there. */
export function problemUrl(pathname = window.location.pathname) {
  const error = lastError.get();
  return `/problem?${new URLSearchParams({ page: screenOf(pathname), ...(error && { error }) })}`;
}

/** What can go with a report: [key, what it's called, its value]. Each is shown, and each can be left out. */
export function problemDetails(params) {
  const page = params.get('page');
  return [
    ['page', 'המסך', page && screenOf(page)],
    ['error', 'מזהה השגיאה', params.get('error') ?? lastError.get()],
    ['browser', 'הדפדפן', browserOf(navigator.userAgent)],
    ['screen', 'גודל החלון', `${window.innerWidth}×${window.innerHeight}`],
    ['version', 'גרסת האפליקציה', appVersion.opened],
  ].filter(([, , value]) => value);
}
