// Where each tutorial was left, on this phone only (localStorage): the step and the table at its start. Every read and
// write may fail (private windows, previews), and then the tutorial just starts from the beginning.

export interface Saved<S> { step: number; st: S; done?: true }

const key = (game: string) => `pg-tutorial-${game}`

export function loadProgress<S>(game: string): Saved<S> | null {
  try {
    const raw = localStorage.getItem(key(game))
    if (!raw) return null
    const v = JSON.parse(raw) as Saved<S>
    return typeof v?.step === 'number' && v.st ? v : null
  } catch { return null }
}

export function saveProgress<S>(game: string, v: Saved<S>) {
  try { localStorage.setItem(key(game), JSON.stringify(v)) } catch { /* not kept: it starts over next time */ }
}

export function clearProgress(game: string) {
  try { localStorage.removeItem(key(game)) } catch { /* nothing to clear */ }
}
