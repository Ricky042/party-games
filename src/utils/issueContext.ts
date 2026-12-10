// What the app knows when someone reports an issue, so the cause is easier to find: the room they were in (or last
// in), its game and phase, the build, the screen, the window size and the last errors this visit. It goes only into
// the private GitHub issue (see api/create-github-issue.js), never into Firebase.
import { get, ref } from 'firebase/database'
import { db } from '../firebase'
import { getLastRoom, getStoredRoom } from './roomCode'
import { recentErrors } from './errorReport'

declare const __BUILD_HASH__: string

export interface IssueContext {
  room?: string
  game?: string
  phase?: string
  build: string
  screen: string
  size: string
  device: string
  errors?: string[]
}

async function read(path: string): Promise<string | undefined> {
  try {
    const snap = await get(ref(db, path))
    const v = snap.val()
    return typeof v === 'string' ? v : undefined
  } catch { return undefined }
}

/** Never throws and never waits long: a report is sent with whatever could be read in 1.5 seconds. */
export async function collectIssueContext(): Promise<IssueContext> {
  const room = getStoredRoom() || getLastRoom()
  const base: IssueContext = {
    build: String(__BUILD_HASH__).slice(0, 7),
    screen: window.location.hash.replace(/[?].*$/, '').slice(0, 60) || '#/',
    size: `${window.innerWidth}x${window.innerHeight}`,
    device: (/iPhone|iPad|Android/.exec(navigator.userAgent)?.[0] ?? 'desktop') + (/OS (\d+)/.exec(navigator.userAgent) ? ' iOS ' + /OS (\d+)/.exec(navigator.userAgent)![1] : ''),
    ...(recentErrors().length ? { errors: recentErrors() } : {}),
  }
  if (!room) return base
  const rooms = Promise.all([read(`games/${room}/gameType`), read(`games/${room}/phase`)])
  const got = await Promise.race([rooms, new Promise<null>(r => setTimeout(() => r(null), 1500))])
  return { ...base, room, ...(got ? { game: got[0] ?? 'botc', ...(got[1] ? { phase: got[1] } : {}) } : {}) }
}
