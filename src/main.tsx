import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './lib/firebase';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => undefined);
      })
      .catch(() => {
        // Service worker registration optional
      });
  });

  // Jika ada stylesheet/chunk gagal dimuat karena deploy baru mengganti hash aset, muat ulang sekali
  window.addEventListener(
    'error',
    (event) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'LINK' || target.tagName === 'SCRIPT') &&
        !sessionStorage.getItem('rapdig_asset_reloaded')
      ) {
        sessionStorage.setItem('rapdig_asset_reloaded', '1');
        window.location.reload();
      }
    },
    true
  );
}

// Prevent pinch/gesture zoom on iOS Safari & mobile browsers
document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
