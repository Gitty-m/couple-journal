/**
 * Browser features for the app itself and nothing it loads: the microphone records a memory's voice note
 * (features/media/useRecorder.js). The rest it never uses, so they are off for everyone.
 */
const ALLOWED = ['microphone=(self)'];
const DISABLED = ['camera', 'geolocation', 'payment'];
const HEADER = [...ALLOWED, ...DISABLED.map((feature) => `${feature}=()`)].join(', ');

export function permissionsPolicy(_req, res, next) {
  res.setHeader('Permissions-Policy', HEADER);
  next();
}
