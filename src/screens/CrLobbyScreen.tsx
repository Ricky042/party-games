// Crucible's lobby: a shelf of five stoppered seats, the room code etched in brass, and the host's settings (turns per
// Age, the pick clock). The host adds bots (Easy or Medium) and starts with 2 to 5 seats. Joining is Home's job.
import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { CrBotLevel } from '../types/crucible'
import { ConfirmRoomExit } from '../components/shared'
import { ListedChip } from '../components/openRooms/Listing'
import { CR_MAX_PLAYERS, CR_MIN_PLAYERS, addBot, removeBot, setBotLevel, setSettings, startCr } from '../utils/crucible/crucibleLogic'
import { seated } from '../utils/crucible/ops'
import { CR, F, ROOM, safeBottom, safeTop, seatGlint } from '../components/crucible/crLook'
import { Alembic, Btn, Chip, Label } from '../components/crucible/ui'
import { viewH } from '../design/simulate'
import '../components/crucible/crucible.css'

type GameHook = ReturnType<typeof useGame>

const LISTING_SKIN = { surface: '#1f2340', under: '#0c0e1a', accent: '#dcb878', ink: '#eceeff', edge: 'rgba(220,184,120,.45)' }
const LEVELS: { id: CrBotLevel; label: string }[] = [{ id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }]

export function CrLobbyScreen({ game }: { game: GameHook }) {
  const st = game.crucibleGameState
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  if (!st) return null
  const amHost = !!game.crucibleAmHost
  const canEdit = amHost || game.isSoloMode
  const ps = seated(st)
  const n = ps.length
  // a short phone (375 × 667) tightens the mark and the seat rows so the settings stay in view
  const short = viewH() < 720
  const edit = (fn: Parameters<GameHook['crUpdate']>[0]) => { void game.crUpdate(fn).catch(() => setError('That didn’t save. Check your connection.')) }

  async function start() {
    if (starting) return
    setStarting(true); setError(null)
    try {
      if (!await game.crUpdate(s => startCr(s))) setError(`Crucible is for ${CR_MIN_PLAYERS} to ${CR_MAX_PLAYERS} alchemists.`)
    } catch { setError('The game didn’t start. Check your connection and try again.') } finally { setStarting(false) }
  }

  return (
    <div className="cr-root" style={{ ...ROOM, height: 'var(--pg-app-h, 100dvh)', display: 'flex', flexDirection: 'column' }}>
      <div className="cr-glass-streaks" aria-hidden />
      <div style={{ position: 'relative', flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: `calc(${safeTop} + 10px) 14px 0` }}>
        <Btn onPress={() => setConfirming(amHost ? 'close' : 'leave')} style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}>{amHost ? 'Close' : 'Leave'}</Btn>
        <span style={{ flex: 1 }} />
        <ListedChip skin={LISTING_SKIN} />
      </div>
      <div className="cr-scroll" style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 18px' }}>
        <div style={{ flex: '1 0 4px' }} />
        <Alembic size={short ? 44 : 72} />
        <h1 style={{ margin: '8px 0 0', fontFamily: F.disp, fontWeight: 400, fontSize: short ? 32 : 'clamp(34px, 11vw, 46px)', lineHeight: 1, letterSpacing: '.02em', textAlign: 'center' }}>Crucible</h1>
        <div style={{ marginTop: short ? 4 : 8, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ padding: '2px 8px', borderRadius: 6, background: CR.deep, color: CR.foil, fontFamily: F.num, fontWeight: 700, fontSize: 11, letterSpacing: '.12em' }}>PROTOTYPE</span>
          <span style={{ fontSize: 14, color: CR.dim }}>Draft, brew, deliver</span>
        </div>
        <div style={{ flex: '1 0 8px' }} />
        <div role="list" aria-label="The alchemists" style={{ width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: short ? 4 : 6 }}>
          {Array.from({ length: CR_MAX_PLAYERS }, (_, i) => {
            const p = ps[i]
            const glint = seatGlint(i)
            if (!p) {
              const next = i === n
              return (
                <div role="listitem" key={i} style={{ minHeight: short ? 40 : 46, borderRadius: 14, display: 'flex', alignItems: 'center', padding: '0 12px', gap: 10, boxShadow: `inset 0 0 0 1px ${CR.faint}` }}>
                  <span aria-hidden style={{ width: 22, height: 22, borderRadius: 11, boxShadow: 'inset 0 0 0 1.5px rgba(236,238,255,.16)' }} />
                  {next && canEdit
                    ? <button type="button" className="cr-press" onClick={() => edit(s => addBot(s, 'medium'))} style={{ flex: 1, textAlign: 'left', minHeight: 40, color: CR.brass, fontWeight: 700, fontSize: 14 }}>+ Add a bot</button>
                    : <span style={{ fontSize: 14, color: 'rgba(162,169,212,.6)' }}>Open seat</span>}
                </div>
              )
            }
            return (
              <div role="listitem" key={p.id} style={{ minHeight: short ? 40 : 48, borderRadius: 14, display: 'flex', alignItems: 'center', padding: short ? '0 4px 0 12px' : '4px 6px 4px 12px', gap: 10, background: 'rgba(26,30,54,.78)', boxShadow: `inset 0 0 0 1px ${CR.edge}` }}>
                <span aria-hidden style={{ flex: 'none', width: 22, height: 22, borderRadius: 11, background: `radial-gradient(circle at 35% 30%, #fff8, ${glint} 45%, ${glint}55)`, boxShadow: `0 0 12px ${glint}88` }} />
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 15.5, fontWeight: p.id === game.myPlayerId ? 800 : 600 }}>
                  {p.name}{p.id === game.myPlayerId ? ' (you)' : ''}{p.isHost && p.id !== game.myPlayerId ? ' · host' : ''}
                </span>
                {p.bot && (canEdit
                  ? <>
                    {LEVELS.map(l => <Chip key={l.id} on={p.bot === l.id} onPress={() => edit(s => setBotLevel(s, p.id, l.id))} style={{ minHeight: short ? 36 : 40, padding: '0 10px', fontSize: 12.5 }}>{l.label}</Chip>)}
                    <button type="button" className="cr-press" aria-label={`Remove ${p.name}`} onClick={() => edit(s => removeBot(s, p.id))}
                      style={{ flex: 'none', width: 40, height: short ? 36 : 40, borderRadius: 20, color: CR.dim, fontSize: 20 }}>×</button>
                  </>
                  : <span style={{ fontSize: 12, color: CR.dim }}>{p.bot === 'easy' ? 'Easy bot' : 'Medium bot'}</span>)}
                {!p.bot && p.connected === false && <span style={{ fontSize: 12, color: CR.dim }}>away</span>}
              </div>
            )
          })}
        </div>
        <div style={{ marginTop: short ? 6 : 14, display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontSize: 13, color: CR.dim }}>Room</span>
          <span style={{ fontFamily: F.num, fontWeight: 700, fontSize: short ? 26 : 30, letterSpacing: '.2em', color: CR.brass }}>{st.roomCode}</span>
        </div>
        <div style={{ flex: '0.35 0 8px' }} />
        <div style={{ width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: short ? 4 : 8, padding: short ? '8px 12px' : '12px 14px', borderRadius: 16, background: 'rgba(26,30,54,.7)', boxShadow: `inset 0 0 0 1px ${CR.brassEdge}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Label style={{ flex: 1 }}>Turns each Age</Label>
            {([3, 4] as const).map(t => <Chip key={t} on={st.settings.turnsPerAge === t} disabled={!canEdit && st.settings.turnsPerAge !== t}
              style={{ minHeight: 40, minWidth: 48, justifyContent: 'center' }} onPress={canEdit ? () => edit(s => setSettings(s, { turnsPerAge: t })) : undefined}>{t === 3 ? '3 · quick' : '4'}</Chip>)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Label style={{ flex: 1 }}>Pick clock</Label>
            {([0, 60, 30] as const).map(c => <Chip key={c} on={st.settings.pickClock === c} disabled={!canEdit && st.settings.pickClock !== c}
              style={{ minHeight: 40, minWidth: 48, justifyContent: 'center' }} onPress={canEdit ? () => edit(s => setSettings(s, { pickClock: c })) : undefined}>{c === 0 ? 'Off' : `${c} s`}</Chip>)}
          </div>
        </div>
        <div style={{ flex: '1 0 6px' }} />
      </div>
      <div style={{ position: 'relative', flex: 'none', padding: `${short ? 6 : 8}px 16px calc(${safeBottom} + ${short ? 10 : 14}px)`, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {error && <div role="alert" style={{ fontSize: 14, color: '#ffc2c8', textAlign: 'center' }}>{error}</div>}
        {canEdit
          ? <Btn lit disabled={starting || n < CR_MIN_PLAYERS} onPress={start} style={{ minHeight: short ? 50 : 56, fontSize: 17 }}>
            {n < CR_MIN_PLAYERS ? 'Add a bot or a friend to start' : `Light the burners · ${n} alchemists`}
          </Btn>
          : <div style={{ textAlign: 'center', fontSize: 15, color: CR.dim, minHeight: short ? 44 : 56, lineHeight: short ? '44px' : '56px' }}>Waiting for the host to start</div>}
      </div>
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
    </div>
  )
}
