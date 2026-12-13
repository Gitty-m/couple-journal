/** Browser features the app never uses, switched off for it and for anything it loads. */
const DISABLED = ['camera', 'microphone', 'geolocation', 'payment'];
const HEADER = DISABLED.map((feature) => `${feature}=()`).join(', ');

export function permissionsPolicy(_req, res, next) {
  res.setHeader('Permissions-Policy', HEADER);
  next();
}
