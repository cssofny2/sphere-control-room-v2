import React, { useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import MetrologyLab from './MetrologyLabV3'
import MobileLab from './MobileLab'
import InstallPrompt from './InstallPrompt'
import { pageFromHash } from './features/route'
import './index.css'

// Offline support: register the service worker in production builds only (it would fight the dev server's hot reload).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is optional */ }); });
}

const FULL_SIM_KEY = 'sphere-full-sim';

// The full-simulator choice persists per device in localStorage; a choice made
// under the old sessionStorage scheme is migrated once, then removed there.
function storedFullChoice(): boolean {
  try {
    if (localStorage.getItem(FULL_SIM_KEY) === '1') return true;
    if (sessionStorage.getItem(FULL_SIM_KEY) === '1') {
      localStorage.setItem(FULL_SIM_KEY, '1');
      sessionStorage.removeItem(FULL_SIM_KEY);
      return true;
    }
  } catch { /* storage unavailable (private mode): fall through to simplified */ }
  return false;
}

function rememberFullChoice() {
  try {
    localStorage.setItem(FULL_SIM_KEY, '1');
    sessionStorage.removeItem(FULL_SIM_KEY);
  } catch { /* storage unavailable: the choice still applies for this visit */ }
}

function clearFullChoice() {
  try {
    localStorage.removeItem(FULL_SIM_KEY);
    sessionStorage.removeItem(FULL_SIM_KEY);
  } catch { /* storage unavailable: nothing persisted to clear */ }
}

function App() {
  // A deep link to a named page (#/vna etc.) opens the full simulator even on
  // a phone, so shared links land on the page they point at.
  const [full, setFull] = useState(() => storedFullChoice() || pageFromHash(window.location.hash) !== null);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const on = () => setMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  if (mobile && !full) {
    return (
      <MobileLab
        onFull={() => { rememberFullChoice(); setFull(true); }}
        onNavigate={page => { window.location.hash = `#/${page}`; }}
      />
    );
  }
  return (
    <>
      <MetrologyLab />
      {mobile && full && (
        <button
          type="button"
          className="simplified-view-button"
          onClick={() => { clearFullChoice(); setFull(false); }}
        >
          Simplified view
        </button>
      )}
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <InstallPrompt />
    <Analytics />
  </React.StrictMode>,
)
