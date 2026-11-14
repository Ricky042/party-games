// Wingspan Pocket, the end: every player's points by source, and the winner(s).
import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { wingspanToLobby } from '../utils/wingspan/wingspanLogic'
import { wingspanWinners } from '../utils/wingspan/wingspanScore'
import { WS, WS_FONT, R, bw, dz } from '../components/wingspan/theme'
import { Ball, Btn, Cap, Tag, WsScreen } from '../components/wingspan/ui'
import { goalWords, initialOf } from '../components/wingspan/text'
import { PartySheet } from '../components/wingspan/Sheets'
import { getLook } from '../components/wingspan/looks'

type GameHook = ReturnType<typeof useGame>

export function WingspanEndScreen({ game }: { game: GameHook }) {
  const st = game.wingspanGameState
  const [look, setLook] = useState<string | null>(null)
  if (!st) return null
  const { scores, winners } = wingspanWinners(st)
  const order = [...st.seatOrder].filter(id => st.players[id]).sort((a, b) => scores[b].total - scores[a].total)
  const names = winners.map(id => st.players[id].name)
  const tied = winners.length > 1

  return (
    <WsScreen>
      <div style={{ flex: 'none', padding: '12px 14px 8px', textAlign: 'center', borderBottom: `2px solid ${getLook().s.rule}` }}>
        <Cap>Final standings</Cap>
        <div style={{ fontFamily: WS_FONT.dot, fontSize: dz(34), lineHeight: 1, color: WS.glow, marginTop: 4, textShadow: getLook().s.fx.winText }}>
          {tied ? 'SHARED WIN' : `${names[0] ?? 'NOBODY'} WINS`}
        </div>
        {tied && <div style={{ fontSize: 12.5, color: WS.inkDim, marginTop: 2 }}>{names.join(' and ')} finished level, even after the Bag tie-break.</div>}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {order.map((id, rank) => {
          const p = st.players[id]
          const s = scores[id]
          const won = winners.includes(id)
          const rows: [string, number][] = [
            ['Pokémon', s.printed], ['Eggs', s.eggs], ['XP trained', s.xp],
            ...s.goals.map((n, i): [string, number] => [`Goal ${i + 1}: ${goalWords(st.goals[i])}`, n]),
          ]
          return (
            <div key={id} style={{ boxShadow: getLook().s.fx.panel, borderRadius: R(12), background: WS.glassRaised, border: `${won ? 2 : bw(1)}px solid ${won ? WS.glow : WS.glassLine}`, padding: '8px 10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontFamily: WS_FONT.dot, fontSize: dz(18), color: WS.inkDim, width: 22 }}>#{rank + 1}</span>
                <Ball size={26} letter={initialOf(p.name)} />
                <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                {id === game.myPlayerId && <Tag kind="you" />}
                {won && <Tag kind="win" />}
                <div style={{ fontFamily: WS_FONT.dot, fontSize: dz(38), lineHeight: 0.9, color: won ? WS.glow : WS.ink }} aria-label={`${s.total} points`}>{s.total}</div>
              </div>
              <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {rows.map(([label, n]) => (
                  <div key={label} style={{ display: 'flex', gap: 8, fontSize: 12.5, lineHeight: 1.25 }}>
                    <span style={{ flex: 1, minWidth: 0, color: WS.inkDim }}>{label}</span>
                    <span style={{ fontFamily: WS_FONT.dot, fontSize: dz(17), lineHeight: 1 }}>{n}</span>
                  </div>
                ))}
                <div style={{ fontSize: 11, color: WS.inkDim }}>{s.bag} cards left in the Bag (tie-break)</div>
              </div>
              <div style={{ marginTop: 8 }}><Btn kind="glass" small onClick={() => setLook(id)}>Look at their Party</Btn></div>
            </div>
          )
        })}
      </div>
      <div style={{ flex: 'none', display: 'flex', gap: 8, padding: '8px 12px 10px', background: WS.glassRaised, borderTop: `3px solid ${getLook().s.rule}` }}>
        <Btn kind="glass" onClick={() => void game.leaveGame()} style={{ flex: 1 }}>Leave</Btn>
        {game.wingspanAmHost
          ? <Btn onClick={() => void game.wingspanMove(s => wingspanToLobby(s))} style={{ flex: 2 }}>Back to the lobby</Btn>
          : <div style={{ flex: 2, display: 'grid', placeItems: 'center', fontSize: 12.5, color: WS.inkDim, textAlign: 'center' }}>The host can start another game.</div>}
      </div>
      {look && <PartySheet st={st} id={look} onClose={() => setLook(null)} />}
    </WsScreen>
  )
}
