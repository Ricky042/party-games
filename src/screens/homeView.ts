// Open Home on one of its views from a page outside it (a lab's Back to Development tools): the view is left in
// sessionStorage and the hash cleared; Home starts on that view (peekHomeView) and then clears it (clearHomeView).

const KEY = 'pg-home-view'

export function openHomeView(view: 'devtools'): void {
  try { sessionStorage.setItem(KEY, view) } catch { /* private mode: Home opens on its front page */ }
  window.location.hash = ''
}

export function peekHomeView(): 'devtools' | null {
  try { return sessionStorage.getItem(KEY) === 'devtools' ? 'devtools' : null } catch { return null }
}

export function clearHomeView(): void {
  try { sessionStorage.removeItem(KEY) } catch { /* private mode */ }
}
