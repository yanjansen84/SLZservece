import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

function syncIosPwaViewportHeight() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isIosStandalone =
    nav.standalone === true ||
    (/iPad|iPhone|iPod/.test(navigator.userAgent) &&
      window.matchMedia('(display-mode: standalone)').matches);

  if (isIosStandalone) {
    const isPortrait = window.matchMedia('(orientation: portrait)').matches;
    const physicalHeight = isPortrait ? window.screen.height : window.screen.width;
    const targetHeight = Math.max(window.innerHeight, physicalHeight);
    document.documentElement.style.setProperty('--app-height', `${targetHeight}px`);
  } else {
    document.documentElement.style.setProperty('--app-height', '100%');
  }
}

syncIosPwaViewportHeight();
window.addEventListener('resize', syncIosPwaViewportHeight);
window.addEventListener('orientationchange', () => {
  setTimeout(syncIosPwaViewportHeight, 120);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
