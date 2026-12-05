import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { CatalogProvider } from './context/CatalogContext';
import { initVersionGuard } from './lib/versionGuard';
import './index.css';

initVersionGuard();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <CatalogProvider>
      <App />
    </CatalogProvider>
  </React.StrictMode>
);
