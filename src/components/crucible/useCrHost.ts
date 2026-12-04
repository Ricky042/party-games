// The host's phone (or solo test mode) runs Crucible's shared steps through crHostStep: picks for bots, away seats and
// anyone out of time on the pick clock, resolves each draft round, and plays bot and away seats' turns one move at a time.
// Reads the room through a ref; one step at a time (busy guard), about half a second apart so a bot's turn can be
// watched. A player this phone has seen disconnected for AWAY_GRACE is stood in for. When this phone sleeps nothing moves
// until it wakes (the host runs the clocks).
import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../../hooks/useGame'
import { crHostStep } from '../../utils/crucible/crucibleLogic'

type GameHook = ReturnType<typeof useGame>

export const CR_AWAY_GRACE = 20_000
export const CR_STEP_MS = 500

export function useCrHostSteps(game: GameHook, on: boolean) {
  const st = game.crucibleGameState
  const ref = useRef(st)
  ref.current = st
  const busy = useRef(false)
  // pid → when this phone first saw them disconnected (never in Firebase)
  const goneSince = useRef(new Map<string, number>())
  const [tick, setTick] = useState(0)
  // wake when someone's grace runs out, or when the pick clock does
  useEffect(() => {
    if (!on || !st) return
    const gone = goneSince.current
    const now = Date.now()
    for (const p of Object.values(st.players)) {
      if (p.connected === false && p.id !== game.myPlayerId && !p.bot) { if (!gone.has(p.id)) gone.set(p.id, now) } else gone.delete(p.id)
    }
    const pending = [...gone.values()].map(t => t + CR_AWAY_GRACE - now).filter(ms => ms > 0)
    if (st.phase === 'draft' && st.pickEndsAt > now) pending.push(st.pickEndsAt - now)
    if (!pending.length) return
    const t = setTimeout(() => setTick(n => n + 1), Math.min(...pending) + 50)
    return () => clearTimeout(t)
  }, [st, on, tick, game.myPlayerId])
  useEffect(() => {
    const away = () => new Set([...goneSince.current].filter(([, t]) => Date.now() - t >= CR_AWAY_GRACE).map(([id]) => id))
    if (!on || !st || busy.current || !crHostStep(st, away(), Date.now())) return
    busy.current = true
    let fired = false
    const t = setTimeout(() => {
      fired = true
      const now = ref.current
      if (!now || !crHostStep(now, away(), Date.now())) { busy.current = false; return }
      game.crUpdate(s => crHostStep(s, away(), Date.now())).catch(() => {}).finally(() => { busy.current = false; setTick(n => n + 1) })
    }, CR_STEP_MS)
    return () => { if (!fired) { clearTimeout(t); busy.current = false } }
  }, [st, on, tick, game])
}
