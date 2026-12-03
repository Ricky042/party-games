// The DC daily deal's rules, in plain JS so the function needs no build step. A port of src/utils/board/daily.ts:
// src/utils/board/daily.server.test.ts checks the two agree, so change both together. Pure: api/daily.js does the I/O.

export const DAILY_TZ = 'Australia/Sydney'
export const CHAMPION_RATING = 1500
export const CHAMPION_GAME = 'dcChampion'

let DAY_FMT = null
try { DAY_FMT = new Intl.DateTimeFormat('en-CA', { timeZone: DAILY_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }) } catch { DAY_FMT = null }

export function dayKey(nowMs) {
  const d = new Date(nowMs)
  if (DAY_FMT) {
    const parts = Object.fromEntries(DAY_FMT.formatToParts(d).map(p => [p.type, p.value]))
    return `${parts.year}-${parts.month}-${parts.day}`
  }
  return new Date(nowMs + 11 * 3_600_000).toISOString().slice(0, 10)
}

export const compactKey = k => k.replace(/-/g, '')

export function prevKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) - 86_400_000).toISOString().slice(0, 10)
}

const dayIndex = key => {
  const [y, m, d] = key.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

export function dailySet(key) {
  return dayIndex(key) % 2 === 0 ? 'wol' : 'base'
}

function fnv1a32(text) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

export function dailySeed(key, set) {
  return fnv1a32(`dc-daily|${key}|${set}`) | 0
}

export function dailyScore(res, vp, opp) {
  const margin = Math.max(-499, Math.min(499, Math.round(vp - opp)))
  return (res === 'w' ? 2 : res === 'd' ? 1 : 0) * 1000 + margin + 500
}

export function champRanks(res) {
  return res === 'w' ? { rank: 1, champ: 2 } : res === 'd' ? { rank: 1, champ: 1 } : { rank: 2, champ: 1 }
}

export function championRows(rows, today) {
  const out = []
  for (const r of rows) {
    if (r.game !== CHAMPION_GAME) continue
    if (r.res && typeof r.rank === 'number' && r.others) out.push({ id: r.id, at: r.at, res: r.res, rank: r.rank, others: r.others })
    else if (r.date < today) out.push({ id: r.id, at: r.at, res: 'l', rank: 2, others: [{ rating: CHAMPION_RATING, rank: 1 }] })
  }
  return out
}

/** The verified row's id for a day. */
export const dailyRowId = key => `dcd-${compactKey(key)}`

const KEY_RE = /^\d{4}-\d{2}-\d{2}$/
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v)
const list = v => (Array.isArray(v) ? v : isObj(v) ? Object.values(v) : [])

/**
 * Whether the caller's finished day's deal in this room counts, from the room as read (`games/<room>`), the caller's
 * start row for the challenge's day (or null), and the time. Returns `{ ok: true, key, seat, res, vp, opp, name }` or
 * `{ ok: false, reason }`. The engine can't be replayed here: it checks the deal (set, seed, options), the seats and
 * the start, and takes the result from the room.
 */
export function judgeDaily(callerUid, room, roomCode, start, nowMs = Date.now()) {
  if (!isObj(room)) return { ok: false, reason: 'no room' }
  if (!room.rec || typeof room.rec.id !== 'string' || !room.rec.id) return { ok: false, reason: 'no result stamped' }
  if (room.solo === true) return { ok: false, reason: 'solo room' }
  if (room.gameType !== 'dc') return { ok: false, reason: 'not dc' }
  if (room.phase !== 'ended') return { ok: false, reason: 'not ended' }
  const c = room.challenge
  if (!isObj(c) || c.kind !== 'daily') return { ok: false, reason: 'not the daily deal' }
  if (c.ranked !== true) return { ok: false, reason: 'not ranked' }
  const today = dayKey(nowMs)
  if (typeof c.id !== 'string' || !KEY_RE.test(c.id) || (c.id !== today && c.id !== prevKey(today))) return { ok: false, reason: 'not today' }
  const set = dailySet(c.id)
  if (c.set !== set) return { ok: false, reason: 'wrong set' }
  if (c.seed !== dailySeed(c.id, set)) return { ok: false, reason: 'wrong deal' }
  if (set === 'wol' ? room.wol !== true : (room.wol || room.bn || room.set)) return { ok: false, reason: 'wrong set' }
  if (set === 'wol' && (room.bn || room.set)) return { ok: false, reason: 'wrong set' }
  if (room.draft || room.champHints || room.champGrades) return { ok: false, reason: 'options on' }
  const seats = list(room.seatOrder).filter(s => typeof s === 'string')
  const players = isObj(room.players) ? room.players : {}
  if (seats.length !== 2 || seats.some(s => !isObj(players[s]))) return { ok: false, reason: 'not two seats' }
  const mine = seats.filter(s => !players[s].bot && players[s].uid === callerUid)
  const bots = seats.filter(s => players[s].bot)
  if (mine.length !== 1) return { ok: false, reason: 'not seated' }
  if (bots.length !== 1 || players[bots[0]].bot !== 'champion') return { ok: false, reason: 'not the Champion' }
  if (!isObj(start) || start.date !== c.id) return { ok: false, reason: 'not started' }
  if (start.room !== roomCode) return { ok: false, reason: 'started in another room' }
  if (start.res) return { ok: false, reason: 'already counted' }
  const seat = mine[0]
  const winners = list(room.winners)
  const scores = list(room.scores).filter(isObj)
  const res = winners.includes(seat) ? (winners.includes(bots[0]) ? 'd' : 'w') : 'l'
  const num = v => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0)
  const vp = num(scores.find(s => s.pid === seat)?.vp)
  const opp = num(scores.find(s => s.pid === bots[0])?.vp)
  return { ok: true, key: c.id, set, seat, res, vp, opp, name: players[seat].name }
}
