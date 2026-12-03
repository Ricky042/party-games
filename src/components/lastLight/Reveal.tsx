// The reveal: the round's one big moment. The foe in his light, then each Bond's ring filling to what the team did,
// the ones broken flaring out, then the outcome (another round, beaten, got away, or the run lost). ll.css times it;
// under reduced motion it all simply shows.
import type { CSSProperties } from 'react'
import type { LlState } from '../../types/lastLight'
import { dcCard } from '../../data/dcCards'
import { llFoe } from '../../data/llFoes'
import { artImageUrl } from '../dc/CardArt'
import { bondLight, bondName, corpsLight, corpsOfId, F, LL, safeBottom, safeTop } from './llLook'
import { Btn } from './Sheet'

const R = 34, C = 2 * Math.PI * R

export function Reveal({ st, onDone }: { st: LlState; onDone: () => void }) {
  const rv = st.reveal
  if (!rv) return null
  const foe = llFoe(rv.foe)
  const name = dcCard(rv.foe).name
  const light = corpsLight(corpsOfId(rv.foe))
  const earlier = st.fight?.foe === rv.foe ? st.fight.broken.filter(i => !rv.broke.includes(i)) : []
  const sector = st.ascent.find(a => a.foe === rv.foe)?.sector
  const boss = st.ascent.find(a => llFoe(a.foe).tier === 3 && a.sector === sector)
  const outcome = {
    beaten: { title: `${name} is beaten`, sub: 'Every Bond broken. Rest, then climb on.', color: LL.good },
    escaped: { title: `${name} got away`, sub: `He rides with ${boss ? dcCard(boss.foe).name : 'the Super-Villain'} now: his Reaction joins that fight.`, color: LL.danger },
    lost: { title: 'The last light goes out', sub: `${name} outlasted you. The run is over.`, color: LL.danger },
    on: {
      title: rv.broke.length ? `${rv.broke.length === 1 ? 'A Bond' : rv.broke.length + ' Bonds'} broken` : 'No Bond broke',
      sub: st.fight ? `${st.fight.clock} ${st.fight.clock === 1 ? 'round' : 'rounds'} left before he ${foe.tier === 3 ? 'wins' : 'gets away'}.` : '',
      color: rv.broke.length ? LL.flame : LL.dim,
    },
  }[rv.outcome]
  const n = foe.bonds.length
  return (
    <div className="ll-fade-in" role="dialog" aria-modal aria-label={`Round ${rv.round}: ${outcome.title}`}
      style={{ position: 'absolute', inset: 0, zIndex: 60, display: 'flex', flexDirection: 'column', background: 'radial-gradient(120% 80% at 50% 30%, #1d1030, #07050d 75%)', ['--n' as string]: n } as CSSProperties}>
      <div className={`ll-rv-foe ${rv.outcome}`} aria-hidden style={{ position: 'absolute', inset: '0 0 40% 0' }}>
        <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(70% 60% at 50% 45%, ${light}66, transparent 70%)` }} />
        <img src={artImageUrl(rv.foe, true)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 22%',
          maskImage: 'linear-gradient(180deg, transparent, #000 18%, #000 50%, transparent)', WebkitMaskImage: 'linear-gradient(180deg, transparent, #000 18%, #000 50%, transparent)' }} />
      </div>
      <div style={{ position: 'relative', flex: 'none', paddingTop: `calc(${safeTop} + 18px)`, textAlign: 'center' }}>
        <div style={{ fontFamily: F.num, fontWeight: 600, fontSize: 13, letterSpacing: '.14em', color: LL.dim }}>Round {rv.round} · the reveal</div>
        <div style={{ fontFamily: F.disp, fontWeight: 700, fontSize: 28, color: LL.ink, textShadow: `0 0 20px ${light}` }}>{name}</div>
      </div>
      <div style={{ flex: 1 }} />
      <div style={{ position: 'relative', flex: 'none', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px 10px', padding: '0 12px' }}>
        {foe.bonds.map((b, i) => {
          const v = rv.values[i] ?? 0, need = Math.max(1, rv.needs[i] ?? 1)
          const now = rv.broke.includes(i), before = earlier.includes(i)
          const bl = bondLight(b)
          return (
            <div key={i} className="ll-rv-socket" style={{ ['--i' as string]: i, width: 84, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 } as CSSProperties}>
              <div style={{ position: 'relative', width: 84, height: 84 }}>
                <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden style={{ overflow: 'visible' }}>
                  <circle cx="42" cy="42" r={R} fill="rgba(8,6,15,.7)" stroke="rgba(243,235,255,.14)" strokeWidth="6" />
                  <circle className="ll-rv-fill" cx="42" cy="42" r={R} fill="none" stroke={before ? 'rgba(243,235,255,.3)' : bl} strokeWidth="6" strokeLinecap="round"
                    transform="rotate(-90 42 42)" style={{ ['--len' as string]: `${(before ? 1 : Math.min(1, v / need)) * C}` } as CSSProperties} />
                  {now && <circle className="ll-rv-broke" cx="42" cy="42" r={R} fill={bl} fillOpacity=".35" stroke={bl} strokeWidth="3" style={{ transformOrigin: '42px 42px', ['--i' as string]: i } as CSSProperties} />}
                </svg>
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.num, fontWeight: 700, fontSize: 20, color: now ? bl : before ? LL.dim : LL.ink }}>
                  {before ? '✓' : <>{v}<span style={{ fontSize: 12, color: LL.dim }}>/{rv.needs[i]}</span></>}
                </div>
              </div>
              <span style={{ fontFamily: F.num, fontWeight: 700, fontSize: 12, letterSpacing: '.06em', color: now ? bl : LL.dim }}>{now ? 'Broken' : bondName(b)}</span>
            </div>
          )
        })}
      </div>
      <div className="ll-rv-out" style={{ position: 'relative', flex: 'none', padding: `22px 20px calc(${safeBottom} + 16px)`, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
        <div style={{ fontFamily: F.disp, fontWeight: 700, fontSize: 26, lineHeight: 1.1, color: outcome.color }}>{outcome.title}</div>
        <div style={{ maxWidth: 340, fontSize: 15, lineHeight: 1.4, color: LL.ink }}>{outcome.sub}</div>
        {rv.refunds > 0 && <div style={{ fontSize: 13, color: LL.dim }}>A claim on the Line-Up came too late: {rv.refunds} Charge went to the Battery.</div>}
        <Btn lit onPress={onDone} style={{ marginTop: 8, minWidth: 200 }}>{rv.outcome === 'on' ? 'Next round' : rv.outcome === 'lost' ? 'See the run' : 'Go on'}</Btn>
      </div>
    </div>
  )
}
