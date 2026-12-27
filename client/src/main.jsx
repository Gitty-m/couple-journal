import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { followTheme } from './features/appearance/theme.js';
import { startOfflineWorker } from './features/offline/offlineWorker.js';
import { softenMissingPhotos } from './features/photos/missingPhotos.js';
import { speakOurWords } from './utils/fieldMessages.js';
// Self-hosted fonts (no request to a font service): Google Sans to read and press, Frank Ruhl Libre for titles (bloom.css).
import '@fontsource-variable/google-sans/wght.css';
import '@fontsource-variable/frank-ruhl-libre/wght.css';
import './styles/index.css';

// Light or dark before the first frame, so the page never flashes the other one.
followTheme();
// Keeps the journal last seen here open without a connection (public/sw.js).
startOfflineWorker();
softenMissingPhotos();
speakOurWords();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
