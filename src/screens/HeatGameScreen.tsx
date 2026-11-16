// Heat's race: a PLACEHOLDER (plain text and buttons) that plays a whole race through the real engine, so the rules
// and bots can be tried while the real screens are built. docs/games/heat.md
// The host's phone (any seat in solo test mode) makes the bots' moves and turns the cards over once everyone has put theirs down.
import { useEffect, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { HeatCard, HeatGear, HeatLogEntry, HeatState } from '../types/heat'
import { ConfirmRoomExit } from '../components/shared'
import { useGameTheme } from '../design/theme'
import { botMoveFor, botStep } from '../utils/heat/heatBot'
import {
  applyHeatMove, boost, clearPlan, cooldown, discardAndDraw, endReact, mustAct, planAllowed, playAgain, slipstream, submitPlan, trackOf, takeAdrenaline,
} from '../utils/heat/heatLogic'
import { legalGears, paceNotes, speedPreview, standings } from '../utils/heat/heatView'
import { heatBox, heatButton, heatPage } from './heatPlaceholder'

type GameHook = ReturnType<typeof useGame>

const CARD_NAME: Record<HeatCard, string> = { s1: '1', s2: '2', s3: '3', s4: '4', u0: '0', u5: '5', H: 'Heat', X: 'Stress' }

function logLine(st: HeatState, e: HeatLogEntry): string {
  const who = st.players[e.pid]?.name ?? 'Someone'
  const corner = e.c >= 0 ? trackOf(st).corners[e.c]?.name ?? 'a corner' : ''
  switch (e.k) {
    case 'shift': return `${who} shifts two gears to ${e.v} for a Heat`
    case 'move': return `${who} moves at Speed ${e.v}`
    case 'stuck': return `${who} has too few cards to play: no move, 1st gear`
    case 'adr': return `${who} uses adrenaline: 1 more`
    case 'cool': return `${who} cools ${e.v} Heat`
    case 'boost': return `${who} boosts for ${e.v}`
    case 'slip': return `${who} slipstreams ${e.v}`
    case 'corner': return `${who} pays ${e.v} Heat at ${corner}`
    case 'spin': return `${who} spins out at ${corner} and takes ${e.v} Stress`
    case 'finish': return `${who} finishes in place ${e.v}`
    default: return who
  }
}

export function HeatGameScreen({ game }: { game: GameHook }) {
  const st = game.heatGameState
  const { lamp } = useGameTheme()
  const [gear, setGear] = useState<HeatGear | null>(null)
  const [picked, setPicked] = useState<number[]>([])   // places in my hand
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const me = st?.players[game.myPlayerId] ?? null
  const runsRoom = game.heatAmHost || game.isSoloMode
  const { heatMove } = game

  // A bot's move, or the reveal, is made here one step at a time so it can be watched. heatMove reads the newest state,
  // so a step that fires twice just makes the next legal move (or none).
  const stepKey = st ? `${st.phase}-${st.round}-${st.turnIdx}-${JSON.stringify(st.turn ?? null)}-${mustAct(st).join()}` : ''
  const botDue = !!st && runsRoom && !!botStep(st)
  useEffect(() => {
    if (!botDue) return
    const timer = window.setTimeout(() => {
      void heatMove(s => { const m = botStep(s); return m ? applyHeatMove(s, m) : null })
    }, 450)
    return () => window.clearTimeout(timer)
  }, [stepKey, botDue, heatMove])

  // a new round or a new step starts with nothing picked
  useEffect(() => { setPicked([]); setGear(null) }, [st?.round, st?.phase, st?.turn?.step, st?.turn?.pid])

  if (!st || !me) return null
  const t = trackOf(st)
  const turn = st.turn
  const myTurn = st.phase === 'resolve' && turn?.pid === me.id
  const chosen = picked.map(i => me.hand[i]).filter(Boolean)
  const planGear = gear ?? me.gear
  const preview = speedPreview(me, chosen)
  const notes = paceNotes(st, me.id, preview.max, Math.abs(planGear - me.gear) === 2 ? 1 : 0)
  const waiting = mustAct(st)
  const away = waiting.filter(id => !st.players[id].bot && st.players[id].connected === false && id !== me.id)
  const toggle = (i: number) => setPicked(p => (p.includes(i) ? p.filter(x => x !== i) : [...p, i]))
  const btn = (label: string, on: boolean, go: () => void, disabled = false, key: string = label) => (
    <button key={key} style={{ ...heatButton(lamp, on), opacity: disabled ? 0.4 : 1 }} disabled={disabled} onClick={go}>{label}</button>
  )

  return (
    <div style={heatPage(lamp)}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <strong>{t.name} · {st.phase === 'ended' ? 'race over' : `round ${st.round}`} · {st.roomCode}</strong>
        {btn(game.heatAmHost ? 'Close' : 'Leave', false, () => setConfirming(game.heatAmHost ? 'close' : 'leave'))}
      </div>

      <div style={heatBox}>
        {standings(st).map(s => {
          const p = st.players[s.id]
          return (
            <div key={s.id} style={{ fontWeight: s.id === me.id ? 700 : 400 }}>
              {s.place}. {p.name}{p.bot ? ` (${p.bot} bot)` : ''}{s.finished ? ' · finished' : ` · lap ${s.lap}/${t.laps} space ${s.space}${p.lane ? ' (outside)' : ''} · gear ${p.gear} · engine ${p.engine}`}
              {!s.finished && st.adrenaline.includes(s.id) ? ' · adrenaline' : ''}
              {st.phase === 'plan' && !s.finished ? (p.plan ? ' · cards down' : ' · choosing') : ''}
              {turn?.pid === s.id ? ' · MOVING' : ''}
            </div>
          )
        })}
      </div>

      <div style={{ ...heatBox, flex: 1, minHeight: 60, overflowY: 'auto', opacity: 0.85 }}>
        {[...st.log].reverse().map(e => <div key={e.n}>{logLine(st, e)}</div>)}
      </div>

      {me.rank === 0 && st.phase !== 'ended' && (
        <div style={heatBox}>
          {notes && <div>Next corner: {notes.corner.name}, {notes.corner.away} away, limit {notes.corner.limit} · {notes.toFinish} to the finish</div>}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {me.hand.map((c, i) => {
              const canPick = st.phase === 'plan' ? !me.plan : myTurn && turn?.step === 'discard' && c !== 'H' && c !== 'X'
              return btn(CARD_NAME[c], picked.includes(i), () => toggle(i), !canPick, `card${i}`)
            })}
          </div>

          {st.phase === 'plan' && !me.plan && (
            <>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                {legalGears(me).map(g => btn(`Gear ${g.gear}${g.heat ? ' (1 Heat)' : ''}`, planGear === g.gear, () => setGear(g.gear)))}
              </div>
              <div style={{ marginTop: 8 }}>
                {preview.stuck && chosen.length ? 'Too few playable cards: the car will not move.' : `Speed ${preview.min === preview.max ? preview.min : `${preview.min} to ${preview.max}`}`}
                {notes && notes.heat > 0 ? ` · up to ${notes.heat} Heat at corners${notes.spin ? ' (SPIN OUT)' : ''}` : ''}
              </div>
              <div style={{ marginTop: 8 }}>
                {btn(`Put down ${planGear} card${planGear === 1 ? '' : 's'}`, true, () => { void heatMove(s => submitPlan(s, me.id, planGear, chosen)) }, !planAllowed(me, planGear, chosen))}
              </div>
            </>
          )}
          {st.phase === 'plan' && me.plan && (
            <div style={{ marginTop: 8 }}>
              Gear {me.plan.gear}: {me.plan.cards.map(c => CARD_NAME[c]).join(', ')} · waiting for {waiting.map(id => st.players[id].name).join(', ') || 'the reveal'}{' '}
              {btn('Change', false, () => { void heatMove(s => clearPlan(s, me.id)) })}
            </div>
          )}

          {myTurn && turn && (
            <div style={{ marginTop: 8 }}>
              <div>Your move: Speed {turn.speed}, played {me.played.map(c => CARD_NAME[c]).join(', ')}{turn.spun >= 0 ? ' · SPUN OUT' : ''}{turn.paid ? ` · paid ${turn.paid} Heat` : ''}</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                {turn.step === 'react' && <>
                  {btn(`Cool 1 (${turn.coolLeft} left)`, false, () => { void heatMove(s => cooldown(s, me.id, 1)) }, turn.coolLeft < 1 || !me.hand.includes('H'))}
                  {turn.adrenaline && btn('Adrenaline +1', false, () => { void heatMove(s => takeAdrenaline(s, me.id)) }, turn.adrUsed)}
                  {btn('Boost (1 Heat)', false, () => { void heatMove(s => boost(s, me.id)) }, turn.boosted || me.engine < 1)}
                  {btn('Done reacting', true, () => { void heatMove(s => endReact(s, me.id)) })}
                </>}
                {turn.step === 'slipstream' && <>
                  {btn('Slipstream 2', true, () => { void heatMove(s => slipstream(s, me.id, true)) })}
                  {btn('No slipstream', false, () => { void heatMove(s => slipstream(s, me.id, false)) })}
                </>}
                {turn.step === 'discard' && btn(chosen.length ? `Discard ${chosen.length} and draw` : 'Keep all and draw', true, () => { void heatMove(s => discardAndDraw(s, me.id, chosen)) })}
              </div>
            </div>
          )}
          {st.phase === 'resolve' && !myTurn && turn && <div style={{ marginTop: 8 }}>{st.players[turn.pid]?.name} is moving.</div>}
        </div>
      )}

      {me.rank > 0 && st.phase !== 'ended' && <div style={heatBox}>You finished in place {me.rank}. The others are still racing.</div>}

      {runsRoom && away.length > 0 && (
        <div style={heatBox}>
          {away.map(id => btn(`Drive for ${st.players[id].name} (away)`, false, () => { void heatMove(s => { const m = botMoveFor(s, id, 'medium'); return m ? applyHeatMove(s, m) : null }) }))}
        </div>
      )}

      {st.phase === 'ended' && (
        <div style={heatBox}>
          <div>{st.players[st.podium[0]]?.name} wins.</div>
          {runsRoom && <div style={{ marginTop: 8 }}>{btn('Play again', true, () => { void heatMove(s => playAgain(s)) })}</div>}
        </div>
      )}

      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
    </div>
  )
}
