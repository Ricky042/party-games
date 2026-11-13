// Vercel serverless function: counts a finished game toward the leaderboards (docs/spectate-leaderboards-plan.md).
// A phone posts { room, idToken } after the host has stamped the room with its result. The token says who is asking;
// the stamp and the seats' uids are read from the room; the result counts for the caller only. The server is the only
// writer of verified/<uid>/<gameId> and boards/<game>/<uid>, and the player's tally is recomputed from their verified
// rows each time, so a repeated report changes nothing. Plain JS, no dependencies.
import { accessToken, database, serviceAccount, verifyIdToken } from './_lib/google.js'
import { DAILY_CAP, ROOM_RE, cleanName, judge, tally, verifiedToday } from './_lib/board.js'

const SEAT_RE = /^[A-Za-z0-9_-]{1,64}$/

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const { room, idToken } = req.body ?? {}
  if (typeof room !== 'string' || !ROOM_RE.test(room)) return res.status(400).json({ error: 'Missing or bad room' })

  const account = serviceAccount()
  const dbUrl = process.env.VITE_FIREBASE_DATABASE_URL
  if (!account || !dbUrl) return res.status(503).json({ error: 'not configured' })

  try {
    const uid = await verifyIdToken(idToken, process.env.VITE_FIREBASE_API_KEY)
    if (!uid) return res.status(401).json({ error: 'Not signed in' })

    const db = database(dbUrl, await accessToken(account))
    if (await db.get(`banned/${uid}`)) return res.status(403).json({ error: 'Not counted' })

    const [rec, solo] = await Promise.all([db.get(`games/${room}/rec`), db.get(`games/${room}/solo`)])
    const seats = rec?.res && typeof rec.res === 'object' ? Object.keys(rec.res).filter(s => SEAT_RE.test(s)).slice(0, 20) : []
    const looked = await Promise.all(seats.map(async s => [s, await db.get(`games/${room}/players/${s}/uid`), await db.get(`games/${room}/players/${s}/name`)]))
    const uids = Object.fromEntries(looked.map(([s, u]) => [s, u]))
    const names = Object.fromEntries(looked.map(([s, , n]) => [s, n]))

    const verdict = judge(uid, { rec, solo, uids })
    if (!verdict.ok) return res.status(200).json({ counted: false, reason: verdict.reason })

    const rows = (await db.get(`verified/${uid}`)) ?? {}
    const list = Object.entries(rows).map(([id, r]) => ({ ...r, id }))
    const mine = list.filter(r => r.game === verdict.game)
    if (rows[verdict.id]) {
      const t = tally(mine)
      return res.status(200).json({ counted: true, already: true, rating: t.rating, g: t.g })
    }
    if (verifiedToday(list, Date.now()) >= DAILY_CAP) return res.status(429).json({ error: 'Daily limit reached' })

    const others = await Promise.all(verdict.others.map(async o => {
      const rating = await db.get(`boards/${verdict.game}/${o.uid}/rating`)
      return { rating: typeof rating === 'number' ? rating : 1000, rank: o.rank, ...(o.team ? { team: o.team } : {}) }
    }))
    const row = {
      id: verdict.id, at: verdict.at, game: verdict.game, room, res: verdict.res, rank: verdict.rank, others, verifiedAt: Date.now(),
      ...(verdict.variant ? { variant: verdict.variant } : {}),
      ...(verdict.team ? { team: verdict.team } : {}),
    }
    const t = tally([...mine, row])
    await db.patch({
      [`verified/${uid}/${verdict.id}`]: row,
      [`boards/${verdict.game}/${uid}`]: { name: cleanName(names[verdict.seat]), ...t },
    })
    return res.status(200).json({ counted: true, rating: t.rating, g: t.g })
  } catch (err) {
    return res.status(502).json({ error: 'Could not record the result', detail: String(err?.message ?? err) })
  }
}
