// Duel for Middle-earth: reading things in full (R1 a card, R2 a Landmark, R3 an Alliance token), the Landmarks
// sheet (G), everything played (P1), the map (M1) and the room's menu.
import type { ReactNode } from 'react'
import type { Card, LotrState, Skill, TokenPower } from '../../types/lotr'
import { CARDS, LANDMARKS, ONCE_TOKENS, REGION_NAMES, SKILLS, TOKENS } from '../../data/lotrCards'
import { cardPrice, discardValue, landmarkPrice, opponentOf, regionsHeld, skillsOf } from '../../utils/lotrLogic'
import { AMBER, Coin, EMBER, Mark, RACE_MARK, REGION_MARK, SKILL_MARK, SideToken, Ui } from './Parts'
import { BandMark, Mini, PrintedCost } from './Table'
import { MapView } from './MapView'
import { CHAIN_NAME, RACE_NAME, SKILL_NAME, cardEffect, cardKind, cardTitle, costSentence, landmarkSentences } from './view'
import { SheetHead } from './SheetHead'
import type { MarkName } from './marks'

// ── an Alliance token as an icon formula (C4, R3) ───────────────────────────────────────────────────
const MiniColour = ({ t, children }: { t: string; children?: ReactNode }) => <span className={`mini t-${t}`}>{children}</span>
const Arrow = () => <Ui name="arrow" size={14} />
export function TokenFormula({ t }: { t: TokenPower }) {
  const m = (n: MarkName, s = 16) => <Mark name={n} size={s} />
  switch (t) {
    case 'elvesYellowAgain': return <><MiniColour t="yellow"><Coin size={10} /></MiniColour><Arrow /><Ui name="turn" size={20} /></>
    case 'elvesRedAnyRegion': return <><MiniColour t="red">{m('parts/banner', 12)}</MiniColour><Arrow /><Ui name="map" size={20} /></>
    case 'elvesAnySkill': return <>{m('skills/ruse', 14)}{m('skills/strength', 14)}{m('skills/courage', 14)}<span style={{ font: '800 13px var(--ui)' }}>…</span></>
    case 'dwarvesLandmarkNoExtra': return <><Ui name="tower" size={18} /><Arrow /><Coin size={18} n={0} /></>
    case 'dwarvesLandmarkAgain': return <><Ui name="tower" size={18} /><Arrow /><Ui name="turn" size={20} /></>
    case 'dwarvesGreenMoves': return <><MiniColour t="green">{m('races/dwarves', 12)}</MiniColour><Arrow />{m('parts/maneuverMove', 16)}{m('parts/maneuverMove', 16)}</>
    case 'hobbitsEagle': return <>{m('races/eagle', 26)}<span style={{ font: '800 16px var(--ui)' }}>=</span><Ui name="people" size={18} /></>
    case 'hobbitsBlueUnit': return <><MiniColour t="blue">{m('parts/ring', 12)}</MiniColour><Arrow /><Ui name="plus" size={14} /><span className="uf" /></>
    case 'hobbitsChainCoins': return <>{m('chains/horse', 18)}<Arrow /><Coin size={18} n={3} /></>
    case 'humansYellowQuest': return <><MiniColour t="yellow"><Coin size={10} /></MiniColour><Arrow /><Ui name="plus" size={14} />{m('parts/ring', 16)}</>
    case 'humansRedExtra': return <><MiniColour t="red">{m('parts/banner', 12)}</MiniColour><Arrow /><Ui name="plus" size={14} /><span className="uf" /></>
    case 'humansDiscardDouble': return <><i className="bk" style={{ width: 12, height: 16 }} /><Arrow /><Coin size={18} />×2</>
    case 'entsAgain': return <Ui name="turn" size={22} />
    case 'entsRemoveFortress': return <>{m('parts/fortress', 20)}<Ui name="close" size={14} color={EMBER} /></>
    case 'entsThreeActions': return <>{m('parts/maneuverRemoveUnit', 14)}<Coin size={14} n="−" />{m('parts/maneuverMove', 14)}<span style={{ font: '800 12px var(--ui)' }}>×3</span></>
    case 'wizardsQuest': return <>{m('parts/ring', 18)}{m('parts/ring', 18)}</>
    case 'wizardsUnits': return <><span className="uf" /><span className="uf" /></>
    case 'wizardsFromDiscard': return <><Ui name="cards" size={18} /><Arrow /><span className="chip" style={{ height: 22, padding: '0 6px', fontSize: 11 }}>free</span></>
  }
}

// ── R1, a card read ───────────────────────────────────────────────────────────────────────────────
export function CardRead({ st, me, c, top, compact, canTake, reveals, onPlay, onDiscard, onClose }: {
  st: LotrState; me: string; c: Card; top: (y: number) => string; compact: boolean; canTake: boolean; reveals: number
  onPlay?: () => void; onDiscard?: () => void; onClose: () => void
}) {
  const fellowship = st.players[me].side === 'fellowship'
  const price = cardPrice(st, me, c)
  const short = Math.max(0, price.total - st.players[me].coins)
  const cs = costSentence(st, me, c)
  const W = compact ? 120 : 160, H = compact ? 170 : 228
  return (
    <>
      <div className="dimmer" onClick={onClose} />
      <div className={`big t-${c.colour}`} style={{ left: (375 - W) / 2, top: top(compact ? 30 : 66), width: W, height: H, animation: 'lotr-rise 260ms cubic-bezier(.2,.8,.2,1) both' }}>
        <div className="bd" style={{ height: compact ? 70 : 98 }}>
          <BandMark c={c} size={compact ? 30 : 44} />
          {c.chainTo && <i className="chn"><Mark name={`chains/${c.chainTo}` as MarkName} size={compact ? 16 : 20} /></i>}
        </div>
        {c.regions && <div className="row" style={{ justifyContent: 'center', gap: 8, marginTop: compact ? 6 : 10, font: '700 12px var(--ui)' }}>
          {c.regions.map(r => <span key={r} className="row" style={{ gap: 3 }}><Mark name={REGION_MARK[r]} size={16} />{REGION_NAMES[r]}</span>)}
        </div>}
        <div className="row" style={{ justifyContent: 'center', gap: 4, marginTop: compact ? 8 : 14, flexWrap: 'wrap' }}><PrintedCost c={c} size={compact ? 16 : 22} /></div>
      </div>
      <div className="sheet plain" style={{ top: top(compact ? 220 : 318) }}>
        <div className="grab" />
        <div className="row"><div style={{ font: `400 ${compact ? 24 : 28}px/${compact ? 28 : 32}px var(--disp)`, flex: 1 }}>{cardTitle(c)}</div>
          <button className="iconbt" aria-label="Close" onClick={onClose}><Ui name="close" size={20} /></button></div>
        {!compact && <div className="sht" style={{ margin: '2px 0 8px' }}>{cardKind(c)}</div>}
        <div className="rd2">
          <div className="r"><span>{c.colour === 'blue' ? <SideToken side={st.players[me].side ?? 'fellowship'} size={20} /> : <Mini c={c} w={18} h={24} />}</span><div>{cardEffect(c, fellowship)}</div></div>
          <div className="r"><span><Mark name={c.skills?.[0] ? SKILL_MARK[c.skills[0]] : 'parts/coin'} size={18} /></span>
            <div>{cs.text} {cs.good && <b style={{ color: short ? EMBER : AMBER }}>{short ? `You're ${short} coin${short === 1 ? '' : 's'} short.` : cs.good}</b>}</div></div>
          {reveals > 0 && <div className="r"><span><i className="bk" style={{ width: 12, height: 16 }} /></span><div>Taking it turns over <b>{reveals} face-down card{reveals === 1 ? '' : 's'}</b> above it.</div></div>}
          {c.chainTo && <div className="r"><span><Mark name={`chains/${c.chainTo}` as MarkName} size={18} /></span><div>Gives you the <b>{CHAIN_NAME[c.chainTo]}</b>. A later card showing it costs nothing.</div></div>}
        </div>
        {canTake && (
          <div className="btns" style={{ marginTop: 10 }}>
            <button className="bt s" onClick={onDiscard}>Discard <Coin size={20} n={`+${discardValue(st, me)}`} /></button>
            <button className="bt p" onClick={onPlay} disabled={short > 0}>{short > 0 ? `Short by ${short}` : price.total === 0 ? 'Play · free' : `Play · ${price.total} coin${price.total === 1 ? '' : 's'}`}</button>
          </div>
        )}
      </div>
    </>
  )
}

// ── R2, a Landmark read ───────────────────────────────────────────────────────────────────────────
export function LandmarkRead({ st, me, id, top, canTake, onBuild, onClose }: {
  st: LotrState; me: string; id: string; top: (y: number) => string; canTake: boolean; onBuild?: () => void; onClose: () => void
}) {
  const lm = LANDMARKS[id]
  const them = opponentOf(st, me)
  const s = landmarkSentences(st, me, id)
  const mine = regionsHeld(st, me).includes(lm.region), theirs = regionsHeld(st, them).includes(lm.region)
  const where = mine && theirs ? `You and ${st.players[them].name} both hold ${REGION_NAMES[lm.region]}.`
    : mine ? `${REGION_NAMES[lm.region]} is already yours: the fortress keeps it, whatever happens to your units.`
    : theirs ? `${st.players[them].name} holds ${REGION_NAMES[lm.region]}: a fortress gives you a hold there too.`
    : `No one holds ${REGION_NAMES[lm.region]} yet: this lights its beacon for you.`
  return (
    <>
      <div className="dimmer" onClick={onClose} />
      <div className="plaque abs" style={{ left: 56, right: 56, top: top(96), height: 200, zIndex: 30, animation: 'lotr-land 420ms cubic-bezier(.3,1.4,.5,1) both', ['--fy' as string]: '-60px' }}>
        <div style={{ width: 64, height: 64, margin: '0 auto', borderRadius: '50%', background: '#E9E3D6', color: '#1E1C1A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ui name="tower" size={34} /></div>
        <div style={{ font: '400 28px/32px var(--disp)', marginTop: 12 }}>{lm.name}</div>
        <div className="row" style={{ justifyContent: 'center', gap: 6, marginTop: 10 }}><Mark name={REGION_MARK[lm.region]} size={16} color="#BCB6AB" /><span className="sht">{REGION_NAMES[lm.region]}</span></div>
      </div>
      <div className="sheet plain" style={{ top: top(318) }}>
        <div className="grab" />
        <div style={{ font: '400 26px/30px var(--disp)' }}>{lm.name}</div>
        <div className="sht" style={{ margin: '2px 0 8px' }}>A Landmark · {REGION_NAMES[lm.region]}</div>
        <div className="rd2">
          <div className="r"><span><Mark name="parts/fortress" size={18} /></span><div>{s.places}</div></div>
          <div className="r"><span><Mark name={SKILL_MARK[lm.skills[0]]} size={18} /></span><div>{s.cost} <b style={{ color: s.short ? EMBER : AMBER }}>{s.total === 0 ? 'For you: free.' : `For you: ${s.total} coin${s.total === 1 ? '' : 's'}${s.short ? `, ${s.short} short` : ''}.`}</b></div></div>
          <div className="r"><span><Mark name="parts/banner" size={18} /></span><div>{where}</div></div>
        </div>
        <div className="btns" style={{ marginTop: 10 }}>
          <button className="bt s" aria-label="Back" onClick={onClose}><Ui name="back" size={20} /></button>
          {canTake && <button className="bt p" onClick={onBuild} disabled={s.short > 0}>{s.short > 0 ? `Short by ${s.short}` : s.total === 0 ? 'Build · free' : `Build · ${s.total} coin${s.total === 1 ? '' : 's'}`}</button>}
        </div>
      </div>
    </>
  )
}

// ── R3, an Alliance token read ─────────────────────────────────────────────────────────────────────
export function TokenRead({ t, owner, top, onClose }: { t: TokenPower; owner: string; top: (y: number) => string; onClose: () => void }) {
  const tok = TOKENS[t]
  return (
    <>
      <div className="dimmer" onClick={onClose} />
      <div className="abs" style={{ left: 0, right: 0, top: top(110), display: 'flex', justifyContent: 'center', zIndex: 30 }}>
        <div className="seal sel fx" style={{ width: 150, height: 150, animation: 'lotr-flip 420ms cubic-bezier(.2,.8,.2,1) both' }}>
          <Mark name={RACE_MARK[t === 'hobbitsEagle' ? 'eagle' : tok.race]} size={52} /><b style={{ font: '700 14px var(--ui)' }}>{RACE_NAME[tok.race]}</b>
        </div>
      </div>
      <div className="sheet plain" style={{ top: top(360) }}>
        <div className="grab" />
        <div style={{ font: '400 26px/30px var(--disp)' }}>{RACE_NAME[tok.race]} Alliance</div>
        <div className="sht" style={{ margin: '2px 0 8px' }}>{owner}'s Alliance token · {RACE_NAME[tok.race]}</div>
        <div className="rd2">
          <div className="r"><span style={{ width: 'auto' }}><span className="row" style={{ gap: 2 }}><TokenFormula t={t} /></span></span><div>{tok.text}</div></div>
          <div className="r"><span><Ui name="people" size={18} /></span><div>{ONCE_TOKENS.includes(t) ? 'Its power acted once, when it was taken.' : 'Its power lasts the game.'} Tokens do not count as a Race symbol, except the Eagle.</div></div>
        </div>
        <div className="btns" style={{ marginTop: 10 }}><button className="bt s" style={{ flex: 1 }} onClick={onClose}>Close</button></div>
      </div>
    </>
  )
}

// ── the Landmarks sheet (G): the three face up, with their cost for you ─────────────────────────────
export function LandmarksSheet({ st, me, top, onRead, onClose }: { st: LotrState; me: string; top: (y: number) => string; onRead: (id: string) => void; onClose: () => void }) {
  const them = opponentOf(st, me)
  const built = (pid: string) => st.players[pid].landmarks.map(id => LANDMARKS[id].name).join(', ') || 'none yet'
  return (
    <>
      <div className="dimmer" onClick={onClose} />
      <div className="sheet plain" style={{ top: top(250) }}>
        <SheetHead lead={<span className="chip" style={{ height: 40 }}><Ui name="tower" size={18} /></span>} title="Landmarks" sub={st.landmarksOpen.length ? 'Face up now. A new one comes only with a new chapter.' : 'None face up until the next chapter.'} onClose={onClose} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
          {st.landmarksOpen.map(id => {
            const lm = LANDMARKS[id]
            const p = landmarkPrice(st, me, id)
            return (
              <button key={id} className="opt" onClick={() => onRead(id)} style={{ background: 'linear-gradient(#4A4A5C,#34344A)', boxShadow: '0 4px 0 #08090F' }}>
                <span style={{ width: 40, height: 40, borderRadius: '50%', background: '#E9E3D6', color: '#1E1C1A', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Ui name="tower" size={20} /></span>
                <div style={{ flex: 1 }}><div style={{ font: '400 18px/22px var(--disp)' }}>{lm.name}</div>
                  <span className="sht row" style={{ gap: 4 }}><Mark name={REGION_MARK[lm.region]} size={14} />{REGION_NAMES[lm.region]}{lm.units ? ` · ${lm.units} unit${lm.units === 1 ? '' : 's'}` : ''}</span></div>
                <span className="chip" style={{ background: '#1E1C1A' }}>{p.total === 0 ? 'Free' : <><Coin size={16} n={p.total} /></>}</span>
              </button>
            )
          })}
        </div>
        <div className="sht" style={{ marginTop: 14 }}>Built · you: {built(me)} · {st.players[them].name}: {built(them)}</div>
      </div>
    </>
  )
}

// ── P1, everything played ─────────────────────────────────────────────────────────────────────────
const COLOURS = ['grey', 'yellow', 'blue', 'green', 'red', 'purple'] as const
const COLOUR_MARK: Record<(typeof COLOURS)[number], MarkName> = {
  grey: 'skills/strength', yellow: 'parts/coin', blue: 'parts/ring', green: 'races/humans', red: 'parts/banner', purple: 'parts/maneuverMove',
}
export function PlayedView({ st, me, top, onCard, onToken }: { st: LotrState; me: string; top: (y: number) => string; onCard: (c: Card) => void; onToken: (t: TokenPower, owner: string) => void }) {
  const them = opponentOf(st, me)
  const sk = (pid: string) => skillsOf(st.players[pid])
  const mine = sk(me), theirs = sk(them)
  const choiceOf = (s: Skill, x: ReturnType<typeof skillsOf>) => x.choices.filter(c => c.length < 5 && c.includes(s)).length
  const anyOf = (x: ReturnType<typeof skillsOf>) => x.choices.some(c => c.length === 5)
  const cell = (s: Skill, x: ReturnType<typeof skillsOf>) => {
    const n = x.fixed[s], c = choiceOf(s, x)
    return <span style={n || c ? undefined : { opacity: 0.3 }}>{n}{c ? <span style={{ color: AMBER, fontSize: 14 }}>{`+${c}*`}</span> : null}</span>
  }
  const byColour = (pid: string) => Object.fromEntries(COLOURS.map(t => [t, st.players[pid].cards.filter(id => CARDS[id]?.colour === t).length]))
  const stacks = (pid: string, side: 'fellowship' | 'sauron') => {
    const cc = byColour(pid)
    return (
      <div className="row" style={{ gap: 12 }}>
        <SideToken side={side} size={24} />
        {COLOURS.map(t => {
          const last = [...st.players[pid].cards].reverse().find(id => CARDS[id]?.colour === t)
          return (
            <button key={t} className={`stk${cc[t] ? '' : ' z'}`} disabled={!last} onClick={() => last && onCard(CARDS[last])} aria-label={`${cc[t]} ${t} cards`}>
              <span className={`mini t-${t}`}><Mark name={COLOUR_MARK[t]} size={12} /></span>{cc[t]}
            </button>
          )
        })}
      </div>
    )
  }
  const chains = (pid: string) => st.players[pid].cards.map(id => CARDS[id]?.chainTo).filter(Boolean) as string[]
  const chainRow = (pid: string, side: 'fellowship' | 'sauron') => (
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><SideToken side={side} size={24} />
      {chains(pid).length ? chains(pid).map(c => <span key={c} title={CHAIN_NAME[c]} style={{ width: 34, height: 34, borderRadius: '50%', background: '#E9E3D6', color: '#1E1C1A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Mark name={`chains/${c}` as MarkName} size={18} /></span>)
        : <span className="sht">none</span>}
    </div>
  )
  const tokenRow = (pid: string, side: 'fellowship' | 'sauron') => (
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><SideToken side={side} size={24} />
      {st.players[pid].tokens.length ? st.players[pid].tokens.map(t => (
        <button key={t} onClick={() => onToken(t, st.players[pid].name)} aria-label={`${RACE_NAME[TOKENS[t].race]} token`}
          style={{ width: 34, height: 34, borderRadius: '50%', background: 'radial-gradient(circle at 50% 35%,#3A3A50,#24243A)', border: '1.5px solid rgba(243,238,228,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Mark name={RACE_MARK[t === 'hobbitsEagle' ? 'eagle' : TOKENS[t].race]} size={18} />
        </button>
      )) : <span className="sht">none</span>}
    </div>
  )
  const sideMe = st.players[me].side ?? 'fellowship', sideThem = st.players[them].side ?? 'sauron'
  const star = anyOf(mine) || anyOf(theirs) || mine.choices.length || theirs.choices.length
  return (
    <>
      <div className="abs sky" style={{ height: '100%', background: 'linear-gradient(#0E1222 0 16%,#161B31 16%)' }} />
      <div className="abs" style={{ left: 16, right: 16, top: top(56), bottom: 'calc(var(--safe-bottom) + 50px)', overflowY: 'auto' }}>
        <div style={{ font: '400 28px var(--disp)' }}>Everything played</div>
        <div className="tbl" style={{ marginTop: 12 }}>
          <span />
          <span className="row" style={{ gap: 6 }}><SideToken side={sideMe} size={26} /><b style={{ font: '700 14px var(--ui)' }}>You</b></span>
          <span className="row" style={{ gap: 6 }}><SideToken side={sideThem} size={26} /><b style={{ font: '700 14px var(--ui)' }}>{st.players[them].name}</b></span>
          {SKILLS.map(s => (
            <span key={s} style={{ display: 'contents' }}>
              <span className="row" style={{ justifyContent: 'flex-start', gap: 8, font: '600 13px var(--ui)', color: '#BCB6AB' }}><Mark name={SKILL_MARK[s]} size={20} />{SKILL_NAME[s]}</span>
              {cell(s, mine)}{cell(s, theirs)}
            </span>
          ))}
          <span className="row" style={{ justifyContent: 'flex-start', gap: 8, font: '600 13px var(--ui)', color: '#BCB6AB' }}><Coin size={20} />Coins</span>
          <span>{st.players[me].coins}</span><span>{st.players[them].coins}</span>
        </div>
        {star ? <div className="sht" style={{ fontSize: 12, marginTop: 6 }}>* a card that gives one of several skills, your choice each time{anyOf(mine) || anyOf(theirs) ? '; the Elves’ token gives any one skill' : ''}</div> : null}
        <div className="sht" style={{ marginTop: 14 }}>Cards by colour</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 10 }}>{stacks(me, sideMe)}{stacks(them, sideThem)}</div>
        <div className="sht" style={{ marginTop: 16 }}>Chains held: a card showing one of these is free</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>{chainRow(me, sideMe)}{chainRow(them, sideThem)}</div>
        <div className="sht" style={{ marginTop: 16 }}>Alliance tokens</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8, paddingBottom: 16 }}>{tokenRow(me, sideMe)}{tokenRow(them, sideThem)}</div>
      </div>
    </>
  )
}

// ── M1, the map ───────────────────────────────────────────────────────────────────────────────────
export function MapScreen({ st, me, top, mapH, landed, beat }: { st: LotrState; me: string; top: (y: number) => string; mapH: number; landed?: Parameters<typeof MapView>[0]['landed']; beat?: (h: number) => ReactNode }) {
  const them = opponentOf(st, me)
  const sideMe = st.players[me].side ?? 'fellowship'
  return (
    <>
      <div className="abs sky" style={{ height: '100%', background: 'linear-gradient(#0E1222 0 20%,#161B31 20% 60%,#1A1A1E 60%)' }} />
      <div className="abs row" style={{ left: 16, right: 16, top: top(52), height: 44 }}>
        <b style={{ font: '400 28px var(--disp)', fontWeight: 400 }}>Middle-earth</b>
        <span style={{ marginLeft: 'auto', font: '600 13px/16px var(--ui)', textAlign: 'right', color: '#BCB6AB' }}>
          You hold <b style={{ color: AMBER }}>{regionsHeld(st, me).length}</b> of 7<br />{st.players[them].name} <b style={{ color: EMBER }}>{regionsHeld(st, them).length}</b>
        </span>
      </div>
      {/* a map beat arriving while you're here plays in place, no sheet (MAP_BEATS.md) */}
      {beat ? <div style={{ position: 'absolute', left: 16, top: top(130), width: 343, height: mapH }}>{beat(mapH)}</div>
        : <MapView st={st} me={me} them={them} w={343} h={mapH} pins fires landed={landed} style={{ left: 16, top: top(130) }} />}
      <div className="abs" style={{ left: 16, right: 16, top: `calc(${top(130)} + ${mapH + 20}px)`, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', font: '500 13px/18px var(--ui)', color: '#BCB6AB' }}>
        <span className="row" style={{ gap: 8 }}><span className={sideMe === 'fellowship' ? 'uf' : 'us'} />Your units</span>
        <span className="row" style={{ gap: 8 }}><span className={sideMe === 'fellowship' ? 'us' : 'uf'} />{st.players[them].name}'s units</span>
        <span className="row" style={{ gap: 8 }}><Mark name="parts/fortress" size={16} color={sideMe === 'fellowship' ? '#B6CFEA' : '#E5664A'} />Fortress</span>
        <span className="row" style={{ gap: 8 }}><Ui name="tower" size={16} />Landmark to take</span>
        <span className="row" style={{ gap: 8, gridColumn: '1 / 3' }}><Mark name="parts/banner" size={16} />A lit beacon is a Region held. Seven wins.</span>
      </div>
    </>
  )
}

// ── the room's menu (not in the frames: every game needs a way out) ───────────────────────────────
export function MenuSheet({ code, isHost, top, onRules, onLeave, onClose }: { code: string; isHost: boolean; top: (y: number) => string; onRules: () => void; onLeave: () => void; onClose: () => void }) {
  return (
    <>
      <div className="dimmer" onClick={onClose} />
      <div className="sheet plain" style={{ top: top(420) }}>
        <SheetHead title="Menu" sub={`Room ${code}`} onClose={onClose} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          <button className="opt" onClick={onRules}><Ui name="cards" size={20} />How to play</button>
          <button className="opt" onClick={onLeave} style={{ color: EMBER }}><Ui name="close" size={20} />{isHost ? 'Close the room' : 'Leave the room'}</button>
        </div>
        <div className="sht" style={{ marginTop: 10 }}>Leaving keeps your seat: open the app again and you're back at the table.</div>
      </div>
    </>
  )
}

export function RulesSheet({ top, onClose }: { top: (y: number) => string; onClose: () => void }) {
  const p = { margin: '0 0 10px', font: '500 14px/20px var(--ui)' } as const
  return (
    <>
      <div className="dimmer" onClick={onClose} />
      <div className="sheet plain" style={{ top: top(90), display: 'flex', flexDirection: 'column' }}>
        <SheetHead title="How to play" onClose={onClose} />
        <div style={{ overflowY: 'auto', marginTop: 10, flex: 1 }}>
          <p style={p}>Three chapters of 20 cards. On your turn take a card nothing covers and play it (pay its coins, plus 1 coin for each skill you lack; free with its chaining symbol) or discard it for coins (1, 2, 3 by chapter). Or build a face-up Landmark.</p>
          <p style={p}><b>Win at once</b> three ways: the Quest (Frodo and Sam reach Mount Doom; the Nazgûl catch them), six different Race symbols on your green cards, or being present in all seven Regions. Otherwise, after chapter III, most Regions held wins.</p>
          <p style={p}>Grey cards give skills each turn. Yellow: coins. Blue: Quest steps. Green: a Race; two of one Race, or three different (once a game), bring an Alliance token. Red: units in one of two Regions. Purple (chapter III): move units, cost your opponent coins, remove enemy units.</p>
          <p style={p}>Units arriving where the enemy has units remove one of each until one side is gone. Fortresses don't fight and can't be removed by units. Every third Quest step has a bonus: a coin, a unit, another turn, an enemy fortress removed.</p>
        </div>
      </div>
    </>
  )
}

