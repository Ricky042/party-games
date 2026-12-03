// Last Light's lobby: up to four lanterns waiting to be lit, one for each of you. The host starts the run (solo works);
// the room code and the three things to know sit under the lanterns. Joining is Home's job.
import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { ListedChip } from '../components/openRooms/Listing'
import { LL_MAX_PLAYERS, startLl } from '../utils/lastLight/llLogic'
import { seated } from '../utils/lastLight/bonds'
import { Lantern } from '../components/lastLight/ClimbStrip'
import { Btn } from '../components/lastLight/Sheet'
import { F, LL, SKY, safeBottom, safeTop, seatLight } from '../components/lastLight/llLook'
import '../components/lastLight/ll.css'

type GameHook = ReturnType<typeof useGame>

const LISTING_SKIN = { surface: '#24163a', under: '#0d0816', accent: '#ffe2a0', ink: '#f3ebff', edge: 'rgba(219,166,243,.5)' }

export function LlLobbyScreen({ game }: { game: GameHook }) {
  const st = game.lastLightGameState
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  if (!st) return null
  const amHost = game.lastLightAmHost
  const ps = seated(st)

  async function start() {
    if (starting) return
    setStarting(true); setError(null)
    try {
      if (!await game.llMove(s => startLl(s))) setError(`Last Light is for 1 to ${LL_MAX_PLAYERS} players.`)
    } catch { setError('The run didn’t start. Check your connection and try again.') } finally { setStarting(false) }
  }

  return (
    <div className="ll-root" style={{ ...SKY, height: 'var(--pg-app-h, 100dvh)', display: 'flex', flexDirection: 'column' }}>
      <div className="ll-stars" aria-hidden />
      <div style={{ position: 'relative', flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: `calc(${safeTop} + 10px) 14px 0` }}>
        <Btn onPress={() => setConfirming(amHost ? 'close' : 'leave')} style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}>{amHost ? 'Close' : 'Leave'}</Btn>
        <span style={{ flex: 1 }} />
        <ListedChip skin={LISTING_SKIN} />
      </div>
      <div className="ll-scroll" style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 20px' }}>
        <div style={{ flex: '1 0 12px' }} />
        <div style={{ filter: `drop-shadow(0 0 26px ${LL.flame})` }}><Lantern size={84} /></div>
        <h1 style={{ margin: '14px 0 0', fontFamily: F.disp, fontWeight: 700, fontSize: 'clamp(34px, 11vw, 46px)', lineHeight: 1, letterSpacing: '.02em', textAlign: 'center' }}>Last Light</h1>
        <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ padding: '2px 8px', borderRadius: 6, background: LL.deep, color: LL.foil, fontFamily: F.num, fontWeight: 700, fontSize: 11, letterSpacing: '.12em' }}>PROTOTYPE</span>
          <span style={{ fontSize: 14, color: LL.dim }}>A War of Light climb, together</span>
        </div>
        <div style={{ flex: '1 0 16px' }} />
        <div role="list" aria-label="The team" style={{ width: '100%', maxWidth: 380, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
          {Array.from({ length: LL_MAX_PLAYERS }, (_, i) => {
            const p = ps[i]
            const light = seatLight(i)
            return (
              <div role="listitem" key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <div style={{ width: 58, height: 58, borderRadius: 29, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: p ? `radial-gradient(circle, ${light}55, ${light}11 70%)` : 'transparent', boxShadow: p ? `0 0 0 2px ${light}, 0 0 22px ${light}55` : 'inset 0 0 0 1.5px rgba(243,235,255,.18)' }}>
                  {p ? <span style={{ fontFamily: F.num, fontWeight: 700, fontSize: 22, color: light }}>{p.name.slice(0, 1).toUpperCase()}</span> : <span style={{ color: 'rgba(243,235,255,.25)', fontSize: 20 }}>+</span>}
                </div>
                <span style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13, fontWeight: p?.id === game.myPlayerId ? 700 : 500, color: p ? LL.ink : LL.dim }}>
                  {p ? p.name : 'Open'}
                </span>
              </div>
            )
          })}
        </div>
        <div style={{ marginTop: 18, display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontSize: 13, color: LL.dim }}>Room</span>
          <span style={{ fontFamily: F.num, fontWeight: 700, fontSize: 30, letterSpacing: '.2em', color: LL.flame }}>{st.roomCode}</span>
        </div>
        <div style={{ flex: '1 0 16px' }} />
        <ul style={{ width: '100%', maxWidth: 380, margin: 0, padding: '14px 16px', listStyle: 'none', borderRadius: 16, background: LL.panel, boxShadow: `inset 0 0 0 1px ${LL.edge}`, display: 'flex', flexDirection: 'column', gap: 9, fontSize: 14, lineHeight: 1.4 }}>
          <li><b style={{ color: LL.flame }}>Three foes.</b> Two villains, then a Super-Villain. Each falls when you break every one of his Bonds.</li>
          <li><b style={{ color: LL.flame }}>Everyone plays at once.</b> Each round you all play your hands; the Bonds fill with your light.</li>
          <li><b style={{ color: LL.flame }}>Watch the clock.</b> A villain who outlasts it gets away and rides with the Super-Villain. If the Super-Villain outlasts his, the run is over.</li>
        </ul>
        <div style={{ flex: '1 0 12px' }} />
      </div>
      <div style={{ position: 'relative', flex: 'none', padding: `8px 16px calc(${safeBottom} + 14px)`, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {error && <div role="alert" style={{ fontSize: 14, color: '#ffc2c8', textAlign: 'center' }}>{error}</div>}
        {amHost || game.isSoloMode
          ? <Btn lit disabled={starting} onPress={start} style={{ minHeight: 56, fontSize: 17 }}>{ps.length === 1 ? 'Start the run alone' : `Start the run · ${ps.length} of you`}</Btn>
          : <div style={{ textAlign: 'center', fontSize: 15, color: LL.dim, minHeight: 56, lineHeight: '56px' }}>Waiting for the host to start the run</div>}
      </div>
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
    </div>
  )
}
