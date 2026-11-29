// Database rules, run against the Firebase emulator: `npm run test:rules`.
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import type { RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { ref, get, set, update, remove, push, serverTimestamp, query, orderByChild, endAt, startAt, limitToFirst } from 'firebase/database'
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest'

let env: RulesTestEnvironment
const CODE = 'K7QM2X'
const room = (extra: object = {}) => ({ roomCode: CODE, phase: 'lobby', createdAt: Date.now(), players: { p1: { name: 'Ann', connected: true } }, ...extra })
const record = (over: object = {}) => ({
  v: 1, game: 'botc', at: Date.now(), room: CODE, n: 2, me: 'p1', result: 'win',
  players: { p1: { name: 'Ann', won: true }, p2: { name: 'Bo', won: false } }, ...over,
})

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-botc-rules', database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 } })
})
afterAll(() => env.cleanup())
beforeEach(() => env.clearDatabase())

const as = (uid: string) => env.authenticatedContext(uid).database()
const anon = () => env.unauthenticatedContext().database()
const seed = (path: string, value: unknown) => env.withSecurityRulesDisabled(async c => { await set(ref(c.database(), path), value) })

describe('rooms', () => {
  it('a signed-in player can create, join and update a room', async () => {
    const db = as('alice')
    await assertSucceeds(set(ref(db, `games/${CODE}`), room()))
    await assertSucceeds(update(ref(db, `games/${CODE}/players/p2`), { name: 'Bo' }))
    await assertSucceeds(update(ref(db, `games/${CODE}`), { phase: 'playing' }))
  })
  it('a player on a new phone (new uid, storage cleared) can read the room and take their seat back', async () => {
    await seed(`games/${CODE}`, room({ phase: 'day' }))
    const db = as('new-uid-after-clearing-storage')
    await assertSucceeds(get(ref(db, `games/${CODE}`)))
    await assertSucceeds(get(ref(db, `games/${CODE}/players/p1`)))
    await assertSucceeds(update(ref(db, `games/${CODE}/players/p1`), { connected: true }))
    await assertSucceeds(update(ref(db, `games/${CODE}`), { 'players/p1/lastSeen': 5, idleAt: null }))
  })
  it('a host can close the room, its talk and its listing in one write', async () => {
    await seed(`games/${CODE}`, room())
    await seed(`openRooms/${CODE}`, { game: 'botc', host: 'Ann', players: 1, at: 1 })
    await assertSucceeds(update(ref(as('alice')), { [`games/${CODE}`]: null, [`talk/${CODE}`]: null, [`openRooms/${CODE}`]: null }))
  })
  it('refuses a bad room code and a room with no phase', async () => {
    const db = as('alice')
    await assertFails(set(ref(db, 'games/abc'), room()))
    await assertFails(set(ref(db, `games/${CODE}`), { roomCode: CODE }))
  })
  it('refuses everything without a sign-in', async () => {
    await seed(`games/${CODE}`, room())
    const db = anon()
    await assertFails(get(ref(db, `games/${CODE}`)))
    await assertFails(set(ref(db, `games/${CODE}`), room()))
    await assertFails(remove(ref(db, `games/${CODE}`)))
  })
  it('does not let anyone list every room', async () => {
    await seed(`games/${CODE}`, room())
    await assertFails(get(ref(as('alice'), 'games')))
    await assertFails(get(query(ref(as('alice'), 'games'), orderByChild('createdAt'), limitToFirst(50))))
  })
})

describe('the idle-room sweep (the one allowed way to list rooms)', () => {
  it('can read idle rooms by idleAt, capped', async () => {
    const now = Date.now()
    await seed(`games/${CODE}`, room({ idleAt: now - 600000 }))
    const db = as('alice')
    await assertSucceeds(get(query(ref(db, 'games'), orderByChild('idleAt'), startAt(1), endAt(now - 300000), limitToFirst(50))))
  })
  it('cannot list rooms any other way: by createdAt, uncapped, from zero, or by another field', async () => {
    const now = Date.now()
    const db = as('alice')
    await assertFails(get(query(ref(db, 'games'), orderByChild('createdAt'), endAt(now - 86400000), limitToFirst(50))))
    await assertFails(get(query(ref(db, 'games'), orderByChild('idleAt'), startAt(1), endAt(now - 300000))))
    await assertFails(get(query(ref(db, 'games'), orderByChild('idleAt'), endAt(now - 300000), limitToFirst(50))))
    await assertFails(get(query(ref(db, 'games'), orderByChild('phase'), startAt(1), limitToFirst(50))))
  })
})

describe('open rooms, talk, issues, stats', () => {
  it('open rooms: readable and writable when signed in, shape-checked, closed to strangers', async () => {
    const entry = { game: 'botc', host: 'Ann', players: 1, at: 1 }
    await assertSucceeds(set(ref(as('alice'), `openRooms/${CODE}`), entry))
    await assertSucceeds(get(ref(as('bob'), 'openRooms')))
    await assertFails(set(ref(as('alice'), `openRooms/${CODE}`), { ...entry, extra: 1 }))
    await assertFails(get(ref(anon(), 'openRooms')))
    await assertFails(set(ref(anon(), `openRooms/${CODE}`), entry))
  })
  it('talk: chat needs a sign-in', async () => {
    await assertFails(get(ref(anon(), `talk/${CODE}/chat`)))
    await assertSucceeds(get(ref(as('alice'), `talk/${CODE}/chat`)))
  })
  it('issues: signed-in only, shape-checked', async () => {
    const issue = { text: 'it broke', resolved: false, createdAt: 1 }
    await assertSucceeds(set(ref(as('alice'), 'issues/i1'), issue))
    await assertFails(set(ref(as('alice'), 'issues/i2'), { text: '', resolved: false, createdAt: 1 }))
    await assertFails(set(ref(anon(), 'issues/i3'), issue))
    await assertFails(get(ref(anon(), 'issues')))
  })
  it('stats: readable when signed in (the connection check reads stats/ping), write-once, never anonymous', async () => {
    const game = { at: 1, script: 'tb', winner: 'good', players: { p1: 'Ann' } }
    await assertSucceeds(get(ref(as('alice'), 'stats/ping/abc')))
    await assertFails(get(ref(anon(), 'stats/ping/abc')))
    await assertSucceeds(set(ref(as('alice'), 'stats/games/g1'), game))
    await assertFails(set(ref(as('alice'), 'stats/games/g1'), game))
    await assertFails(set(ref(anon(), 'stats/games/g2'), game))
    await assertSucceeds(set(ref(as('alice'), 'stats/devices/g1/p1'), 'dev-1'))
    await assertFails(set(ref(as('alice'), 'stats/devices/g1/p1'), 'dev-2'))
  })
  it('rateLimits is still open (api/ has no sign-in yet); see HANDOFF', async () => {
    await assertSucceeds(set(ref(anon(), 'rateLimits/daily/2026-11-12'), 1))
  })
})

describe('profiles', () => {
  const profile = { v: 1, name: 'Ann', createdAt: Date.now() }
  it('the owner can write and read their own; nobody else can', async () => {
    await assertSucceeds(set(ref(as('alice'), 'profiles/alice'), profile))
    await assertSucceeds(get(ref(as('alice'), 'profiles/alice')))
    await assertFails(get(ref(as('bob'), 'profiles/alice')))
    await assertFails(set(ref(as('bob'), 'profiles/alice'), profile))
    await assertFails(get(ref(anon(), 'profiles/alice')))
  })
  it('createdAt never changes; unknown keys and bad names are refused; settings are allowed', async () => {
    await seed('profiles/alice', profile)
    const db = as('alice')
    await assertFails(update(ref(db, 'profiles/alice'), { createdAt: 5 }))
    await assertFails(update(ref(db, 'profiles/alice'), { admin: true }))
    await assertFails(update(ref(db, 'profiles/alice'), { name: '' }))
    await assertFails(update(ref(db, 'profiles/alice'), { name: 'x'.repeat(21) }))
    await assertSucceeds(update(ref(db, 'profiles/alice'), { name: 'Anna', updatedAt: 1, settings: { mute: true, haptics: false }, legacy: { deviceId: 'd1' }, migrated: { stats: 1 } }))
  })
})

describe('history', () => {
  const id = `${CODE}-lq3x9k`
  it('a player can add their own record once, and read it back', async () => {
    const db = as('alice')
    await assertSucceeds(set(ref(db, `history/alice/${id}`), record()))
    await assertSucceeds(get(ref(db, `history/alice/${id}`)))
    await assertSucceeds(get(query(ref(db, 'history/alice'), orderByChild('at'), limitToFirst(200))))
  })
  it('cannot be edited or overwritten', async () => {
    await seed(`history/alice/${id}`, record())
    const db = as('alice')
    await assertFails(set(ref(db, `history/alice/${id}`), record({ result: 'loss' })))
    await assertFails(update(ref(db, `history/alice/${id}`), { result: 'loss' }))
  })
  it('is private to its owner', async () => {
    await seed(`history/alice/${id}`, record())
    await assertFails(get(ref(as('bob'), `history/alice/${id}`)))
    await assertFails(set(ref(as('bob'), `history/alice/${CODE}-other`), record()))
    await assertFails(get(ref(anon(), 'history/alice')))
  })
  it('refuses a bad shape', async () => {
    const db = as('alice')
    await assertFails(set(ref(db, `history/alice/${id}`), record({ result: 'champion' })))
    await assertFails(set(ref(db, `history/alice/${id}`), record({ game: 'chess' })))
    await assertFails(set(ref(db, `history/alice/${id}`), record({ me: 'p9' })))
    await assertFails(set(ref(db, `history/alice/${id}`), record({ at: Date.now() + 10 * 60000 })))
    await assertFails(set(ref(db, `history/alice/${id}`), record({ extra: true })))
    await assertFails(set(ref(db, 'history/alice/not-a-game-id'), record()))
  })
  it('the owner can delete their whole history, and nothing smaller', async () => {
    await seed(`history/alice/${id}`, record())
    await seed(`history/alice/${CODE}-second`, record())
    await assertFails(remove(ref(as('alice'), `history/alice/${id}`)))
    await assertSucceeds(remove(ref(as('alice'), 'history/alice')))
  })
})

describe('errors (crash reports)', () => {
  it('a signed-in phone can add a report, but nobody can read or change them', async () => {
    await assertSucceeds(push(ref(as('alice'), 'errors'), { message: 'boom', where: 'window', build: 'abc1234', at: serverTimestamp() }))
    await assertFails(get(ref(as('alice'), 'errors')))
    await assertFails(push(ref(anon(), 'errors'), { message: 'boom', where: 'window', at: serverTimestamp() }))
    await seed('errors/e1', { message: 'old', where: 'window', at: Date.now() })
    await assertFails(set(ref(as('alice'), 'errors/e1'), { message: 'changed', where: 'window', at: serverTimestamp() }))
    await assertFails(remove(ref(as('alice'), 'errors/e1')))
  })
  it('refuses long text, odd keys and a made-up time', async () => {
    const db = as('alice')
    await assertFails(push(ref(db, 'errors'), { message: 'x'.repeat(301), where: 'window', at: serverTimestamp() }))
    await assertFails(push(ref(db, 'errors'), { message: 'a', where: 'elsewhere', at: serverTimestamp() }))
    await assertFails(push(ref(db, 'errors'), { message: 'a', where: 'window', at: 5 }))
    await assertFails(push(ref(db, 'errors'), { message: 'a', where: 'window', at: serverTimestamp(), extra: 1 }))
  })
})

describe('wolTapes (War of Light games against the Champion, for the trainer)', () => {
  const tape = (over: object = {}) => ({ v: 1, at: serverTimestamp(), t: '{"v":1}', ...over })
  it('a signed-in phone can add one; only a developer reads them, and nobody changes them', async () => {
    await assertSucceeds(push(ref(as('alice'), 'wolTapes'), tape()))
    await assertFails(get(ref(as('alice'), 'wolTapes')))
    await assertFails(push(ref(anon(), 'wolTapes'), tape()))
    await seed('wolTapes/t1', { v: 1, at: Date.now(), t: '{}' })
    await seed('admins/dev', true)
    await assertSucceeds(get(ref(as('dev'), 'wolTapes')))
    await assertFails(set(ref(as('alice'), 'wolTapes/t1'), tape()))
    await assertFails(remove(ref(as('alice'), 'wolTapes/t1')))
  })
  it('refuses long text, odd keys, another version and a made-up time', async () => {
    const db = as('alice')
    await assertFails(push(ref(db, 'wolTapes'), tape({ t: 'x'.repeat(20001) })))
    await assertFails(push(ref(db, 'wolTapes'), tape({ v: 2 })))
    await assertFails(push(ref(db, 'wolTapes'), tape({ at: 5 })))
    await assertFails(push(ref(db, 'wolTapes'), tape({ name: 'Ann' })))
  })
})

describe('developers (admins/<uid>)', () => {
  const id = `${CODE}-abc123`
  it('a developer reads everyone\'s history; a player still reads only their own', async () => {
    await seed('admins/dev', true)
    await seed(`history/alice/${id}`, record())
    await assertSucceeds(get(ref(as('dev'), 'history')))
    await assertSucceeds(get(ref(as('dev'), `history/alice/${id}`)))
    await assertFails(get(ref(as('bob'), 'history')))
    await assertFails(get(ref(as('bob'), `history/alice/${id}`)))
  })
  it('nobody can make themselves a developer', async () => {
    await assertFails(set(ref(as('bob'), 'admins/bob'), true))
    await seed('admins/dev', true)
    await assertSucceeds(get(ref(as('dev'), 'admins/dev')))
    await assertFails(get(ref(as('bob'), 'admins/dev')))
  })
  it('a developer still cannot write into someone else\'s history', async () => {
    await seed('admins/dev', true)
    await assertFails(set(ref(as('dev'), `history/alice/${id}`), record()))
  })
})

describe('watching (spectate/<code>): a public view the host writes, and who is watching', () => {
  const view = (over: object = {}) => ({
    v: 1, game: 'skull', phase: 'bidding', status: 'Round 2: Ann bids 3', at: Date.now(),
    seats: { s0: { name: 'Ann', host: true, score: 1, note: '2 in hand · 2 down' }, s1: { name: 'Bo', away: true } }, order: ['s0', 's1'],
    turn: 's0', round: 2, ...over,
  })
  beforeEach(() => seed(`games/${CODE}`, room({ phase: 'bidding' })))

  it('the host writes the view; any signed-in phone reads it; nobody else does', async () => {
    await assertSucceeds(set(ref(as('host'), `spectate/${CODE}/view`), view()))
    await assertSucceeds(get(ref(as('stranger'), `spectate/${CODE}`)))
    await assertSucceeds(set(ref(as('host'), `spectate/${CODE}/view`), view({
      variant: 'base', timerEndsAt: Date.now() + 5000, log: ['Ann bid 3'], result: { title: 'Ann wins', detail: 'By a skull', lines: ['One', 'Two'] },
      seats: { s0: { name: 'Ann', won: true, role: 'Imp', side: 'Evil', out: true, bot: true } }, order: ['s0'],
    })))
    await assertFails(get(ref(anon(), `spectate/${CODE}`)))
    await assertFails(set(ref(anon(), `spectate/${CODE}/view`), view()))
    await assertFails(get(ref(as('stranger'), 'spectate')))
  })
  it('refuses a view that is not the shape: extra fields, a player id for a seat, long text, no room', async () => {
    const db = as('host')
    const at = `spectate/${CODE}/view`
    await assertFails(set(ref(db, at), view({ players: { p1: { role: 'imp' } } })))
    await assertFails(set(ref(db, at), view({ seats: { s0: { name: 'Ann', hand: ['skull'] } } })))
    await assertFails(set(ref(db, at), view({ seats: { p1: { name: 'Ann' } } })))
    await assertFails(set(ref(db, at), view({ seats: { s0: { name: '' } } })))
    await assertFails(set(ref(db, at), view({ order: ['p1'] })))
    await assertFails(set(ref(db, at), view({ turn: 'p1' })))
    await assertFails(set(ref(db, at), view({ v: 2 })))
    await assertFails(set(ref(db, at), view({ game: 'chess' })))
    await assertFails(set(ref(db, at), view({ status: 'x'.repeat(161) })))
    await assertFails(set(ref(db, at), view({ log: ['x'.repeat(161)] })))
    await assertFails(set(ref(db, at), view({ result: { detail: 'no title' } })))
    await assertFails(set(ref(db, at), view({ at: Date.now() + 10 * 60_000 })))
    await assertFails(set(ref(db, at), { v: 1, game: 'skull' }))
    await assertFails(set(ref(db, 'spectate/abc/view'), view()))
    await assertFails(set(ref(db, 'spectate/ZZZZ22/view'), view()))
    await assertFails(set(ref(db, `spectate/${CODE}/other`), 1))
  })
  it('a watcher marks only themselves, and only in a room that exists', async () => {
    await assertSucceeds(set(ref(as('w1'), `spectate/${CODE}/watchers/w1`), Date.now()))
    await assertSucceeds(remove(ref(as('w1'), `spectate/${CODE}/watchers/w1`)))
    await assertFails(set(ref(as('w1'), `spectate/${CODE}/watchers/w2`), Date.now()))
    await assertFails(set(ref(as('w1'), `spectate/${CODE}/watchers/w1`), { name: 'W' }))
    await assertFails(set(ref(as('w1'), 'spectate/ZZZZ22/watchers/w1'), Date.now()))
    await assertFails(set(ref(anon(), `spectate/${CODE}/watchers/w1`), Date.now()))
    // While anything else is in the node. (The last entry can go with the node itself, which any signed-in phone may delete: the room close needs that.)
    await seed(`spectate/${CODE}`, { view: view(), watchers: { w2: 5 } })
    await assertFails(remove(ref(as('w1'), `spectate/${CODE}/watchers/w2`)))
  })
  it('the host clears the view, turns watching off (the whole node goes) and closes the room with it', async () => {
    await seed(`spectate/${CODE}`, { view: view(), watchers: { w1: 5 } })
    await assertSucceeds(set(ref(as('host'), `spectate/${CODE}/view`), null))
    await assertSucceeds(update(ref(as('host'), `games/${CODE}`), { watch: false }))
    await assertSucceeds(remove(ref(as('host'), `spectate/${CODE}`)))
    await seed(`spectate/${CODE}`, { view: view(), watchers: { w1: 5 } })
    await assertSucceeds(update(ref(as('host')), { [`games/${CODE}`]: null, [`talk/${CODE}`]: null, [`openRooms/${CODE}`]: null, [`spectate/${CODE}`]: null }))
  })
  it('open rooms: a started room keeps its entry, marked live', async () => {
    const entry = { game: 'botc', host: 'Ann', players: 5, at: 1 }
    await assertSucceeds(set(ref(as('host'), `openRooms/${CODE}`), { ...entry, live: true }))
    await assertFails(set(ref(as('host'), `openRooms/${CODE}`), { ...entry, live: 'yes' }))
  })
})

describe('leaderboards (verified, boards, banned): only the server writes', () => {
  const row = { id: `${CODE}-abc`, at: 1, res: 'w', rank: 1, others: [{ rating: 1000, rank: 2 }] }
  const tally = { name: 'Ann', rating: 1016, g: 1, w: 1, d: 0, l: 0, streak: 1, best: 1, last: 1 }
  beforeEach(async () => {
    await seed('admins/dev', true)
    await seed(`verified/alice/${CODE}-abc`, row)
    await seed('boards/skull/alice', tally)
  })

  it('a player reads their own verified results, not anyone else’s; an admin reads all', async () => {
    await assertSucceeds(get(ref(as('alice'), `verified/alice/${CODE}-abc`)))
    await assertFails(get(ref(as('bo'), 'verified/alice')))
    await assertFails(get(ref(anon(), 'verified/alice')))
    await assertSucceeds(get(ref(as('dev'), 'verified')))
    await assertFails(get(ref(as('alice'), 'verified')))
  })
  it('nobody writes verified results from a phone, not even their own', async () => {
    await assertFails(set(ref(as('alice'), `verified/alice/${CODE}-new`), row))
    await assertFails(set(ref(as('bo'), `verified/alice/${CODE}-new`), row))
    await assertFails(remove(ref(as('alice'), `verified/alice/${CODE}-abc`)))
    await assertFails(set(ref(as('dev'), `verified/alice/${CODE}-new`), row))
  })
  it('any signed-in phone reads a game’s board and orders it by rating; nobody writes it', async () => {
    await assertSucceeds(get(query(ref(as('bo'), 'boards/skull'), orderByChild('rating'), limitToFirst(10))))
    await assertFails(get(ref(anon(), 'boards/skull')))
    await assertFails(set(ref(as('alice'), 'boards/skull/alice'), { ...tally, rating: 3000 }))
    await assertFails(update(ref(as('alice'), 'boards/skull/alice'), { rating: 3000 }))
    await assertFails(set(ref(as('bo'), 'boards/skull/bo'), tally))
    await assertFails(remove(ref(as('alice'), 'boards/skull/alice')))
  })
  it('the ban list is closed to every phone', async () => {
    await seed('banned/mallory', true)
    await assertFails(get(ref(as('alice'), 'banned/mallory')))
    await assertFails(get(ref(as('dev'), 'banned')))
    await assertFails(set(ref(as('alice'), 'banned/bo'), true))
    await assertFails(set(ref(as('mallory'), 'banned/mallory'), null))
  })
})
