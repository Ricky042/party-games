// The server's copy of the daily deal's rules (api/_lib/daily.js) must agree with the app's (daily.ts), and the endpoint
// (api/daily.js) must claim one try a day and count a finished one once, for the caller only. The database and Google
// are faked.
import { generateKeyPairSync } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as app from './daily'
// @ts-expect-error: plain JS on purpose (the function has no build step)
import * as server from '../../../api/_lib/daily.js'
// @ts-expect-error: plain JS on purpose
import handler from '../../../api/daily.js'

describe('the server rules agree with the app', () => {
  it('on 200 days and scores', () => {
    let seed = 11
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 200; i++) {
      const at = Date.parse('2025-01-01T00:00:00Z') + Math.floor(rnd() * 900) * 86_400_000 + Math.floor(rnd() * 86_400_000)
      const key = app.dayKey(at)
      expect(server.dayKey(at)).toBe(key)
      expect(server.prevKey(key)).toBe(app.prevKey(key))
      expect(server.dailySet(key)).toBe(app.dailySet(key))
      for (const set of ['base', 'wol'] as const) expect(server.dailySeed(key, set)).toBe(app.dailySeed(key, set))
      const res = (['w', 'd', 'l'] as const)[Math.floor(rnd() * 3)]
      const vp = Math.floor(rnd() * 80), opp = Math.floor(rnd() * 80)
      expect(server.dailyScore(res, vp, opp)).toBe(app.dailyScore(res, vp, opp))
      expect(server.champRanks(res)).toEqual(app.champRanks(res))
    }
  })
  it('championRows agree', () => {
    const rows: app.DailyRow[] = [
      { id: 'dcd-20261201', game: 'dcChampion', date: '2026-12-01', set: 'base', room: 'ABCDEF', at: 1, res: 'w', rank: 1, others: [{ rating: 1500, rank: 2 }] },
      { id: 'dcd-20261202', game: 'dcChampion', date: '2026-12-02', set: 'wol', room: 'ABCDEF', at: 2 },
      { id: 'dcd-20261203', game: 'dcChampion', date: '2026-12-03', set: 'base', room: 'ABCDEF', at: 3 },
    ]
    expect(server.championRows(rows, '2026-12-03')).toEqual(app.championRows(rows, '2026-12-03'))
  })
})

const ROOM = 'K7QM2X'
const NOW = Date.parse('2026-12-03T05:00:00Z') // Thursday 3 December in Sydney
const KEY = '2026-12-03'
const SET = app.dailySet(KEY)

function room(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    gameType: 'dc', phase: 'ended', rec: { id: `${ROOM}-abc`, at: NOW },
    ...(SET === 'wol' ? { wol: true } : {}),
    challenge: { kind: 'daily', id: KEY, set: SET, level: 'champion', seed: app.dailySeed(KEY, SET), ranked: true },
    seatOrder: ['p0', 'champ'],
    players: { p0: { name: 'Alice', uid: 'alice' }, champ: { name: 'The Champion', bot: 'champion' } },
    winners: ['p0'], scores: [{ pid: 'p0', vp: 34 }, { pid: 'champ', vp: 27 }],
    ...over,
  }
}
const start = (over: Record<string, unknown> = {}) => ({ id: 'dcd-20261203', game: 'dcChampion', date: KEY, set: SET, room: ROOM, at: NOW - 3_600_000, ...over })

describe('judgeDaily', () => {
  const j = (r: Record<string, unknown>, s: unknown = start(), uid = 'alice', at = NOW) => server.judgeDaily(uid, r, ROOM, s, at)
  it('accepts a win, a draw and a loss', () => {
    expect(j(room())).toMatchObject({ ok: true, res: 'w', vp: 34, opp: 27, key: KEY, set: SET, seat: 'p0', name: 'Alice' })
    expect(j(room({ winners: ['p0', 'champ'] }))).toMatchObject({ ok: true, res: 'd' })
    expect(j(room({ winners: ['champ'] }))).toMatchObject({ ok: true, res: 'l' })
    // finished after midnight: yesterday's deal still counts
    expect(j(room(), start(), 'alice', NOW + 86_400_000)).toMatchObject({ ok: true })
  })
  it('refuses everything else', () => {
    const c = (o: Record<string, unknown>) => ({ ...(room().challenge as object), ...o })
    const cases: [string, unknown][] = [
      ['solo room', j(room({ solo: true }))],
      ['not ended', j(room({ phase: 'playing' }))],
      ['no stamp', j(room({ rec: null }))],
      ['not daily', j(room({ challenge: c({ kind: 'ladder' }) }))],
      ['not ranked', j(room({ challenge: c({ ranked: null }) }))],
      ['wrong seed', j(room({ challenge: c({ seed: 12345 }) }))],
      ['wrong set', j(room({ challenge: c({ set: SET === 'wol' ? 'base' : 'wol' }) }))],
      ['room set flags', j(room(SET === 'wol' ? { wol: null } : { wol: true }))],
      ['hints on', j(room({ champHints: true }))],
      ['grades on', j(room({ champGrades: true }))],
      ['draft on', j(room({ draft: true }))],
      ['bn on', j(room({ bn: true }))],
      ['two humans', j(room({ players: { p0: { name: 'Alice', uid: 'alice' }, champ: { name: 'Bo', uid: 'bo' } } }))],
      ['three seats', j(room({ seatOrder: ['p0', 'champ', 'x'], players: { ...(room().players as object), x: { name: 'X', bot: 'easy' } } }))],
      ['bot not champion', j(room({ players: { p0: { name: 'Alice', uid: 'alice' }, champ: { name: 'Master', bot: 'master' } } }))],
      ['caller not seated', j(room(), start(), 'mallory')],
      ['no start row', j(room(), null)],
      ['start in another room', j(room(), start({ room: 'ZZZZ22' }))],
      ['start for another day', j(room(), start({ date: '2026-12-02' }))],
      ['older than yesterday', j(room(), start(), 'alice', NOW + 2 * 86_400_000)],
      ['already counted', j(room(), start({ res: 'w' }))],
    ]
    for (const [what, v] of cases) expect(v, what).toMatchObject({ ok: false })
  })
})

describe('POST /api/daily', () => {
  let db: Record<string, unknown>
  let writes: Record<string, unknown>[]
  const get = (path: string) => path.split('/').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), db) ?? null
  const saved = { url: process.env.VITE_FIREBASE_DATABASE_URL as string, key: process.env.VITE_FIREBASE_API_KEY as string }
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } })
    process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ client_email: 'svc@x.iam', private_key: privateKey })
    process.env.VITE_FIREBASE_DATABASE_URL = 'https://db.test'
    process.env.VITE_FIREBASE_API_KEY = 'key'
    writes = []
    db = { games: { [ROOM]: room({ phase: 'playing', winners: null, scores: null }) } }
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const u = String(url)
      const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body })
      if (u.startsWith('https://oauth2.googleapis.com')) return ok({ access_token: 't', expires_in: 3600 })
      if (u.startsWith('https://identitytoolkit.googleapis.com')) {
        const token = JSON.parse(String(init?.body)).idToken as string
        return token.includes('|') ? ok({ users: [{ localId: token.split('|')[0] }] }) : { ok: false, status: 400, json: async () => ({}) }
      }
      if (init?.method === 'PATCH') {
        const updates = JSON.parse(String(init.body)) as Record<string, unknown>
        writes.push(updates)
        for (const [p, v] of Object.entries(updates)) {
          const keys = p.split('/')
          let o = db as Record<string, Record<string, unknown>>
          for (const k of keys.slice(0, -1)) o = (o[k] ??= {}) as Record<string, Record<string, unknown>>
          o[keys[keys.length - 1]] = v as never
        }
        return ok(null)
      }
      return ok(get(u.replace('https://db.test/', '').replace(/\.json$/, '')))
    }))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals(); delete process.env.FIREBASE_SERVICE_ACCOUNT
    process.env.VITE_FIREBASE_DATABASE_URL = saved.url; process.env.VITE_FIREBASE_API_KEY = saved.key
  })

  const call = async (body: object, method = 'POST') => {
    const out: { status: number; body: Record<string, unknown> } = { status: 0, body: {} }
    const res = { status: (s: number) => { out.status = s; return res }, json: (b: Record<string, unknown>) => { out.body = b; return res } }
    await handler({ method, body }, res)
    return out
  }
  const token = (uid: string) => `${uid}|${'x'.repeat(30)}`
  const end = (over: Record<string, unknown> = {}) => { (db.games as Record<string, unknown>)[ROOM] = room(over) }

  it('refuses a bad method, action, room and token', async () => {
    expect((await call({}, 'GET')).status).toBe(405)
    expect((await call({ action: 'nope', room: ROOM, idToken: token('alice') })).status).toBe(400)
    expect((await call({ action: 'start', room: 'abc', idToken: token('alice') })).status).toBe(400)
    expect((await call({ action: 'start', room: ROOM, idToken: 'not-a-real-token-at-all-nope' })).status).toBe(401)
    expect(writes).toEqual([])
  })
  it('claims today once: the same room again is fine, another room is refused', async () => {
    expect((await call({ action: 'start', room: ROOM, idToken: token('alice') })).body).toEqual({ ok: true, key: KEY })
    expect(writes).toHaveLength(1)
    expect(get('verified/alice/dcd-20261203')).toMatchObject({ game: 'dcChampion', date: KEY, set: SET, room: ROOM, at: NOW })
    expect((await call({ action: 'start', room: ROOM, idToken: token('alice') })).body).toMatchObject({ ok: true })
    expect((await call({ action: 'start', room: 'ZZZZ22', idToken: token('alice') })).body).toMatchObject({ ok: false, reason: 'taken', room: ROOM })
    expect(writes).toHaveLength(1)
  })
  it('counts a finished deal once: the row, the day’s table and the Elo against the Champion', async () => {
    await call({ action: 'start', room: ROOM, idToken: token('alice') })
    end()
    const out = await call({ action: 'finish', room: ROOM, idToken: token('alice') })
    expect(out.body).toMatchObject({ counted: true, g: 1 })
    expect(out.body.rating as number).toBeGreaterThan(1000)
    expect(writes).toHaveLength(2)
    expect(Object.keys(writes[1]).sort()).toEqual(['boards/dcChampion/alice', 'boards/dcDaily-20261203/alice', 'verified/alice/dcd-20261203'])
    expect(get('boards/dcDaily-20261203/alice')).toEqual({ name: 'Alice', rating: app.dailyScore('w', 34, 27), res: 'w', vp: 34, opp: 27, set: SET, at: NOW })
    expect(get('verified/alice/dcd-20261203')).toMatchObject({ res: 'w', rank: 1, others: [{ rating: 1500, rank: 2 }], vp: 34, opp: 27 })
    const again = await call({ action: 'finish', room: ROOM, idToken: token('alice') })
    expect(again.body).toMatchObject({ counted: true, already: true })
    expect(writes).toHaveLength(2)
    // and today's try is spent
    expect((await call({ action: 'start', room: ROOM, idToken: token('alice') })).body).toMatchObject({ ok: false, reason: 'taken', room: ROOM, done: true })
  })
  it('counts yesterday’s unfinished start as a loss on the next report', async () => {
    db.verified = { alice: { 'dcd-20261202': { id: 'dcd-20261202', game: 'dcChampion', date: '2026-12-02', set: app.dailySet('2026-12-02'), room: 'ZZZZ22', at: NOW - 86_400_000 } } }
    await call({ action: 'start', room: ROOM, idToken: token('alice') })
    end()
    const out = await call({ action: 'finish', room: ROOM, idToken: token('alice') })
    expect(out.body).toMatchObject({ counted: true, g: 2 })
    expect(get('boards/dcChampion/alice')).toMatchObject({ g: 2, w: 1, l: 1 })
  })
  it('does not count without a start, for a stranger, or an unranked room', async () => {
    end()
    expect((await call({ action: 'finish', room: ROOM, idToken: token('alice') })).body).toMatchObject({ counted: false, reason: 'not started' })
    await call({ action: 'start', room: ROOM, idToken: token('alice') })
    expect((await call({ action: 'finish', room: ROOM, idToken: token('mallory') })).body).toMatchObject({ counted: false })
    end({ challenge: { ...(room().challenge as object), ranked: null } })
    expect((await call({ action: 'finish', room: ROOM, idToken: token('alice') })).body).toMatchObject({ counted: false, reason: 'not ranked' })
    expect(writes).toHaveLength(1)
  })
})
