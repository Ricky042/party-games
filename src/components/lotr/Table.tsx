// Duel for Middle-earth: the table (frames T1, T1s, O1; spec E): the night sky carrying the three ways to win, the
// chapter's structure map, the front cards, the tray and the tab bar.
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Card, LotrState, Race, Region, Side } from '../../types/lotr'
import { CARDS, RACES, REGIONS } from '../../data/lotrCards'
import { AGE_SPAN } from '../duel/shapes'
import { distinctRaces, isPresent, raceSymbols, regionsHeld } from '../../utils/lotrLogic'
import { AMBER, Brazier, Coin, EMBER, Mark, RACE_MARK, REGION_MARK, SKILL_MARK, SideToken, Stars, Ui } from './Parts'
import { Road, roadPositions } from './Road'
export { roadX, roadY, roadPositions } from './Road'
import type { MarkName } from './marks'

export const sideMark = (s: Side) => (s === 'fellowship' ? 'fellowship' : 'sauron')

// ── the sky (B), deepening by chapter (J: only the bands change) ───────────────────────────────────
const BANDS: Record<1 | 2 | 3, string[]> = {
  1: ['#1A2036', '#232A45', '#33395A', '#4F4566', '#735468'],
  2: ['#0E1222', '#161B31', '#232842', '#3A3350', '#55405A'],
  3: ['#080B17', '#0F1328', '#191C35', '#2A2440', '#402C44'],
}
export const skyGradient = (ch: 1 | 2 | 3) => {
  const b = BANDS[ch]
  return `linear-gradient(${b[0]} 0 34%,${b[1]} 34% 54%,${b[2]} 54% 70%,${b[3]} 70% 84%,${b[4]} 84%)`
}

export interface HeroProps {
  st: LotrState
  me: string
  them: string
  /** shown positions (animated by the screen; default: the state's) */
  hob?: number
  naz?: number
  ghost?: number | null
  /** extra layers drawn in the sky's coordinate space (bursts, washes) */
  children?: ReactNode
  top: (y: number) => string
  /** braziers flaring now (M13): race or region ids */
  flaring?: string[]
  dousing?: string[]
  onMenu?: () => void
  coinsTick?: boolean
}

/** The sky block, 0 to 320 at 812 (heroV1): opponent line, Race and Region braziers, panorama, the road. */
export function Hero({ st, me, them, hob: hobIn, naz: nazIn, ghost, children, top, flaring = [], dousing = [], onMenu, coinsTick }: HeroProps) {
  const sideMe = st.players[me]?.side ?? 'fellowship'
  const fellowship = sideMe === 'fellowship' ? me : them
  const sauron = sideMe === 'fellowship' ? them : me
  const pos = roadPositions(st, fellowship, sauron)
  const hob = hobIn ?? pos.hob
  const naz = nazIn ?? pos.naz
  const y0 = 282
  const Y = (y: number) => top(y)
  const opp = st.players[them]
  const meP = st.players[me]
  const races = (pid: string) => new Set(raceSymbols(st.players[pid]).races)
  const myR = races(me), thR = races(them)
  const rState = (r: Race): 'you' | 'them' | null => (myR.has(r) ? 'you' : thR.has(r) ? 'them' : null)
  const gState = (r: Region): 'you' | 'them' | null => (isPresent(st, me, r) ? 'you' : isPresent(st, them, r) ? 'them' : null)
  const both = (a: boolean, b: boolean) => a && b
  const gap = hob - naz
  const ch = st.chapter

  const cnt = (icon: 'people' | 'banner', a: number, b: number) => (
    <span className="row" style={{ width: 70, gap: 4, font: '800 16px/1 var(--ui)', flex: 'none' }}>
      {icon === 'people' ? <Ui name="people" size={16} color="#BCB6AB" /> : <Mark name="parts/banner" size={16} color="#BCB6AB" />}
      <span style={{ color: AMBER }}>{a}</span><span style={{ color: '#BCB6AB', fontSize: 12 }}>·</span><span style={{ color: EMBER }}>{b}</span>
    </span>
  )
  return (
    <>
      <div className="abs sky" style={{ height: Y(320), background: skyGradient(ch), transition: 'background 1200ms cubic-bezier(.65,0,.35,1)' }} />
      <div className="abs" style={{ left: 0, right: 0, top: Y(0), height: 320, pointerEvents: 'none' }}>
        <Stars />
        <div className="moon" style={{ left: 286, top: 92, width: 30, height: 30 }} />
        <div className="mt" style={{ top: 170, height: 150, background: '#2A2740', clipPath: 'polygon(0 60%,10% 30%,18% 45%,30% 12%,40% 40%,52% 22%,62% 48%,70% 35%,78% 55%,88% 20%,94% 8%,100% 30%,100% 100%,0 100%)' }} />
        <div className="mt" style={{ top: 170, height: 150, background: '#C9C4D6', opacity: 0.55, clipPath: 'polygon(26% 21%,30% 12%,34% 21%,32% 19%,30% 22%,28% 19%,48% 30%,52% 22%,56% 30%,54% 28%,52% 31%,50% 28%,85% 28%,88% 20%,91% 14%,94% 8%,97% 19%,94% 15%,91% 21%,88% 25%)' }} />
        <span className="peakfire y" style={{ left: 112, top: 188 }} />
        <span className="peakfire y" style={{ left: 195, top: 203 }} />
        <span className="peakfire o" style={{ left: 352, top: 182 }} />
        <div className="mist" style={{ top: 236 }} />
        <div className="mt" style={{ top: 205, height: 115, background: '#1F1C2E', clipPath: 'polygon(0 50%,14% 30%,26% 52%,38% 28%,50% 50%,64% 34%,74% 58%,82% 40%,90% 4%,95% 16%,100% 40%,100% 100%,0 100%)' }} />
        <span className="abs" style={{ left: 327, top: 205, width: 22, height: 10, borderRadius: '50%', background: EMBER, filter: 'blur(3px)', opacity: ch === 3 ? 1 : 0.8, transform: ch === 3 ? 'scale(1.3)' : undefined }} />
        <span className="abs" style={{ left: 332, top: 170, width: 8, height: 36, borderRadius: 4, background: 'rgba(229,102,74,.25)', filter: 'blur(4px)' }} />
        <div className="mt" style={{ top: 262, height: 58, background: '#1A1A1E', clipPath: 'polygon(0 40%,20% 25%,45% 45%,70% 20%,100% 35%,100% 100%,0 100%)' }} />
        <Road st={st} hob={hob} naz={naz} ghost={ghost} y0={y0} fellowship={fellowship} sauron={sauron} sideMe={sideMe} gap={gap} />
        {children}
      </div>

      {/* the opponent's line (y 50) */}
      <div className="abs row" style={{ left: 16, right: 16, top: Y(50), height: 30, gap: 8, zIndex: 4 }}>
        <SideToken side={opp?.side ?? 'sauron'} size={24} />
        <b style={{ font: '700 14px var(--ui)' }}>{opp?.name}{opp?.connected === false ? <span className="sht" style={{ fontWeight: 500 }}> · away</span> : null}</b>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 5, alignItems: 'center', font: '700 14px var(--ui)' }}>
          <Coin size={18} n={opp?.coins} /><span key={coinsTick ? opp?.coins : undefined} className={coinsTick ? 'tick' : undefined}>{opp?.coins}</span>
        </span>
        {onMenu && <button className="iconbt" aria-label="Menu" onClick={onMenu} style={{ marginRight: -12, width: 40 }}><span aria-hidden style={{ font: '800 18px/1 var(--ui)', letterSpacing: 1 }}>···</span></button>}
      </div>

      {/* Races (y 100) and Regions (y 150) */}
      <div className="abs row" style={{ left: 16, right: 16, top: Y(100), gap: 6, zIndex: 3 }} role="group"
        aria-label={`Races: you ${distinctRaces(meP)}, ${opp?.name} ${opp ? distinctRaces(opp) : 0}, of 6`}>
        {cnt('people', distinctRaces(meP), opp ? distinctRaces(opp) : 0)}
        {RACES.map(r => (
          <BrazierCell key={r} id={r} lit={rState(r)} mark={RACE_MARK[r]} shared={both(myR.has(r), thR.has(r))} flare={flaring.includes(r)} douse={dousing.includes(r)} />
        ))}
      </div>
      <div className="abs row" style={{ left: 16, right: 60, top: Y(150), gap: 6, zIndex: 3 }} role="group"
        aria-label={`Regions: you ${regionsHeld(st, me).length}, ${opp?.name} ${regionsHeld(st, them).length}, of 7`}>
        {cnt('banner', regionsHeld(st, me).length, regionsHeld(st, them).length)}
        {REGIONS.map(r => (
          <BrazierCell key={r} id={r} lit={gState(r)} mark={REGION_MARK[r]} shared={both(isPresent(st, me, r), isPresent(st, them, r))} flare={flaring.includes(r)} douse={dousing.includes(r)} />
        ))}
      </div>
    </>
  )
}

function BrazierCell({ id, lit, mark, shared, flare, douse }: { id: string; lit: 'you' | 'them' | null; mark: MarkName; shared: boolean; flare: boolean; douse: boolean }) {
  // the side whose flame goes out when a Region is lost (M13 in reverse)
  const was = useRef(lit)
  const lastLit = douse ? was.current : lit
  useEffect(() => { if (lit) was.current = lit }, [lit])
  return (
    <span style={{ position: 'relative', display: 'inline-flex' }} data-brazier={id}>
      <Brazier lit={lit} mark={mark} />
      <span className={flare ? 'flame-in' : douse ? 'flame-out' : undefined} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {(flare || douse) && <b style={{ position: 'absolute', bottom: 10, left: 5, width: 14, height: 18, borderRadius: '50% 50% 50% 50%/60% 60% 40% 40%', background: (douse ? lastLit : lit) === 'them' ? 'radial-gradient(circle at 50% 70%,#FFD0C0 0 22%,#E5664A 23% 60%,#9E2B1E 61%)' : 'radial-gradient(circle at 50% 70%,#FFF0B8 0 25%,#FFB547 26% 60%,#E3772A 61%)' }} />}
      </span>
      {shared && <span aria-hidden style={{ position: 'absolute', right: -3, top: 4, width: 6, height: 6, borderRadius: 3, background: EMBER, boxShadow: '0 0 0 1.5px #08090F' }} />}
    </span>
  )
}

// ── the structure map (E) ─────────────────────────────────────────────────────────────────────────
export function StructureMap({ st, top, selected, reveal, dealt, onPick }: {
  st: LotrState; top: string; selected: number | null; reveal: number[]; dealt?: number; onPick?: (i: number) => void
}) {
  const ch = st.chapter
  const span = AGE_SPAN[ch]
  const mid = (span.cols - 1) / 2
  const flipping = useFlipped(st)
  return (
    <div className="abs" style={{ left: 0, right: 0, top, height: span.rows * 14 + 16 }} aria-label={`Chapter ${['', 'I', 'II', 'III'][ch]}: ${st.layout.filter(s => !s.taken).length} cards left`}>
      <div className="abs" style={{ left: 20, top: 18, font: '400 30px/1 var(--disp)', color: '#BCB6AB' }}>{['', 'I', 'II', 'III'][ch]}</div>
      {st.layout.map((s, i) => {
        const left = 187.5 + (s.x - mid) * 24 - 11
        const t = s.row * 14
        const card = CARDS[s.cardId]
        const av = !s.taken && s.coveredBy.every(j => st.layout[j]?.taken)
        const cls = s.taken ? 'ms gone' : `ms ${s.faceUp ? `up t-${card.colour}` : 'dn'}${av ? ' av' : ''}${selected === i ? ' sel' : ''}${reveal.includes(i) ? ' fl' : ''}`
        const flip = flipping.get(i)
        const deal = dealt != null ? { animation: `lotr-fade-in 420ms cubic-bezier(.2,.8,.2,1) ${700 + i * 40}ms both` } : undefined
        return (
          <span key={`${ch}-${i}`} className={`${cls}${flip != null || deal ? ' fx' : ''}`}
            onClick={av && onPick ? () => onPick(i) : undefined}
            style={{ left, top: t, ...(flip != null ? { animation: `lotr-flip 420ms cubic-bezier(.2,.8,.2,1) ${flip * 80}ms both` } : {}), ...deal }} />
        )
      })}
    </div>
  )
}

/** Slots that turned face up since the last render (M2), with their order. */
function useFlipped(st: LotrState): Map<number, number> {
  const prev = useRef<{ ch: number; up: boolean[] } | null>(null)
  const [map, setMap] = useState<Map<number, number>>(new Map())
  useEffect(() => {
    const up = st.layout.map(s => s.faceUp)
    const p = prev.current
    if (p && p.ch === st.chapter) {
      const turned = up.map((u, i) => (u && !p.up[i] ? i : -1)).filter(i => i >= 0)
      if (turned.length) {
        setMap(new Map(turned.map((i, k) => [i, k])))
        const t = setTimeout(() => setMap(new Map()), 420 + turned.length * 80 + 50)
        prev.current = { ch: st.chapter, up }
        return () => clearTimeout(t)
      }
    }
    prev.current = { ch: st.chapter, up }
  }, [st])
  return map
}

// ── a card's face (front card, big card, mini) ─────────────────────────────────────────────────────
export function BandMark({ c, size }: { c: Card; size: number }) {
  const m = (n: MarkName, k?: string) => <Mark key={k} name={n} size={size} />
  switch (c.colour) {
    case 'grey':
      if (c.choice) return <>{c.choice.map((s, k) => <span key={s} className="row" style={{ gap: 1 }}>{k > 0 && <span style={{ opacity: 0.7, font: `700 ${size * 0.6}px var(--ui)` }}>/</span>}{m(SKILL_MARK[s])}</span>)}</>
      return <>{(c.gives ?? []).map((s, k) => m(SKILL_MARK[s], `${s}${k}`))}</>
    case 'yellow': return <Coin size={size * 1.25} n={c.gain} />
    case 'blue': return <>{Array.from({ length: c.rings ?? 0 }, (_, k) => m('parts/ring', `r${k}`))}</>
    case 'green': return m(RACE_MARK[c.race ?? 'elves'])
    case 'red': return <><span style={{ font: `800 ${size}px/1 var(--ui)` }}>{c.units}</span>{m('parts/banner')}</>
    case 'purple': return <>{(c.maneuvers ?? []).map((x, k) => m(x === 'move' ? 'parts/maneuverMove' : x === 'loseCoin' ? 'parts/maneuverCoinLoss' : 'parts/maneuverRemoveUnit', `${x}${k}`))}</>
  }
}

export function PrintedCost({ c, size = 13 }: { c: Card; size?: number }) {
  return (
    <>
      {c.coins ? <Coin size={size} n={c.coins} /> : null}
      {(c.skills ?? []).map((s, k) => <Mark key={`${s}${k}`} name={SKILL_MARK[s]} size={size} />)}
      {c.chainFrom && <span className="or"><Mark name={`chains/${c.chainFrom}` as MarkName} size={size} /></span>}
    </>
  )
}

export function FrontCard({ c, left, top, small, sel, dim, cost, short, revealN, onClick, style, label }: {
  c: Card; left: number; top: string; small?: boolean; sel?: boolean; dim?: boolean
  cost?: number | null; short?: boolean; revealN?: number; onClick?: () => void; style?: CSSProperties; label: string
}) {
  const band = small ? 15 : 17
  return (
    <button className={`fc t-${c.colour}${small ? ' small' : ''}${sel ? ' sel' : ''}${dim ? ' dim' : ''}`} style={{ left, top, ...style }}
      onClick={onClick} aria-pressed={sel} aria-label={label} disabled={!onClick}>
      <div className="bd">
        <BandMark c={c} size={c.colour === 'blue' && (c.rings ?? 0) > 2 ? band : c.colour === 'green' ? band + 9 : band + 4} />
        {c.chainTo && <i className="chn"><Mark name={`chains/${c.chainTo}` as MarkName} size={12} /></i>}
      </div>
      <div className="rg">{c.regions?.map(r => <Mark key={r} name={REGION_MARK[r]} size={13} />)}</div>
      <div className="pc"><PrintedCost c={c} size={small ? 11 : 13} /></div>
      {cost != null && <span className={`cb${short ? ' short' : ''}`}>{cost === 0 ? 'Free' : <><Coin size={16} n={cost} /></>}</span>}
      {!!revealN && <span className="rv"><i className="bk" />{revealN}</span>}
    </button>
  )
}

export function Mini({ c, w = 22, h = 30, style }: { c: Card; w?: number; h?: number; style?: CSSProperties }) {
  return <span className={`mini t-${c.colour}`} style={{ width: w, height: h, ...style }}><BandMark c={c} size={Math.round(Math.min(w, h) * 0.4)} /></span>
}

// ── the tab bar (E) ───────────────────────────────────────────────────────────────────────────────
export type Tab = 'table' | 'map' | 'played' | 'landmarks'
export function TabBar({ tab, onTab, landmarks, pip, bottom }: { tab: Tab; onTab: (t: Tab) => void; landmarks: number; pip?: string | null; bottom: string }) {
  const items: { id: Tab; icon: 'table' | 'map' | 'cards' | 'tower'; label: string }[] = [
    { id: 'table', icon: 'table', label: 'Table' }, { id: 'map', icon: 'map', label: 'Map' },
    { id: 'played', icon: 'cards', label: 'Everything played' }, { id: 'landmarks', icon: 'tower', label: 'Landmarks' },
  ]
  return (
    <nav className="nav" style={{ bottom }} aria-label="Views">
      {items.map(it => (
        <button key={it.id} className={tab === it.id ? 'on' : undefined} aria-label={it.label} aria-current={tab === it.id ? 'page' : undefined} onClick={() => onTab(it.id)}>
          <Ui name={it.icon} size={22} />
          {it.id === 'landmarks' && landmarks > 0 && <span className="badge">{landmarks}</span>}
          {it.id === 'played' && pip && <span key={pip} className="pip" style={{ background: pip }} />}
        </button>
      ))}
    </nav>
  )
}
