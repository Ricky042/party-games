// Vercel serverless function: the DC daily deal (docs/games/dc.md "Solo challenges"). One ranked try a day against the
// Champion, the same deal for everyone.
//   { action: 'start', room, idToken }: claims today's try for this room (verified/<uid>/dcd-YYYYMMDD); asking again
//     for the same room is fine, another room is refused.
//   { action: 'finish', room, idToken }: reads the ended room, checks the deal and the seats, and writes the result
//     onto the start row, the day's table (boards/dcDaily-YYYYMMDD/<uid>) and the Elo against the Champion
//     (boards/dcChampion/<uid>, recomputed from the rows each time; a try started and never finished is a loss once its
//     day is over).
// The server is the only writer of verified/* and boards/*, so the database rules need no change. Plain JS.
import { accessToken, database, serviceAccount, verifyIdToken } from './_lib/google.js'
import { ROOM_RE, cleanName, tally } from './_lib/board.js'
import { CHAMPION_GAME, CHAMPION_RATING, champRanks, championRows, compactKey, dailyRowId, dailyScore, dailySet, dayKey, judgeDaily } from './_lib/daily.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const { action, room, idToken } = req.body ?? {}
  if (action !== 'start' && action !== 'finish') return res.status(400).json({ error: 'Bad action' })
  if (typeof room !== 'string' || !ROOM_RE.test(room)) return res.status(400).json({ error: 'Missing or bad room' })

  const account = serviceAccount()
  const dbUrl = process.env.VITE_FIREBASE_DATABASE_URL
  if (!account || !dbUrl) return res.status(503).json({ error: 'not configured' })

  try {
    const uid = await verifyIdToken(idToken, process.env.VITE_FIREBASE_API_KEY)
    if (!uid) return res.status(401).json({ error: 'Not signed in' })

    const db = database(dbUrl, await accessToken(account))
    if (await db.get(`banned/${uid}`)) return res.status(403).json({ error: 'Not counted' })
    const now = Date.now()

    if (action === 'start') {
      const key = dayKey(now)
      const id = dailyRowId(key)
      const row = await db.get(`verified/${uid}/${id}`)
      if (row && (row.room !== room || row.res)) return res.status(200).json({ ok: false, reason: 'taken', room: row.room, ...(row.res ? { done: true } : {}) })
      if (!row) await db.patch({ [`verified/${uid}/${id}`]: { id, game: CHAMPION_GAME, date: key, set: dailySet(key), room, at: now } })
      return res.status(200).json({ ok: true, key })
    }

    const game = await db.get(`games/${room}`)
    const key = typeof game?.challenge?.id === 'string' ? game.challenge.id : ''
    const rowId = /^\d{4}-\d{2}-\d{2}$/.test(key) ? dailyRowId(key) : ''
    const start = rowId ? await db.get(`verified/${uid}/${rowId}`) : null
    if (start?.res && start.room === room) return res.status(200).json({ counted: true, already: true })
    const verdict = judgeDaily(uid, game, room, start, now)
    if (!verdict.ok) return res.status(200).json({ counted: false, reason: verdict.reason })

    const ranks = champRanks(verdict.res)
    const row = {
      ...start, id: rowId, res: verdict.res, rank: ranks.rank, others: [{ rating: CHAMPION_RATING, rank: ranks.champ }],
      vp: verdict.vp, opp: verdict.opp, verifiedAt: now,
    }
    const all = (await db.get(`verified/${uid}`)) ?? {}
    const rows = Object.entries(all).map(([id, r]) => ({ ...r, id })).filter(r => r.game === CHAMPION_GAME && r.id !== rowId)
    const t = tally(championRows([...rows, row], dayKey(now)))
    const name = cleanName(verdict.name)
    await db.patch({
      [`verified/${uid}/${rowId}`]: row,
      [`boards/${CHAMPION_GAME}/${uid}`]: { name, ...t },
      [`boards/dcDaily-${compactKey(verdict.key)}/${uid}`]: { name, rating: dailyScore(verdict.res, verdict.vp, verdict.opp), res: verdict.res, vp: verdict.vp, opp: verdict.opp, set: verdict.set, at: now },
    })
    return res.status(200).json({ counted: true, rating: t.rating, g: t.g })
  } catch (err) {
    return res.status(502).json({ error: 'Could not record the result', detail: String(err?.message ?? err) })
  }
}
