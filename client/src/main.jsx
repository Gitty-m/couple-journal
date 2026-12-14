import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
// Self-hosted fonts (no request to a font service): Fredoka, round and soft, for titles and large numbers, and Rubik for the rest.
import '@fontsource-variable/fredoka/wght.css';
import '@fontsource-variable/rubik/wght.css';
import './styles/index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
