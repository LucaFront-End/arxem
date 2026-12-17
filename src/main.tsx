import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { CatalogProvider } from './context/CatalogContext';
import { initVersionGuard } from './lib/versionGuard';
import { initVisualAssist } from './lib/visualAssist';
import './index.css';

initVersionGuard();
initVisualAssist();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <CatalogProvider>
      <App />
    </CatalogProvider>
  </React.StrictMode>
);
