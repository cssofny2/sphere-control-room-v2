import React, { useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import MetrologyLab from './MetrologyLabV3'
import MobileLab from './MobileLab'
import InstallPrompt from './InstallPrompt'
import './index.css'

// Offline support: register the service worker in production builds only (it would fight the dev server's hot reload).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is optional */ }); });
}

function App() {
  const [full, setFull] = useState(() => sessionStorage.getItem('sphere-full-sim') === '1');
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const on = () => setMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  if (mobile && !full) return <MobileLab onFull={() => { sessionStorage.setItem('sphere-full-sim', '1'); setFull(true); }} />;
  return <MetrologyLab />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <InstallPrompt />
    <Analytics />
  </React.StrictMode>,
)
