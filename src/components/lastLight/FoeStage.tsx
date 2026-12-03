// The foe's stage: its picture full-bleed in its Corps' glow, the name plate, the clock ring (rounds left), the printed
// Reaction, a Super-Villain's passive with its count, villains riding with him, and the Bond sockets across the foot.
import { useState } from 'react'
import type { LlState } from '../../types/lastLight'
import { dcCard } from '../../data/dcCards'
import { WL_COLOURS } from '../../data/dcWolCards'
import { llFoe } from '../../data/llFoes'
import { artImageUrl } from '../dc/CardArt'
import { bondN, playsLeft, readFight, seated } from '../../utils/lastLight/bonds'
import { LL_SHIELD } from '../../utils/lastLight/llLogic'
import { bondAsk, bondName, corpsLight, corpsName, corpsOfId, F, LL } from './llLook'
import { Socket } from './Bonds'
import { viewW } from '../../design/simulate'

/** The clock: a ring of pips, one per round it started with, the ones left lit. */
function ClockRing({ left, of, light }: { left: number; of: number; light: string }) {
  const n = Math.max(of, left)
  return (
    <div aria-label={`${left} ${left === 1 ? 'round' : 'rounds'} left`} style={{ position: 'relative', width: 52, height: 52, flex: 'none' }}>
      <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden>
        <circle cx="26" cy="26" r="24" fill="rgba(8,6,15,.78)" />
        {Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2 - Math.PI / 2
          const on = i < left
          return <circle key={i} cx={26 + Math.cos(a) * 19} cy={26 + Math.sin(a) * 19} r="3.2" fill={on ? (left <= 1 ? LL.danger : light) : 'rgba(243,235,255,.16)'} />
        })}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>
        <span style={{ fontFamily: F.num, fontWeight: 700, fontSize: 18, color: left <= 1 ? LL.danger : LL.ink }}>{left}</span>
      </div>
    </div>
  )
}

export function FoeStage({ st, height, onReadFoe }: { st: LlState; height: number; onReadFoe: (id: string) => void }) {
  const [asked, setAsked] = useState<number | null>(null)
  const fight = st.fight
  if (!fight) return null
  const foe = llFoe(fight.foe)
  const card = dcCard(foe.id)
  const colour = corpsOfId(foe.id)
  const light = corpsLight(colour)
  const ps = seated(st)
  const reads = readFight(st)
  const compact = height < 260
  const socket = Math.max(50, Math.min(68, Math.floor((Math.min(viewW(), 480) - 24) / Math.max(4, foe.bonds.length)) - 8))
  const left = playsLeft(st)
  const raidDone = foe.passive === 'raid'
  const shown = asked !== null && foe.bonds[asked] ? asked : null
  return (
    <section aria-label={`${card.name}, ${fight.clock} rounds left`} style={{ position: 'relative', height, flex: 'none', overflow: 'hidden' }}>
      {/* the glow, then the picture */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: `radial-gradient(80% 70% at 50% 40%, ${light}55, transparent 70%)` }} />
      <button type="button" onClick={() => onReadFoe(foe.id)} aria-label={`Read ${card.name}`} style={{ position: 'absolute', inset: 0 }}>
        <img src={artImageUrl(foe.id, true)} alt="" draggable={false}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 22%',
            maskImage: 'linear-gradient(180deg, transparent 0, #000 12%, #000 52%, transparent 96%)', WebkitMaskImage: 'linear-gradient(180deg, transparent 0, #000 12%, #000 52%, transparent 96%)' }} />
      </button>
      <div aria-hidden style={{ position: 'absolute', inset: '0 0 auto 0', height: 130, background: 'linear-gradient(180deg, rgba(8,6,15,.82), rgba(8,6,15,.45) 55%, transparent)', pointerEvents: 'none' }} />
      {/* the plate and the clock */}
      <div style={{ position: 'absolute', left: 12, right: 12, top: 8, display: 'flex', alignItems: 'flex-start', gap: 8, pointerEvents: 'none' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: F.disp, fontWeight: 700, fontSize: compact ? 20 : 25, lineHeight: 1.05, color: LL.ink, textShadow: `0 2px 10px #000, 0 0 18px ${light}88` }}>{card.name}</div>
          <div style={{ marginTop: 3, fontFamily: F.num, fontWeight: 600, fontSize: 12, letterSpacing: '.1em', color: light, textShadow: '0 1px 6px #000' }}>
            {colour ? WL_COLOURS[colour].corps : ''}{foe.tier === 3 ? ' · Super-Villain' : ''} · round {fight.round}
          </div>
        </div>
        <ClockRing left={fight.clock} of={foe.clock} light={light} />
      </div>
      {/* the Reaction band, the passive, the riders */}
      <div style={{ position: 'absolute', left: 12, right: 12, top: compact ? 58 : 66, display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-start', pointerEvents: 'none' }}>
        <div style={{ maxWidth: '86%', padding: '5px 9px', borderRadius: 9, background: 'rgba(8,6,15,.78)', boxShadow: `inset 3px 0 0 ${LL.danger}`, fontSize: 12.5, lineHeight: 1.3, color: LL.ink }}>
          <span style={{ fontFamily: F.num, fontWeight: 700, letterSpacing: '.06em', color: '#ffb3bb' }}>Every round </span>
          {foe.reactionText}{fight.riders.length ? ` Riding with him: ${fight.riders.map(r => dcCard(r).name).join(', ')}, theirs too.` : ''}
          <span style={{ color: LL.dim }}> Stop it with a Defense or {LL_SHIELD} Charge.</span>
        </div>
        {foe.passive && !compact && (
          <div style={{ maxWidth: '86%', padding: '5px 9px', borderRadius: 9, background: 'rgba(8,6,15,.78)', boxShadow: `inset 3px 0 0 ${light}`, fontSize: 12.5, lineHeight: 1.3 }}>
            {foe.passive === 'krona' && <><b style={{ fontFamily: F.num, color: light }}>{left === Infinity ? '' : left}</b> cards left to play this round between you. </>}
            {foe.passive === 'relic' && st.dark.length > 0 && <><b style={{ color: light }}>Dark now: {st.dark.map(corpsName).join(', ')}.</b> </>}
            {raidDone && <><b style={{ fontFamily: F.num, color: light }}>{fight.raid}</b> Power poured in so far. </>}
            <span style={{ color: LL.dim }}>{foe.passiveText}</span>
          </div>
        )}
      </div>
      {/* the Bonds */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        {shown !== null && (
          <div className="ll-fade-in" style={{ maxWidth: '92%', padding: '6px 10px', borderRadius: 10, background: 'rgba(8,6,15,.88)', boxShadow: `inset 0 0 0 1px ${LL.edge}`, fontSize: 13, lineHeight: 1.3, textAlign: 'center' }}>
            <b style={{ fontFamily: F.num }}>{bondName(foe.bonds[shown])}</b> · {fight.broken.includes(shown) ? 'Broken.' : bondAsk(foe.bonds[shown], bondN(foe.bonds[shown], ps.length))}
          </div>
        )}
        <div role="list" aria-label="Bonds" style={{ display: 'flex', justifyContent: 'center', gap: 6, padding: '0 8px' }}>
          {foe.bonds.map((b, i) => (
            <Socket key={i} bond={b} read={reads[i]} broken={fight.broken.includes(i)} players={ps} size={compact ? Math.min(socket, 54) : socket}
              active={shown === i} onPress={() => setAsked(shown === i ? null : i)} />
          ))}
        </div>
      </div>
    </section>
  )
}
