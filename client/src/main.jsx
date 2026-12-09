import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import AccessGate from './components/AccessGate.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import LoginGate from './components/LoginGate.jsx';
import { initTheme } from './store/theme';
import { initAuth } from './store/auth';
import './index.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');

initTheme();
initAuth();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorBoundary>
        <AccessGate>
          <LoginGate>
            <App />
          </LoginGate>
        </AccessGate>
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>
);
