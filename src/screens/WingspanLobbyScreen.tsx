// Wingspan Pocket's lobby, in the Field Pokédex: the room code on the glass, five seats as balls, the Advanced goals
// switch, a four-step "how a turn goes" strip and the red Start button.
import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { setWingspanGoals, startWingspan, WINGSPAN_MAX_PLAYERS, WINGSPAN_MIN_PLAYERS } from '../utils/wingspan/wingspanLogic'
import { WS, WS_FONT, R, bw, dz } from '../components/wingspan/theme'
import { Ball, BallOutline, Btn, Cap, Tag, WsScreen } from '../components/wingspan/ui'
import { viewH } from '../design/simulate'
import { initialOf } from '../components/wingspan/text'
import { getLook } from '../components/wingspan/looks'

type GameHook = ReturnType<typeof useGame>

const STEPS: { n: string; head: string; body: string }[] = [
  { n: '1', head: 'Choose', body: 'Catch a Pokémon, draw 2 cards, or lay 3 eggs.' },
  { n: '2', head: 'Moves', body: 'Your Party’s Moves run left to right. Each is optional.' },
  { n: '3', head: 'Refill', body: 'The Tall Grass fills its gaps. Next player.' },
  { n: '4', head: 'Finish', body: 'A sixth Pokémon ends the game. Eggs, XP and points win.' },
]

export function WingspanLobbyScreen({ game }: { game: GameHook }) {
  const st = game.wingspanGameState
  const meId = game.myPlayerId
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!st) return null
  const amHost = game.wingspanAmHost
  const seated = st.seatOrder.filter(id => st.players[id])
  const enough = seated.length >= WINGSPAN_MIN_PLAYERS

  async function start() {
    if (!st || starting) return
    setStarting(true); setError(null)
    try {
      const ok = await game.wingspanMove(s => startWingspan(s))
      if (!ok) setError(`Wingspan Pocket needs ${WINGSPAN_MIN_PLAYERS} to ${WINGSPAN_MAX_PLAYERS} players.`)
    } catch { setError('Couldn’t start the game. Check your connection and try again.') } finally { setStarting(false) }
  }

  return (
    <WsScreen>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', flex: 'none' }}>
        <Btn kind="ghost" small onClick={() => setConfirming(amHost ? 'close' : 'leave')} label={amHost ? 'Close room' : 'Leave room'} style={{ width: 64 }}>{amHost ? 'Close' : 'Leave'}</Btn>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <span className="ws-hop" style={{ display: 'block' }}><Ball size={30} lit /></span>
          <div style={{ textAlign: 'center', fontFamily: WS_FONT.dot, lineHeight: 1, color: WS.ink, textShadow: '2px 2px 0 #FFFFFF, 3px 3px 0 #D83A2E' }}>
            <div style={{ fontSize: dz(25), letterSpacing: '.08em' }}>WINGSPAN</div>
            <div style={{ fontSize: dz(17), letterSpacing: '.3em', color: WS.shell, textShadow: '1px 1px 0 #202020', marginTop: 3 }}>POCKET</div>
          </div>
        </div>
        <div style={{ width: 64 }} />
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, padding: '2px 12px 10px', overflow: 'hidden' }}>
        {/* the room code: large enough to read aloud */}
        <div style={{ flex: 'none', textAlign: 'center', padding: '10px 8px 8px', borderRadius: R(14), background: WS.glassRaised, border: `${bw(1)}px solid ${WS.glassLine}`, boxShadow: getLook().s.fx.code }}>
          <Cap>▶ Room code · say it aloud</Cap>
          <div aria-label={`Room code ${st.roomCode.split('').join(' ')}`} style={{ fontFamily: WS_FONT.dot, fontSize: dz(64), lineHeight: 0.95, letterSpacing: '.16em', color: WS.glow, textShadow: getLook().s.fx.codeText, paddingLeft: '.16em' }}>{st.roomCode}</div>
        </div>

        <div style={{ flex: 'none' }}>
          <Cap style={{ marginBottom: 4 }}>Seats · {seated.length} of {WINGSPAN_MAX_PLAYERS} (needs {WINGSPAN_MIN_PLAYERS}+)</Cap>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {Array.from({ length: WINGSPAN_MAX_PLAYERS }, (_, i) => {
              const id = seated[i]
              const p = id ? st.players[id] : null
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, padding: '2px 10px', borderRadius: R(10), background: p ? WS.glassRaised : 'transparent', border: `1px ${p ? 'solid' : 'dashed'} ${WS.glassLine}` }}>
                  {p ? <Ball size={28} letter={initialOf(p.name)} dim={p.connected === false} /> : <BallOutline size={28} />}
                  <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: p ? WS.ink : WS.inkDim }}>{p ? p.name : 'Open seat'}</div>
                  {p && id === meId && <Tag kind="you" />}
                  {p?.isHost && <Tag kind="host" />}
                  {p && p.connected === false && <Tag kind="away" />}
                </div>
              )
            })}
          </div>
        </div>

        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', boxShadow: getLook().s.fx.panel, borderRadius: R(10), background: WS.glassRaised, border: `${bw(1)}px solid ${WS.glassLine}` }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Advanced goals: {st.settings.goals ? 'ON' : 'OFF'}</div>
            <div style={{ fontSize: 11.5, lineHeight: 1.3, color: WS.inkDim }}>
              {st.settings.goals ? 'Two goals score extra for eggs. Everyone picks their two starting Pokémon.' : 'Off: a simple game with no goals, and random starting Pokémon.'}
              {!amHost && ' Only the host can change it.'}
            </div>
          </div>
          <button type="button" role="switch" aria-checked={st.settings.goals} aria-label="Advanced goals" disabled={!amHost}
            onClick={() => game.wingspanMove(s => setWingspanGoals(s, !s.settings.goals))}
            style={{ appearance: 'none', cursor: amHost ? 'pointer' : 'default', width: 68, height: 44, borderRadius: R(22), position: 'relative', flex: 'none', opacity: amHost ? 1 : 0.6,
              background: st.settings.goals ? WS.glowDim : WS.well, border: `2px solid ${st.settings.goals ? WS.glow : WS.glassLine}` }}>
            <span style={{ position: 'absolute', top: 5, left: st.settings.goals ? 27 : 5, width: 30, height: 30, borderRadius: '50%', background: st.settings.goals ? WS.glow : WS.inkDim, transition: 'left .15s' }} />
            <span style={{ position: 'absolute', top: 14, left: st.settings.goals ? 9 : 37, fontFamily: WS_FONT.dot, fontSize: dz(14), lineHeight: 1, color: st.settings.goals ? WS.onGlow : WS.inkDim }}>{st.settings.goals ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {viewH() >= 740 && <div style={{ flex: 'none' }}>
          <Cap style={{ marginBottom: 4 }}>How a turn goes</Cap>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
            {STEPS.map(s => (
              <div key={s.n} style={{ padding: '6px 6px 7px', borderRadius: R(8), background: WS.wellB, border: `${bw(1)}px solid ${WS.glassLine}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
                  <span style={{ fontFamily: WS_FONT.dot, fontSize: dz(15), color: WS.onGlow, background: WS.glow, borderRadius: R(3), padding: '0 4px', lineHeight: 1.1 }}>{s.n}</span>
                  <span style={{ fontSize: 11, fontWeight: 700 }}>{s.head}</span>
                </div>
                <div style={{ fontSize: 10, lineHeight: 1.25, color: WS.inkDim }}>{s.body}</div>
              </div>
            ))}
          </div>
        </div>}
        <div style={{ flex: 1 }} />
      </div>
      <div style={{ flex: 'none', padding: '8px 12px 10px', background: WS.glassRaised, borderTop: `3px solid ${getLook().s.rule}` }}>
        {error && <div role="alert" style={{ fontSize: 12.5, color: WS.warn, marginBottom: 6 }}>{error}</div>}
        {amHost
          ? <Btn disabled={!enough || starting} onDisabled={() => setError(`Wait for at least ${WINGSPAN_MIN_PLAYERS} players to sit down.`)} onClick={start}>
              <span className={enough && !starting ? 'ws-flash' : undefined}>{starting ? 'Starting…' : enough ? 'PRESS START' : `Waiting for players (${seated.length}/${WINGSPAN_MIN_PLAYERS})`}</span>
            </Btn>
          : <div style={{ textAlign: 'center', fontSize: 14, color: WS.inkDim, minHeight: 48, display: 'grid', placeItems: 'center' }}>Waiting for the host to press start…</div>}
      </div>
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
    </WsScreen>
  )
}
