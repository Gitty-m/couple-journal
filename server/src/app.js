import path from 'node:path';
import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { config } from './config/index.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import { permissionsPolicy } from './middlewares/permissionsPolicy.js';
import { notAsPage } from './middlewares/notAsPage.js';
import { sameSiteOnly } from './middlewares/sameSiteOnly.js';
import { clientPageService } from './services/clientPage.service.js';
import { sharePreviewService } from './services/sharePreview.service.js';
import { withHead } from './utils/pageHead.js';

const GOOGLE_GSI = 'https://accounts.google.com/gsi/';

/** The built React app. Vite names the files in /assets by their content, so a browser never has to ask for one twice. */
function serveClient(app) {
  const { dist } = config.client;
  app.use('/assets', express.static(path.join(dist, 'assets'), { maxAge: '1y', immutable: true }));
  // A file from an older version is gone: say so, rather than answer with a page where a script is expected.
  app.use('/assets', notFound);
  // The service worker that shows reminders: a browser looks for a new one whenever it's asked, never from its cache.
  app.get('/sw.js', (_req, res) => {
    res.set('Cache-Control', 'no-cache').sendFile(path.join(dist, 'sw.js'));
  });
  app.use(express.static(dist, { maxAge: '7d', index: false }));
  // Every other address is a page of the app. Always asked for again, since it names the current files.
  app.get('/{*splat}', async (req, res) => {
    const [{ html, version }, preview] = await Promise.all([
      clientPageService.read(),
      // The page matters more than how its link looks elsewhere.
      sharePreviewService.previewFor(req.path).catch((err) => console.error('Link preview failed:', err)),
    ]);
    const url = `${req.protocol}://${req.get('host')}${req.path}`;
    res.set('Cache-Control', 'no-cache').type('html').send(withHead(html, { preview, url, version }));
  });
}

/** Answers of the API are someone's journal: no browser or proxy keeps them, unless a route says otherwise (photos). */
function privateAnswers(_req, res, next) {
  res.set('Cache-Control', 'private, no-store');
  next();
}

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      // Google Sign-In opens a popup and loads its button from accounts.google.com
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      contentSecurityPolicy: {
        directives: {
          scriptSrc: ["'self'", `${GOOGLE_GSI}client`],
          frameSrc: [GOOGLE_GSI],
          connectSrc: ["'self'", GOOGLE_GSI],
          styleSrc: ["'self'", "'unsafe-inline'", `${GOOGLE_GSI}style`],
          // Fonts are bundled with the client, so visitors' browsers never ask a font service
          fontSrc: ["'self'"],
          // blob: previews of photos picked on the device before they're uploaded (stories, profile picture)
          imgSrc: ["'self'", 'data:', 'blob:', 'https://*.googleusercontent.com'],
          // blob: a voice note that hasn't been uploaded yet
          mediaSrc: ["'self'", 'blob:'],
          // Off: everything above is this address or https already. On plain http, even localhost, Safari would look
          // for the app's own files on https, and show an empty page.
          upgradeInsecureRequests: null,
        },
      },
    }),
  );
  app.use(permissionsPolicy);
  // Text only: photos are compressed already, and it leaves them as they are.
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  if (!config.isProduction) app.use(morgan('dev'));

  app.use('/api', sameSiteOnly, privateAnswers, notAsPage, apiRoutes);
  app.use('/api', notFound);

  if (config.client.served) serveClient(app);

  app.use(errorHandler);
  return app;
}
