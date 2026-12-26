import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Face recognition models for the photo import (features/photos/coupleFaces.js), served at /models/face-api/
// straight from the face-api package instead of being copied into the repo.
const FACE_MODELS_URL = '/models/face-api/';
const FACE_MODELS = ['ssd_mobilenetv1_model', 'face_landmark_68_model', 'face_recognition_model'];
const FACE_MODEL_FILES = FACE_MODELS.flatMap((name) => [`${name}-weights_manifest.json`, `${name}.bin`]);
const faceModelsDir = path.join(
  path.dirname(createRequire(import.meta.url).resolve('@vladmandic/face-api/package.json')),
  'model',
);

function faceModels() {
  return {
    name: 'face-models',
    configureServer(server) {
      server.middlewares.use(FACE_MODELS_URL, (req, res, next) => {
        const file = req.url.slice(1).split('?')[0];
        if (!FACE_MODEL_FILES.includes(file)) return next();
        res.setHeader('Content-Type', file.endsWith('.json') ? 'application/json' : 'application/octet-stream');
        fs.createReadStream(path.join(faceModelsDir, file)).pipe(res);
      });
    },
    generateBundle() {
      for (const file of FACE_MODEL_FILES) {
        this.emitFile({
          type: 'asset',
          fileName: `${FACE_MODELS_URL.slice(1)}${file}`,
          source: fs.readFileSync(path.join(faceModelsDir, file)),
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), faceModels()],
  // face-api (TensorFlow included) is a ~1.3 MB chunk, loaded only when a photo import looks for faces.
  // Fonts stay files of their own: the Content-Security-Policy takes fonts from the journal itself, never inlined.
  build: {
    chunkSizeWarningLimit: 1400,
    assetsInlineLimit: (file) => (/\.(woff2?|ttf)$/.test(file) ? false : undefined),
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
});
