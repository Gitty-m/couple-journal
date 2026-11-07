import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
// Self-hosted fonts (no request to a font service): Heebo for the interface, Frank Ruhl Libre for titles.
import '@fontsource-variable/heebo';
import '@fontsource-variable/frank-ruhl-libre';
import './styles/global.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
