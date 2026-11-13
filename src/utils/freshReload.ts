/** Reload from the network: drop the service worker and its caches first, so a phone holding an old build (or a
 *  chunk a deploy has since removed) gets the newest one, which may carry the fix (#347). */
export async function freshReload(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) await Promise.all((await navigator.serviceWorker.getRegistrations()).map(r => r.unregister()))
    if ('caches' in window) await Promise.all((await caches.keys()).map(k => caches.delete(k)))
  } catch { /* reload anyway */ }
  window.location.reload()
}

const PRELOAD_KEY = 'pg_preload_reload'

/** A lazy chunk that won't load (a deploy removed it under an old build): one fresh reload, at most once a minute,
 *  instead of a broken screen. */
export function installPreloadRecovery(): void {
  window.addEventListener('vite:preloadError', ev => {
    let last = 0
    try { last = Number(sessionStorage.getItem(PRELOAD_KEY)) || 0 } catch { /* no storage: still try once */ }
    if (Date.now() - last < 60_000) return
    try { sessionStorage.setItem(PRELOAD_KEY, String(Date.now())) } catch { /* nothing */ }
    ev.preventDefault()
    void freshReload()
  })
}
