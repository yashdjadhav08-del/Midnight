import React from 'react';
import { createRoot } from 'react-dom/client';
import { Buffer } from 'buffer';
import App from './App';
import './style.css';

// Some bundled Midnight SDK deps (e.g. wallet-sdk-address-format) reference the
// Node global `Buffer` directly. Expose the browser-compatible polyfill so
// they work at runtime.
if (!window.Buffer) {
  window.Buffer = Buffer;
}

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root not found');
createRoot(container).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
