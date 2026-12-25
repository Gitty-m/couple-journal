import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { followTheme } from './features/appearance/theme.js';
import { startOfflineWorker } from './features/offline/offlineWorker.js';
// Self-hosted fonts (no request to a font service): Fredoka, round and soft, for titles and large numbers, and Rubik for the rest.
import '@fontsource-variable/fredoka/wght.css';
import '@fontsource-variable/rubik/wght.css';
import './styles/index.css';

// Light or dark before the first frame, so the page never flashes the other one.
followTheme();
// Keeps the journal last seen here open without a connection (public/sw.js).
startOfflineWorker();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
