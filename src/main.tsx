import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { flushProgressWrites } from './utils/storage';

registerSW({
  immediate: true,
  onNeedRefresh() {
    flushProgressWrites();
  },
  onRegisteredSW(_swUrl, registration) {
    if (registration) {
      window.setInterval(() => {
        void registration.update();
      }, 60 * 60 * 1000);
    }
  },
});

createRoot(document.getElementById('root')!).render(<App />);

