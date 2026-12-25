const BROWSERS = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/OPR\/|Opera/, 'Opera'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];
const SYSTEMS = [
  [/iPhone/, 'אייפון'],
  [/iPad/, 'אייפד'],
  [/Android/, 'אנדרואיד'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'מק'],
  [/CrOS/, 'Chromebook'],
  [/Linux/, 'לינוקס'],
];

const first = (list, text) => list.find(([pattern]) => pattern.test(text))?.[1];

/** A plain name for a signed-in device, from its browser's description: "Chrome, Windows". */
export function deviceName(userAgent = '') {
  const text = String(userAgent).slice(0, 500);
  const browser = first(BROWSERS, text);
  const system = first(SYSTEMS, text);
  if (browser && system) return `${browser}, ${system}`;
  return browser || system || 'מכשיר לא מוכר';
}
