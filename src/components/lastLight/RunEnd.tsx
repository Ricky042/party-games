// The run's end: the lantern still burning (won) or gone out (lost), the Ascent as it went, and the team.
import type { LlState } from '../../types/lastLight'
import { dcCard } from '../../data/dcCards'
import { artImageUrl } from '../dc/CardArt'
import { seated } from '../../utils/lastLight/bonds'
import { Lantern } from './ClimbStrip'
import { corpsLight, corpsOfId, F, LL, seatLight } from './llLook'
import { Btn } from './Sheet'

export function RunEnd({ st, canAgain, onAgain, onLeave, leaveLabel }: { st: LlState; canAgain: boolean; onAgain: () => void; onLeave: () => void; leaveLabel: string }) {
  const won = st.phase === 'won'
  const ps = seated(st)
  return (
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, textAlign: 'center', paddingBottom: 12 }}>
      <div style={{ marginTop: 24, filter: won ? `drop-shadow(0 0 30px ${LL.flame})` : 'grayscale(1) brightness(.6)' }}><Lantern size={96} lit={won} /></div>
      <div>
        <h1 style={{ margin: 0, fontFamily: F.disp, fontWeight: 700, fontSize: 32, lineHeight: 1.1, color: won ? LL.flame : LL.ink }}>{won ? 'The light holds' : 'The last light goes out'}</h1>
        <p style={{ margin: '8px auto 0', maxWidth: 320, fontSize: 15, lineHeight: 1.45, color: LL.dim }}>
          {won ? `You climbed the whole Ascent${st.escaped.length ? `, though ${st.escaped.map(f => dcCard(f).name).join(' and ')} got away` : ''}.` : 'A Super-Villain outlasted his clock.'}
        </p>
      </div>
      <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', gap: 14, justifyContent: 'center' }}>
        {st.ascent.map((a, i) => {
          const beat = st.beaten.includes(a.foe), away = st.escaped.includes(a.foe)
          const light = corpsLight(corpsOfId(a.foe))
          return (
            <li key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, width: 80 }}>
              <span style={{ width: 60, height: 60, borderRadius: 30, overflow: 'hidden', boxShadow: `0 0 0 2px ${beat ? light : 'rgba(243,235,255,.2)'}` }}>
                <img src={artImageUrl(a.foe)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%', filter: beat ? undefined : 'grayscale(1) brightness(.5)' }} />
              </span>
              <span style={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.2 }}>{dcCard(a.foe).name}</span>
              <span style={{ fontFamily: F.num, fontWeight: 700, fontSize: 11, letterSpacing: '.08em', color: beat ? LL.good : away ? LL.danger : LL.dim }}>{beat ? 'Beaten' : away ? 'Got away' : i === st.at ? 'Outlasted you' : 'Not reached'}</span>
            </li>
          )
        })}
      </ol>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', maxWidth: 360 }}>
        {ps.map(p => (
          <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 12, background: 'rgba(243,235,255,.05)', textAlign: 'left' }}>
            <span style={{ width: 10, height: 10, borderRadius: 5, background: seatLight(p.seatIndex) }} />
            <span style={{ flex: 1, fontWeight: 600 }}>{p.name}</span>
            <span style={{ fontSize: 13, color: LL.dim }}>{p.commander ? dcCard(p.commander).name : ''}</span>
            <span style={{ fontFamily: F.num, fontSize: 13, color: LL.dim }}>{p.deck.length + p.hand.length + p.discard.length + p.inPlay.length} cards</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 'auto', width: '100%', maxWidth: 360, display: 'flex', gap: 10 }}>
        {canAgain && <Btn lit onPress={onAgain} style={{ flex: 1 }}>Climb again</Btn>}
        <Btn onPress={onLeave} style={{ flex: canAgain ? 'none' : 1 }}>{leaveLabel}</Btn>
      </div>
    </div>
  )
}
