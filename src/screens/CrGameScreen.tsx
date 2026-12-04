// Crucible after the lobby: the Draft, the Brew and the end (docs/games/crucible.md). Moves are the pure ones in
// utils/crucible/crucibleLogic.ts, sent as CrMove through game.crMove; the host's phone (or solo test mode) takes the
// shared steps (bots, away seats, the pick clock, resolving each draft round) through useCrHostSteps.
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import type { CrState } from '../types/crucible'
import { ConfirmRoomExit } from '../components/shared'
import { crPlayAgain } from '../utils/crucible/crRoom'
import { useCrHostSteps } from '../components/crucible/useCrHost'
import { CR, ROOM } from '../components/crucible/crLook'
import { Draft } from '../components/crucible/Draft'
import { Brew } from '../components/crucible/Brew'
import type { BrewSheet } from '../components/crucible/Brew'
import { Over } from '../components/crucible/Over'
import { CardSheet, MenuSheet } from '../components/crucible/Chrome'
import '../components/crucible/crucible.css'

type GameHook = ReturnType<typeof useGame>

/** What the lab opens straight away. */
export interface CrLabOpen { sheet?: BrewSheet; toss?: boolean }

/** The new log lines since `prev` (the log keeps its last 60, so lines fall off the front). */
export function newLogLines<T>(prev: T[], next: T[], same: (a: T, b: T) => boolean): T[] {
  for (let k = Math.min(prev.length, next.length); k > 0; k--) {
    let ok = true
    for (let i = 0; i < k; i++) if (!same(prev[prev.length - k + i], next[i])) { ok = false; break }
    if (ok) return next.slice(k)
  }
  return prev.length ? next : []
}

/** "spoiled Ana: Curdle 1" names Ana (and not Anabel). */
export const spoiledLine = (t: string, name: string) => t === `spoiled ${name}` || t.startsWith(`spoiled ${name}:`) || t.startsWith(`spoiled ${name} (`)

export function CrGameScreen({ game, lab }: { game: GameHook; lab?: CrLabOpen }) {
  const st = game.crucibleGameState
  const meId = game.myPlayerId
  const amHost = !!game.crucibleAmHost
  useCrHostSteps(game, amHost || game.isSoloMode)
  const [menu, setMenu] = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [read, setRead] = useState<string | null>(null)
  const [toast, setToast] = useState<{ key: number; text: string } | null>(null)
  const prevLog = useRef<CrState['log']>(st?.log ?? [])

  // a toast when a foe Spoils you
  useEffect(() => {
    if (!st) return
    const me = st.players[meId]
    const fresh = newLogLines(prevLog.current, st.log, (a, b) => a.t === b.t && a.by === b.by)
    prevLog.current = st.log
    if (!me) return
    const hit = fresh.find(l => l.by && l.by !== meId && spoiledLine(l.t, me.name))
    if (!hit) return
    const by = st.players[hit.by!]?.name ?? 'A rival'
    const what = hit.t.slice(`spoiled ${me.name}`.length).replace(/^:\s*/, '')
    setToast({ key: Date.now(), text: `${by} Spoiled you${what ? `: ${what}` : ''}` })
  }, [st, meId])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(t)
  }, [toast])

  if (!st) return null
  const me = st.players[meId]
  if (!me) return null
  const leaveLabel = amHost ? 'Close the room' : 'Leave'
  const onLeave = () => { setMenu(false); setConfirming(amHost ? 'close' : 'leave') }

  let body: ReactNode = null
  if (st.phase === 'draft') body = <Draft key={`${st.age}-${st.draftRound}`} st={st} me={me} onMenu={() => setMenu(true)} openToss={lab?.toss}
    onPick={(pick, toss) => { void game.crMove({ t: 'pick', pid: meId, pick, ...(toss.length ? { toss } : {}) }) }} />
  else if (st.phase === 'brew') body = <Brew key={st.turn?.pid ?? ''} st={st} me={me} onMenu={() => setMenu(true)} openSheet={lab?.sheet}
    onMove={m => { void game.crMove(m) }} />
  else if (st.phase === 'over') body = <Over st={st} me={meId} canAgain={amHost || game.isSoloMode} leaveLabel={leaveLabel} onLeave={onLeave}
    onAgain={() => { void game.crUpdate(s => crPlayAgain(s)) }} onRead={setRead} />

  return (
    <div className="cr-root" style={{ ...ROOM, height: 'var(--pg-app-h, 100dvh)', display: 'flex', flexDirection: 'column' }}>
      <div className="cr-glass-streaks" aria-hidden />
      {body}
      {toast && (
        <div key={toast.key} role="alert" className="cr-toast" style={{
          position: 'absolute', zIndex: 60, top: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 52px)', left: 16, right: 16, padding: '10px 14px', borderRadius: 14,
          background: 'linear-gradient(180deg, rgba(110,30,60,.95), rgba(60,16,36,.95))', boxShadow: '0 0 0 1px rgba(255,150,180,.5), 0 10px 30px rgba(0,0,0,.5)',
          color: '#ffe6ee', fontSize: 14.5, fontWeight: 600, textAlign: 'center', pointerEvents: 'none',
        }}>{toast.text}</div>
      )}
      {read && <CardSheet id={read} onClose={() => setRead(null)} />}
      {menu && <MenuSheet st={st} leaveLabel={leaveLabel} onLeave={onLeave} onClose={() => setMenu(false)} />}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
      {st.phase !== 'draft' && st.phase !== 'brew' && st.phase !== 'over' && <div style={{ margin: 'auto', color: CR.dim }}>…</div>}
    </div>
  )
}
