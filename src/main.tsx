import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Clear any stale dev service worker left over from earlier PWA devOptions runs
if (
  'serviceWorker' in navigator &&
  (import.meta.env.DEV || window.location.hostname.startsWith('ais-dev-'))
) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((reg) => {
      reg.unregister();
    });
  }).catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);
