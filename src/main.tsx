import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

function measureSafeAreaTop(): number {
  const probe = document.createElement('div');
  probe.style.position = 'fixed';
  probe.style.top = '0';
  probe.style.visibility = 'hidden';
  probe.style.paddingTop = 'env(safe-area-inset-top, 0px)';
  document.body.appendChild(probe);
  const val = parseFloat(window.getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  return val;
}

function syncIosPwaViewportHeight() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isIosStandalone =
    nav.standalone === true ||
    (/iPad|iPhone|iPod/.test(navigator.userAgent) &&
      window.matchMedia('(display-mode: standalone)').matches);

  const safeTop = isIosStandalone ? measureSafeAreaTop() : 0;

  if (isIosStandalone && safeTop > 0) {
    // Ícone antigo ainda em cache no iOS com black-translucent ativo
    document.documentElement.dataset.iosTranslucent = 'true';
    const isPortrait = window.matchMedia('(orientation: portrait)').matches;
    const physicalHeight = isPortrait ? window.screen.height : window.screen.width;
    const targetHeight = Math.max(window.innerHeight, physicalHeight);
    document.documentElement.style.setProperty('--app-height', `${targetHeight}px`);
  } else {
    delete document.documentElement.dataset.iosTranslucent;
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
