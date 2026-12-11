import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { BrandingProvider } from './state/brandingState.jsx';
import { startInstallListeners } from './pwa/installPrompt.js';
import './index.css';

// The browser says once, early, that the app can be installed: it is heard from the start (spec 37).
startInstallListeners();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      {/* Above every route: public site, login, admin and the cancel page share the brand. */}
      <BrandingProvider>
        <App />
      </BrandingProvider>
    </BrowserRouter>
  </StrictMode>,
);
