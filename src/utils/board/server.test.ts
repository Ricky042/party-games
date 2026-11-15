// The server's copy of the rules (api/_lib/board.js) must agree with the app's (elo.ts, tally.ts), and the endpoint
// (api/board.js) must count a stamped result once, for the caller only. The database and Google are faked.
import { generateKeyPairSync } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { eloDelta, ranksFromRes } from './elo'
import type { EloEntry } from './elo'
import { tally } from './tally'
import type { VerifiedRow } from './tally'
// @ts-expect-error: plain JS on purpose (the function has no build step)
import * as server from '../../../api/_lib/board.js'
// @ts-expect-error: plain JS on purpose
import handler from '../../../api/board.js'

describe('the server rules agree with the app', () => {
  it('eloDelta matches on a spread of games', () => {
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 300; i++) {
      const n = 2 + Math.floor(rnd() * 5)
      const teams = rnd() < 0.4
      const all: EloEntry[] = Array.from({ length: n }, (_, k) => ({
        id: `p${k}`, rating: 800 + Math.floor(rnd() * 600), games: Math.floor(rnd() * 60), rank: 1 + Math.floor(rnd() * 3),
        team: teams ? (k % 2 ? 'A' : 'B') : undefined,
      }))
      for (const me of all) expect(server.eloDelta(me, all)).toBe(eloDelta(me, all))
    }
  })
  it('tally matches, including a replayed row and the order given', () => {
    const rows: VerifiedRow[] = [
      { id: 'r2', at: 2, res: 'l', rank: 2, others: [{ rating: 1100, rank: 1 }] },
      { id: 'r1', at: 1, res: 'w', rank: 1, others: [{ rating: 1000, rank: 2 }, { rating: 900, rank: 2 }] },
      { id: 'r3', at: 3, res: 'd', rank: 1, team: 'X', others: [{ rating: 1000, rank: 1, team: 'Y' }] },
      { id: 'r1', at: 1, res: 'w', rank: 1, others: [] },
    ]
    expect(server.tally(rows)).toEqual(tally(rows))
  })
  it('ranksFromRes matches', () => {
    const res = { a: 'w', b: 'l', c: 'l', d: 'd' } as const
    expect(server.ranksFromRes(res, { b: 4 })).toEqual(ranksFromRes(res, { b: 4 }))
  })
})

const ROOM = 'K7QM2X'
const rec = (over: object = {}) => ({ id: `${ROOM}-abc`, at: 1_700_000_000_000, game: 'skull', res: { s1: 'w', s2: 'l' }, ...over })
const seated = { s1: 'alice', s2: 'bo' }

describe('judge: who a stamped result counts for', () => {
  const j = (uid: string, room: object) => server.judge(uid, room, 1_800_000_000_000)
  it('counts it for a seated player, with the field and their rank', () => {
    const v = j('alice', { rec: rec(), uids: seated })
    expect(v).toMatchObject({ ok: true, seat: 's1', res: 'w', rank: 1, game: 'skull' })
    expect(v.others).toEqual([{ seat: 's2', uid: 'bo', rank: 2, team: undefined }])
  })
  it('refuses a stranger, a solo room, an unrated game, a lone human and a missing stamp', () => {
    expect(j('mallory', { rec: rec(), uids: seated })).toMatchObject({ ok: false, reason: 'not seated' })
    expect(j('alice', { rec: rec(), solo: true, uids: seated })).toMatchObject({ ok: false, reason: 'solo room' })
    expect(j('alice', { rec: rec({ game: 'twoRooms' }), uids: seated })).toMatchObject({ ok: false })
    expect(j('alice', { rec: rec(), uids: { s1: 'alice' } })).toMatchObject({ ok: false, reason: 'fewer than two players' })
    expect(j('alice', { rec: rec(), uids: { s1: 'alice', s2: 'alice' } })).toMatchObject({ ok: false, reason: 'seated twice' })
    expect(j('alice', { uids: seated })).toMatchObject({ ok: false })
    expect(j('alice', { rec: rec({ res: { s1: 'x', s2: 'l' } }), uids: seated })).toMatchObject({ ok: false, reason: 'bad result' })
  })
  it('never dates a result in the future', () => {
    expect(j('alice', { rec: rec({ at: 9e15 }), uids: seated }).at).toBe(1_800_000_000_000)
  })
})

describe('POST /api/board', () => {
  let db: Record<string, unknown>
  let writes: Record<string, unknown>[]
  const get = (path: string) => path.split('/').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), db) ?? null

  const saved = { url: process.env.VITE_FIREBASE_DATABASE_URL as string, key: process.env.VITE_FIREBASE_API_KEY as string }
  beforeEach(() => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } })
    process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ client_email: 'svc@x.iam', private_key: privateKey })
    process.env.VITE_FIREBASE_DATABASE_URL = 'https://db.test'
    process.env.VITE_FIREBASE_API_KEY = 'key'
    writes = []
    db = {
      games: { [ROOM]: { rec: rec(), players: { s1: { uid: 'alice', name: '  Alice the Brave and Very Long  ' }, s2: { uid: 'bo', name: 'Bo' } } } },
      boards: { skull: { bo: { rating: 1200 } } },
    }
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
    vi.unstubAllGlobals(); delete process.env.FIREBASE_SERVICE_ACCOUNT
    // process.env is shared by every suite on the runner: put back what the placeholder project set, or src/firebase.ts breaks elsewhere
    process.env.VITE_FIREBASE_DATABASE_URL = saved.url; process.env.VITE_FIREBASE_API_KEY = saved.key
  })

  const call = async (body: object, method = 'POST') => {
    const out: { status: number; body: Record<string, unknown> } = { status: 0, body: {} }
    const res = { status: (s: number) => { out.status = s; return res }, json: (b: Record<string, unknown>) => { out.body = b; return res } }
    await handler({ method, body }, res)
    return out
  }
  const token = (uid: string) => `${uid}|${'x'.repeat(30)}`

  it('says "not configured" until the key exists', async () => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT
    expect((await call({ room: ROOM, idToken: token('alice') })).status).toBe(503)
  })
  it('refuses a bad method, a bad room and a bad token', async () => {
    expect((await call({}, 'GET')).status).toBe(405)
    expect((await call({ room: 'abc', idToken: token('alice') })).status).toBe(400)
    expect((await call({ room: ROOM, idToken: 'not-a-real-token-at-all-nope' })).status).toBe(401)
    expect(writes).toEqual([])
  })
  it('counts the result for the caller only: name cut to 20, opponent rating used, one board entry', async () => {
    const out = await call({ room: ROOM, idToken: token('alice') })
    expect(out).toMatchObject({ status: 200, body: { counted: true, g: 1 } })
    const me = { id: 'a', rating: 1000, games: 0, rank: 1 }
    expect(out.body.rating).toBe(1000 + eloDelta(me, [me, { id: 'b', rating: 1200, games: 0, rank: 2 }]))
    expect(writes).toHaveLength(1)
    expect(Object.keys(writes[0]).sort()).toEqual([`boards/skull/alice`, `verified/alice/${ROOM}-abc`])
    expect((get('boards/skull/alice') as { name: string }).name).toBe('Alice the Brave and')
    expect(get('boards/skull/bo')).toEqual({ rating: 1200 }) // the opponent's board is untouched
  })
  it('a repeated report changes nothing', async () => {
    const first = await call({ room: ROOM, idToken: token('alice') })
    const again = await call({ room: ROOM, idToken: token('alice') })
    expect(again.body).toMatchObject({ counted: true, already: true, rating: first.body.rating, g: 1 })
    expect(writes).toHaveLength(1)
  })
  it('does not count a stranger, a banned player, a solo room or a room with no stamp', async () => {
    expect((await call({ room: ROOM, idToken: token('mallory') })).body).toMatchObject({ counted: false, reason: 'not seated' })
    db.banned = { alice: true }
    expect((await call({ room: ROOM, idToken: token('alice') })).status).toBe(403)
    db.banned = {}
    ;(db.games as Record<string, Record<string, unknown>>)[ROOM].solo = true
    expect((await call({ room: ROOM, idToken: token('alice') })).body).toMatchObject({ counted: false, reason: 'solo room' })
    delete (db.games as Record<string, Record<string, unknown>>)[ROOM].solo
    expect((await call({ room: 'ZZZZ22', idToken: token('alice') })).body).toMatchObject({ counted: false })
    expect(writes).toEqual([])
  })
  it('stops at the daily cap', async () => {
    const rows: Record<string, unknown> = {}
    for (let i = 0; i < 60; i++) rows[`AAAAAA-${i}`] = { at: i, game: 'harmonies', verifiedAt: Date.now(), res: 'w', rank: 1, others: [] }
    db.verified = { alice: rows }
    expect((await call({ room: ROOM, idToken: token('alice') })).status).toBe(429)
  })
})
