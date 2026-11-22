// The leaderboard's rules, in plain JS so the function needs no build step. A port of src/utils/board/{elo,tally}.ts:
// src/utils/board/server.test.ts checks the two agree, so change both together. Pure: api/board.js does the I/O.

export const START_RATING = 1000
const K_NEW = 32
const K_SETTLED = 16
const SETTLE_AFTER = 30
export const DAILY_CAP = 60

/** The games that are rated (Two Rooms has no result in its state). */
export const RATED_GAMES = new Set(['botc', 'fakeArtist', 'skull', 'whatOnEarth', 'spyfall', 'harmonies', 'duel', 'dc', 'dcRework', 'dcOrigins', 'lotr', 'wingspan', 'tend', 'heat'])
export const ROOM_RE = /^[A-HJ-NP-Z2-9]{6}$/
export const REC_ID_RE = /^[A-HJ-NP-Z2-9]{6}-[a-z0-9]{1,12}$/

const kFactor = games => (games >= SETTLE_AFTER ? K_SETTLED : K_NEW)
const expected = (rating, opp) => 1 / (1 + Math.pow(10, (opp - rating) / 400))
const scoreOf = (mine, theirs) => (mine < theirs ? 1 : mine === theirs ? 0.5 : 0)

function matchesFor(me, all) {
  if (!me.team) return all.filter(o => o !== me).map(o => ({ rating: o.rating, rank: o.rank }))
  const sides = new Map()
  for (const o of all) if (o.team && o.team !== me.team) sides.set(o.team, [...(sides.get(o.team) ?? []), o])
  return [...sides.values()].map(members => ({
    rating: members.reduce((s, m) => s + m.rating, 0) / members.length,
    rank: Math.min(...members.map(m => m.rank)),
  }))
}

export function eloDelta(me, all) {
  const games = matchesFor(me, all)
  if (!games.length) return 0
  const side = me.team ? all.filter(o => o.team === me.team) : [me]
  const mine = side.reduce((s, m) => s + m.rating, 0) / side.length
  const sum = games.reduce((s, o) => s + (scoreOf(me.rank, o.rank) - expected(mine, o.rating)), 0)
  return Math.round(kFactor(me.games) * (sum / games.length))
}

export function ranksFromRes(res, rk) {
  const out = {}
  for (const [id, r] of Object.entries(res)) out[id] = r === 'l' ? Math.max(2, rk?.[id] ?? 2) : 1
  return out
}

export const EMPTY_TALLY = { rating: START_RATING, g: 0, w: 0, d: 0, l: 0, streak: 0, best: 0, last: 0 }

export function applyRow(t, row) {
  const me = { id: 'me', rating: t.rating, games: t.g, rank: row.rank, team: row.team }
  const field = row.others.map((o, i) => ({ id: `o${i}`, rating: o.rating, games: 0, rank: o.rank, team: o.team }))
  const delta = eloDelta(me, [me, ...field])
  const streak = row.res === 'w' ? t.streak + 1 : 0
  return {
    rating: t.rating + delta,
    g: t.g + 1,
    w: t.w + (row.res === 'w' ? 1 : 0),
    d: t.d + (row.res === 'd' ? 1 : 0),
    l: t.l + (row.res === 'l' ? 1 : 0),
    streak,
    best: Math.max(t.best, streak),
    last: Math.max(t.last, row.at),
  }
}

export function tally(rows) {
  const sorted = [...rows].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const seen = new Set()
  let t = EMPTY_TALLY
  for (const row of sorted) {
    if (seen.has(row.id)) continue
    seen.add(row.id)
    t = applyRow(t, row)
  }
  return t
}

const isStr = (v, max) => typeof v === 'string' && v.length >= 1 && v.length <= max

/**
 * Whether this caller's result in the room counts, from what the server read. `room` is `{ rec, solo, uids }` where
 * `uids` maps each stamped seat to the uid seated there (absent for a bot or an old client). Returns
 * `{ ok: true, seat, res, rank, team, others: [{ seat, uid, rank, team }], game, variant }` or `{ ok: false, reason }`.
 */
export function judge(callerUid, room, nowMs = Date.now()) {
  const rec = room?.rec
  if (!rec || !REC_ID_RE.test(String(rec.id)) || typeof rec.at !== 'number') return { ok: false, reason: 'no result stamped' }
  if (room.solo === true) return { ok: false, reason: 'solo room' }
  if (!RATED_GAMES.has(rec.game)) return { ok: false, reason: 'game is not rated' }
  const res = rec.res
  if (!res || typeof res !== 'object') return { ok: false, reason: 'no result stamped' }
  const seats = Object.keys(res)
  if (seats.length < 2 || seats.length > 20 || seats.some(s => !['w', 'l', 'd'].includes(res[s]))) return { ok: false, reason: 'bad result' }

  const uids = room.uids ?? {}
  const humans = seats.filter(s => isStr(uids[s], 128))
  const mine = humans.filter(s => uids[s] === callerUid)
  if (mine.length !== 1) return { ok: false, reason: mine.length ? 'seated twice' : 'not seated' }
  if (new Set(humans.map(s => uids[s])).size < 2) return { ok: false, reason: 'fewer than two players' }

  const ranks = ranksFromRes(res, rec.rk)
  const sd = rec.sd && typeof rec.sd === 'object' ? rec.sd : null
  const teamOf = s => (sd && typeof sd[s] === 'string' ? sd[s] : undefined)
  const seat = mine[0]
  const others = humans.filter(s => s !== seat).map(s => ({ seat: s, uid: uids[s], rank: ranks[s], team: teamOf(s) }))
  const at = Math.min(rec.at, nowMs)
  return {
    ok: true, seat, at, id: rec.id, game: rec.game, variant: typeof rec.variant === 'string' ? rec.variant.slice(0, 32) : undefined,
    res: res[seat], rank: ranks[seat], team: teamOf(seat), others,
  }
}

/** A name safe to show on a board: trimmed, 20 characters, never empty. */
export const cleanName = n => (typeof n === 'string' && n.trim().slice(0, 20).trim() ? n.trim().slice(0, 20).trim() : '?')

/** Rows written in the last 24 hours, for the daily cap. */
export const verifiedToday = (rows, nowMs) => rows.filter(r => typeof r.verifiedAt === 'number' && nowMs - r.verifiedAt < 86_400_000).length
