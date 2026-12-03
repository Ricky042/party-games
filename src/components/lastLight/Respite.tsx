// The Respite between fights: the spoils (the beaten foe, as a Weapon in one deck or a Trophy for the Battery), a reward
// card to add, a card to thin into your Crypt, and a look at what's coming next. Everyone readies up; the host moves on.
import type { LlPlayer, LlState } from '../../types/lastLight'
import { CardFace } from '../dc/CardFace'
import { faceOf } from '../dc/view'
import { dcCard } from '../../data/dcCards'
import { llFoe } from '../../data/llFoes'
import { artImageUrl } from '../dc/CardArt'
import { bondN, seated } from '../../utils/lastLight/bonds'
import { batteryShown, LL_EXTRA_THIN, LL_REROLL } from '../../utils/lastLight/llLogic'
import { useBox } from './Hand'
import { Btn, Cap } from './Sheet'
import { bondAsk, bondLight, bondName, corpsLight, corpsOfId, F, LL, seatLight } from './llLook'

export interface RespiteActions {
  weapon: (on: boolean) => void
  pick: (inst: string) => void
  reroll: () => void
  thin: (inst: string) => void
  buyThin: () => void
  ready: (on: boolean) => void
  read: (inst: string) => void
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <h2 style={{ margin: 0, fontFamily: F.disp, fontWeight: 700, fontSize: 18, color: LL.ink }}>{title}</h2>
        {note && <span style={{ fontSize: 13, color: LL.dim }}>{note}</span>}
      </div>
      {children}
    </section>
  )
}

export function Respite({ st, me, act }: { st: LlState; me: LlPlayer; act: RespiteActions }) {
  const [ref, box] = useBox<HTMLDivElement>()
  const ps = seated(st)
  const next = st.ascent[st.at + 1]
  const nextFoe = next ? llFoe(next.foe) : null
  const battery = batteryShown(st)
  const freeThins = 1 + (me.mem.xthin ?? 0)
  const thinsLeft = freeThins - me.thins
  const claimers = ps.filter(p => p.weapon)
  const vp = st.spoils ? dcCard(st.spoils).vp ?? 1 : 0
  const tileW = Math.floor((box.w - 16) / 3)
  const locked = me.respiteDone
  return (
    <div ref={ref} style={{ display: 'flex', flexDirection: 'column', gap: 22, paddingBottom: 12 }}>
      {st.spoils ? (
        <Section title="The spoils" note={`${dcCard(st.spoils).name}, beaten`}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'stretch' }}>
            <div style={{ width: 70, flex: 'none' }}><CardFace card={faceOf(st.spoils)} variant="mini" onPress={() => act.read(st.spoils)} /></div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'center' }}>
              <Btn lit={me.weapon} disabled={locked} onPress={() => act.weapon(!me.weapon)} style={{ justifyContent: 'flex-start' }}>
                {me.weapon ? '✓ ' : ''}Take him as a Weapon
              </Btn>
              <span style={{ fontSize: 13, lineHeight: 1.35, color: LL.dim }}>
                {claimers.length
                  ? `${claimers.map(p => p.name).join(', ')} ${claimers.length === 1 ? 'wants' : 'want'} him; the first to claim gets him.`
                  : `Nobody takes him: he's a Trophy, +${vp} Charge for the Battery.`}
              </span>
            </div>
          </div>
        </Section>
      ) : (
        <div style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(255,95,111,.10)', boxShadow: 'inset 3px 0 0 #ff5f6f', fontSize: 14, lineHeight: 1.4 }}>
          {st.escaped.length ? `${dcCard(st.escaped[st.escaped.length - 1]).name} got away: no spoils this time.` : 'No spoils this time.'}
        </div>
      )}

      <Section title="A card for your deck" note={me.picked ? `${dcCard(me.picked.split('#')[0]).name} picked` : 'Pick one, or none'}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {me.rewards.map(c => (
            <div key={c} style={{ height: Math.max(120, Math.round(tileW * 1.15)), display: 'flex' }}>
              <CardFace card={faceOf(c)} variant="tile" selectable selected={me.picked === c} stamp="ADD" onPress={() => !locked && act.pick(c)} onRead={() => act.read(c)} style={{ flex: 1 }} />
            </div>
          ))}
        </div>
        {me.reserve.length > 0 && !me.mem.reroll && (
          <Btn disabled={locked || battery < LL_REROLL} onPress={act.reroll}>Three other cards · {LL_REROLL} Charge</Btn>
        )}
      </Section>

      <Section title="Thin your deck" note={thinsLeft > 0 ? `${thinsLeft} to go: tap a card to put it in your Crypt` : 'Done'}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {me.deck.map(c => (
            <div key={c} style={{ width: 62, height: 92, flex: 'none', overflow: 'hidden', opacity: thinsLeft > 0 && !locked ? 1 : 0.55 }}>
              <div style={{ width: 70, height: 104, transform: 'scale(.886)', transformOrigin: '0 0' }}>
                <CardFace card={faceOf(c)} variant="mini" onPress={() => (thinsLeft > 0 && !locked ? act.thin(c) : act.read(c))} />
              </div>
            </div>
          ))}
        </div>
        <Btn disabled={locked || battery < LL_EXTRA_THIN} onPress={act.buyThin}>Another thin · {LL_EXTRA_THIN} Charge</Btn>
      </Section>

      {nextFoe && next && (
        <Section title="Next" note={nextFoe.tier === 3 ? 'Super-Villain' : undefined}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button type="button" onClick={() => act.read(next.foe)} aria-label={`Read ${dcCard(next.foe).name}`}
              style={{ width: 64, height: 64, flex: 'none', borderRadius: 32, overflow: 'hidden', boxShadow: `0 0 0 2px ${corpsLight(corpsOfId(next.foe))}, 0 0 18px ${corpsLight(corpsOfId(next.foe))}88` }}>
              <img src={artImageUrl(next.foe)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%' }} />
            </button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: F.disp, fontWeight: 700, fontSize: 19 }}>{dcCard(next.foe).name}</div>
              <div style={{ fontSize: 13, color: LL.dim, lineHeight: 1.35 }}>{nextFoe.clock} rounds. Every round: {nextFoe.reactionText}</div>
            </div>
          </div>
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {nextFoe.bonds.map((b, i) => (
              <li key={i} style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 14, lineHeight: 1.35 }}>
                <span style={{ flex: 'none', width: 8, height: 8, borderRadius: 4, background: bondLight(b), transform: 'translateY(-1px)' }} />
                <b style={{ flex: 'none', fontFamily: F.num, color: bondLight(b) }}>{bondName(b)}</b>
                <span style={{ color: LL.ink }}>{bondAsk(b, bondN(b, ps.length))}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {ps.map(p => (
          <span key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 26, padding: '0 10px', borderRadius: 13, background: 'rgba(243,235,255,.06)', fontSize: 13 }}>
            <span style={{ width: 8, height: 8, borderRadius: 4, background: seatLight(p.seatIndex) }} />{p.name}
            <Cap style={{ color: p.respiteDone ? LL.good : LL.dim }}>{p.respiteDone ? 'ready' : 'resting'}</Cap>
          </span>
        ))}
      </div>
    </div>
  )
}
