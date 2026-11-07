import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { config } from './config/index.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';

const CLIENT_DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
const GOOGLE_GSI = 'https://accounts.google.com/gsi/';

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
        },
      },
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  if (!config.isProduction) app.use(morgan('dev'));

  app.use('/api', apiRoutes);
  app.use('/api', notFound);

  // In production the server also serves the built React app.
  if (config.isProduction) {
    app.use(express.static(CLIENT_DIST, { maxAge: '7d', index: false }));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
