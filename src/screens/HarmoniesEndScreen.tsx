import { useEffect, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { harmoniesToLobby, harmoniesPatch } from '../utils/harmoniesLogic'
import { scorePlayer, harmoniesWinners, categoriesFor } from '../utils/harmoniesScore'
import { harmoniesSeats, listWords, harmoniesCategories } from '../utils/harmoniesView'
import { ConfirmRoomExit } from '../components/shared'
import { Screen, TopStrip, ActionTray, PrimaryButton, SecondaryButton, DangerButton, WaitingTray } from '../design/components'
import { C, T, chalkA } from '../design/tokens'
import { ScoreTable, categoryName } from '../components/harmonies/ScoreTable'
import type { TallyColumn } from '../components/harmonies/ScoreTable'
import { ScoresSheet } from './HarmoniesGameScreen'
import { hm, harmoniesSawEnd } from '../components/harmonies/HarmoniesAudio'

type GameHook = ReturnType<typeof useGame>

const BEST_KEY = (side: string) => `pg_harmonies_best_${side}`
const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Harmonies, the end (HANDOFF_HARMONIES §6): the tally counts up a category at a time, then names the winner.
 * Tap a player to see their board and what scored. Alone: your score by category and your best so far.
 */
export function HarmoniesEndScreen({ game }: { game: GameHook }) {
  const { harmoniesGameState: st, harmoniesAmHost: amHost, myPlayerId, updateRoomPaths, leaveGame, closeRoom } = game
  const [shown, setShown] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [best, setBest] = useState<{ before: number | null; isNew: boolean } | null>(null)

  const categories = harmoniesCategories({ spirits: !!st?.spirits })
  const rows = categoriesFor({ spirits: !!st?.spirits })
  // the tally counts up, one row every 700 ms (H9); all at once under reduced motion
  useEffect(() => {
    if (shown >= categories.length) return
    const t = window.setTimeout(() => setShown(n => n + 1), prefersReduced() ? 300 : 700)
    return () => window.clearTimeout(t)
  }, [shown, categories.length])

  const alone = !!st && st.seatOrder.length === 1
  const myTotal = st && st.players[myPlayerId] ? scorePlayer(st, myPlayerId).total : 0
  // the tally's sounds, only for a phone that watched the game end (never on a reload)
  const winnersNow = st ? harmoniesWinners(st).winners : []
  useEffect(() => {
    if (!st || !harmoniesSawEnd()) return
    if (shown > 0 && shown < categories.length) hm.cue('tallyRow')
    else if (shown === categories.length) hm.cue(alone ? 'soloEnd' : winnersNow.includes(myPlayerId) ? 'win' : 'lose')
    // one sound per row shown
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown])
  const side = st?.side ?? 'A'
  // playing alone: keep the best score on this phone, per board side
  useEffect(() => {
    if (!alone) return
    try {
      const raw = localStorage.getItem(BEST_KEY(side))
      const before = raw == null ? null : Number(raw)
      const isNew = before == null || myTotal > before
      if (isNew) localStorage.setItem(BEST_KEY(side), String(myTotal))
      setBest({ before, isNew })
    } catch { setBest({ before: null, isNew: false }) }
    // once, when the game ends
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alone])

  if (!st) return null
  const seats = harmoniesSeats(st, myPlayerId, { scores: true })
  const columns: TallyColumn[] = seats.map(seat => {
    const sc = scorePlayer(st, seat.id)
    return { seat, scores: sc.scores, total: sc.total }
  })
  const { winners } = harmoniesWinners(st)
  const done = shown >= categories.length
  const host = Object.values(st.players).find(p => p.isHost)
  const names = winners.map(id => (id === myPlayerId ? 'You' : st.players[id]?.name ?? ''))
  const heading = !done ? 'Counting up…'
    : alone ? `${myTotal} points`
    : winners.length > 1 ? `${listWords(names)} tie`
    : winners[0] === myPlayerId ? 'You win' : `${names[0]} wins`

  async function playAgain() {
    if (!st || busy) return
    setBusy(true)
    try { await updateRoomPaths(harmoniesPatch(st, harmoniesToLobby(st))) } finally { setBusy(false) }
  }

  return (
    <>
      <Screen fixedHeight>
        <TopStrip phase="Game over" />
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '8px 16px 12px' }}>
          <h1 role="status" style={{ ...T.title, color: C.chalk, margin: '6px 0 2px', textAlign: 'center' }}>{heading}</h1>
          {alone && done && best && (
            <p style={{ ...T.body, color: best.isNew ? C.chalk : C.smoke, margin: '0 0 8px', textAlign: 'center' }}>
              {best.isNew ? (best.before == null ? 'Your first score on this side.' : `New best. It was ${best.before}.`) : `Best so far: ${best.before}`}
            </p>
          )}
          {!alone && <p style={{ ...T.small, color: C.smoke, margin: '0 0 10px', textAlign: 'center' }}>Tap a player to see their board and what scored.</p>}

          {alone ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
              {rows.map((c, i) => {
                const points = columns[0].scores[c] ?? 0
                const top = Math.max(1, ...rows.map(k => columns[0].scores[k] ?? 0))
                return (
                  <div key={c} style={{ opacity: i < shown ? 1 : 0.35 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', ...T.body, color: C.chalk }}>
                      <span>{categoryName(c, st.side)}</span><span style={{ ...T.label }}>{i < shown ? points : '–'}</span>
                    </div>
                    <div aria-hidden style={{ height: 4, borderRadius: 2, background: chalkA(0.1), marginTop: 4 }}>
                      <div style={{ width: i < shown ? `${(points / top) * 100}%` : 0, height: '100%', borderRadius: 2, background: chalkA(0.7) }} />
                    </div>
                  </div>
                )
              })}
              <div style={{ marginTop: 10 }}>
                <SecondaryButton label="See your board and what scored" onClick={() => setOpen(myPlayerId)} />
              </div>
            </div>
          ) : (
            <ScoreTable side={st.side} columns={columns} categories={categories} shown={shown}
              counting={done ? undefined : shown} onOpen={id => setOpen(id)} />
          )}
        </div>

        <ActionTray safeBottom>
          {amHost
            ? <PrimaryButton label={busy ? 'Starting…' : 'Play again'} onClick={playAgain} disabled={busy} />
            : <WaitingTray names={host ? [host.name] : []} label={host ? `${host.name} can start another` : 'Waiting for the host'} />}
          <DangerButton compact label={amHost ? 'Close room' : 'Leave room'} onClick={() => setConfirming(true)} />
        </ActionTray>
      </Screen>

      {open && st.players[open] && (
        <ScoresSheet st={st} playerId={open} title={open === myPlayerId ? 'Your board: what scored' : `${st.players[open].name}: what scored`} onClose={() => setOpen(null)} />
      )}
      {confirming && (
        <ConfirmRoomExit kind={amHost ? 'close' : 'leave'} onCancel={() => setConfirming(false)}
          onConfirm={async () => { setConfirming(false); await (amHost ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}
