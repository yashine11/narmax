import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ProgressProvider } from './context/ProgressContext.jsx';
import { PreferencesProvider } from './context/PreferencesContext.jsx';
import './index.css';

try {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <ErrorBoundary>
        <HelmetProvider>
          <BrowserRouter>
            <AuthProvider>
              <ProgressProvider>
                <PreferencesProvider>
                  <App />
                </PreferencesProvider>
              </ProgressProvider>
              <Toaster
                position="bottom-center"
                toastOptions={{
                  style: { background: '#141414', color: '#fff', border: '1px solid #333' },
                }}
              />
            </AuthProvider>
          </BrowserRouter>
        </HelmetProvider>
      </ErrorBoundary>
    </React.StrictMode>
  );
  window.__narmaxBooted = true;
} catch (err) {
  window.__narmaxBooted = false;
  var statusEl = document.getElementById('tv-boot-status');
  var retryEl = document.getElementById('tv-boot-retry');
  if (statusEl) statusEl.textContent = 'Render error: ' + (err && err.message ? err.message : String(err));
  if (retryEl) retryEl.style.display = 'inline-block';
}
