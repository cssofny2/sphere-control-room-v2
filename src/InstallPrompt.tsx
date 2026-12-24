import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent)

/** "Install Virtual Lab" affordance: native prompt where available, iOS instructions otherwise. Hidden once installed. */
export default function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIosHelp, setShowIosHelp] = useState(false)
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem('sphere-install-dismissed') === '1')
  const [installed, setInstalled] = useState(isStandalone)

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as BeforeInstallPromptEvent) }
    const onInstalled = () => { setInstalled(true); setDeferred(null) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (installed || dismissed || (!deferred && !isIos())) return null

  const dismiss = () => { sessionStorage.setItem('sphere-install-dismissed', '1'); setDismissed(true) }
  const install = async () => {
    if (!deferred) { setShowIosHelp(v => !v); return }
    await deferred.prompt()
    const choice = await deferred.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    setDeferred(null)
  }

  return (
    <div style={{ position: 'fixed', right: 12, bottom: 12, zIndex: 60, maxWidth: 320, fontFamily: 'system-ui, sans-serif' }}>
      {showIosHelp && (
        <div style={{ background: '#0b1020', color: '#e2e8f0', border: '1px solid #334155', borderRadius: 12, padding: '10px 12px', marginBottom: 8, fontSize: 13, lineHeight: 1.45 }}>
          On iPhone/iPad: tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>. The Virtual Lab then opens full-screen like an app and works offline after one visit.
        </div>
      )}
      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
        <button onClick={install} style={{ background: '#0e7490', color: '#fff', border: '1px solid #22d3ee', borderRadius: 999, padding: '9px 16px', fontSize: 14, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 18px rgba(0,0,0,.45)' }}>
          ⬇ Install Virtual Lab
        </button>
        <button onClick={dismiss} aria-label="Dismiss install prompt" style={{ background: '#0b1020', color: '#94a3b8', border: '1px solid #334155', borderRadius: 999, width: 38, cursor: 'pointer' }}>✕</button>
      </div>
    </div>
  )
}
