// Designs U and V: the shared kit. Dials, cards, buttons, plaques and panels, all drawn in the track's palette (useT()).
import { memo, useId, useRef, type CSSProperties, type ReactNode } from 'react'
import type { HeatCard } from '../../../types/heat'
import { cardDef } from '../../../utils/heat/heatCards'
import { CarIcon, CarShape, Chevrons, Flame, Lantern, Leaf, Pulse, Snow, Stud, colorOf, seeded, useSize } from './base'
import { BRASS, BRASS_DEEP, BRASS_LIT, CREAM, FD, FL, FN, FU, THEMES, ThemeCtx, lacquerOf, useT, type Theme } from './theme'
import { Leaves, Motes, World } from './World'
import './u.css'

export { CarIcon, CarShape, Chevrons, Flame, Lantern, Leaf, Pulse, Snow, Stud, colorOf, seeded, useSize }
export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

/** The full-bleed frame: the track's world, content on top, a few big leaves over everything. */
export function Root({ track, hzPx, hzFrac, dim, children, className, crossfade }: { track: 'usa' | 'gb'; hzPx: number; hzFrac?: number; dim?: number; className?: string; crossfade?: boolean; children: (s: { w: number; h: number }) => ReactNode }) {
  const t = THEMES[track]
  const ref = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  return (
    <ThemeCtx.Provider value={t}>
      <div ref={ref} className={`ao au ${className ?? ''}`} style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontFamily: FU, color: CREAM, background: t.night, overscrollBehavior: 'none' }}>
        {crossfade
          // both worlds stay mounted, so a track switch is a quick crossfade with nothing to build
          ? (['usa', 'gb'] as const).map((id) => <div key={id} aria-hidden style={{ position: 'absolute', inset: 0, opacity: id === track ? 1 : 0, transition: 'opacity .28s ease-out', pointerEvents: 'none' }}><World t={THEMES[id]} horizon={hzFrac ?? (s.h > 0 ? hzPx / s.h : 0.25)} dim={dim} /></div>)
          : <World t={t} horizon={hzFrac ?? (s.h > 0 ? hzPx / s.h : 0.25)} dim={dim} />}
        {/* the falling leaves go behind the screen's content, so they never land on text */}
        {s.w > 0 && <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}><Leaves t={t} w={s.w} h={s.h} count={3} seed={77} front /></div>}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{s.w > 0 && children(s)}</div>
      </div>
    </ThemeCtx.Provider>
  )
}
export { Motes, World }

export const Brassline = ({ inset = 4, radius = 12, color = 'rgba(232,190,100,.55)' }: { inset?: number; radius?: number; color?: string }) => (
  <i style={{ position: 'absolute', inset, borderRadius: radius, border: `1.2px solid ${color}`, pointerEvents: 'none' }} />
)

/** A lacquer panel with a brass line, four corner studs and an optional sheen that crosses it now and then. */
export function Panel({ children, style, className, onClick, studs, sheen, radius = 16, line = 4 }: { children: ReactNode; style?: CSSProperties; className?: string; onClick?: () => void; studs?: boolean; sheen?: boolean; radius?: number; line?: number }) {
  const t = useT()
  return (
    <div className={className} onClick={onClick} style={{ ...lacquerOf(t), position: "relative", borderRadius: radius, ...style }}>
      <Brassline inset={line} radius={Math.max(4, radius - line)} />
      {studs && <>
        <Stud style={{ left: 3, top: 3, transform: 'scale(.7)' }} /><Stud style={{ right: 3, top: 3, transform: 'scale(.7)' }} />
        <Stud style={{ left: 3, bottom: 3, transform: 'scale(.7)' }} /><Stud style={{ right: 3, bottom: 3, transform: 'scale(.7)' }} />
      </>}
      {sheen && <span style={{ position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: radius, pointerEvents: 'none' }}><span className="ao-sheen" style={{ opacity: 0.35 }} /></span>}
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------ dial */

/** A washi gauge in a brass bezel with a needle that springs. The face takes the track's tint; a red zone marks the danger. */
function DialBase({ value, max, size, label, display, sub, redTo, range, glow }: { value: number; max: number; size: number; label: string; display: string; sub?: string; redTo?: number; range?: [number, number]; glow?: boolean }) {
  const t = useT()
  const id = useId().replace(/:/g, '')
  const usa = t.id === 'usa'
  const A0 = -130, A1 = 130
  const ang = (v: number) => A0 + (Math.max(0, Math.min(max, v)) / max) * (A1 - A0)
  const pol = (a: number, r: number) => [50 + r * Math.sin((a * Math.PI) / 180), 50 - r * Math.cos((a * Math.PI) / 180)] as const
  const arc = (a: number, b: number, r: number) => { const [x0, y0] = pol(a, r), [x1, y1] = pol(b, r); return `M${x0} ${y0}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1} ${y1}` }
  const major = max > 8 ? max / 4 : 1
  const ticks: number[] = []
  for (let v = 0; v <= max + 0.001; v += max > 8 ? max / 20 : 1) ticks.push(v)
  const dots = Array.from({ length: 24 }, (_, i) => pol(-180 + i * 15, 45.5))
  return (
    <div style={{ width: size, flex: 'none', position: 'relative', textAlign: 'center' }}>
      {glow && <div className="au-tick" aria-hidden style={{ position: 'absolute', left: -size * 0.03, top: -size * 0.03, width: size * 1.06, height: size * 1.06, borderRadius: '50%', background: `rgba(${t.glowRGB},.3)`, pointerEvents: 'none' }} />}
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block', overflow: 'visible', position: 'relative' }}>
        <defs>
          <radialGradient id={`bz${id}`} cx=".3" cy=".22" r=".95"><stop offset="0" stopColor="#FFF4C8" /><stop offset=".4" stopColor={BRASS} /><stop offset="1" stopColor="#5E4210" /></radialGradient>
          <radialGradient id={`fc${id}`} cx=".5" cy=".38" r=".75"><stop offset="0" stopColor={t.washiTop} /><stop offset="1" stopColor={t.washiDeep} /></radialGradient>
        </defs>
        <circle cx="50" cy="52" r="48" fill="rgba(5,8,24,.5)" />
        <circle cx="50" cy="50" r="48" fill={`url(#bz${id})`} />
        {dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".9" fill="#5E4210" opacity=".7" />)}
        <circle cx="50" cy="50" r="41.5" fill={t.lacqDeep} />
        <circle cx="50" cy="50" r="40" fill={`url(#fc${id})`} />
        <circle cx="50" cy="50" r="37" fill="none" stroke={usa ? 'rgba(150,100,50,.3)' : 'rgba(60,110,120,.3)'} strokeWidth=".6" />
        {redTo !== undefined && <path d={arc(A0, ang(redTo), 36)} fill="none" stroke={t.hot} strokeWidth="4.2" strokeLinecap="round" opacity=".9" />}
        {range && range[1] > range[0] && <path d={arc(ang(range[0]), ang(range[1]), 33)} fill="none" stroke="#2E9E7C" strokeOpacity=".85" strokeWidth="3.6" strokeLinecap="round" />}
        {ticks.map((v, i) => { const M = Number.isInteger(v / major); const [x0, y0] = pol(ang(v), 38.5), [x1, y1] = pol(ang(v), M ? 31 : 34.6); return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={M ? t.ink : `${t.ink}88`} strokeWidth={M ? 1.7 : 1} strokeLinecap="round" /> })}
        <g transform="translate(50 29) scale(.55)" opacity=".5"><path d={usa ? 'M0 -11 L2.3 -6.4 L6.4 -8.6 L5.4 -3.4 L10.5 -2.4 L6.4 1.8 L8.4 6.6 L2.4 5.4 L1 10.5 L0 6.6 L-1 10.5 L-2.4 5.4 L-8.4 6.6 L-6.4 1.8 L-10.5 -2.4 L-5.4 -3.4 L-6.4 -8.6 L-2.3 -6.4Z' : 'M0 9 L-1.2 2.5 Q-11 0.5 -10 -7 Q-5 -11 0 -8.4 Q5 -11 10 -7 Q11 0.5 1.2 2.5Z'} fill={t.tag} /></g>
        <text x="50" y="72" textAnchor="middle" fontFamily={FN} fontWeight={800} fontSize={sub ? 16 : 21} fill={t.ink}>{display}</text>
        <text x="50" y="84.5" textAnchor="middle" fontFamily={FD} fontWeight={700} fontSize="7.4" fill={t.tag} style={{ letterSpacing: 1.6 }}>{label}</text>
        <g className="ao-needle" style={{ transform: `rotate(${ang(value)}deg)` }}>
          <path d="M48.5 57 L50 13 L51.5 57Z" fill="#D12A18" /><path d="M50 13 L51.5 57 H50Z" fill="#8A1408" />
        </g>
        <circle cx="50" cy="50" r="5.6" fill={t.lacqDeep} stroke={BRASS} strokeWidth="1.8" /><circle cx="49" cy="49" r="1.6" fill="rgba(255,255,255,.7)" />
        <path d="M13 38 A40 40 0 0 1 48 10" fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  )
}

/** The dial only repaints when its numbers change (the gear key moving does not redraw it). */
export const Dial = memo(DialBase, (a, b) => a.value === b.value && a.max === b.max && a.size === b.size && a.label === b.label && a.display === b.display && a.sub === b.sub && a.redTo === b.redTo && a.glow === b.glow && a.range?.[0] === b.range?.[0] && a.range?.[1] === b.range?.[1])

/* ------------------------------------------------------------------ cards */

const FACE_USA: Record<string, { top: string; bot: string; num: string; seal: string }> = {
  s1: { top: '#F6EED6', bot: '#DCE0B8', num: '#4E6A44', seal: '#8FB07A' },
  s2: { top: '#FBF0C4', bot: '#F0D36C', num: '#7A5A08', seal: '#F2B83A' },
  s3: { top: '#FCE2BC', bot: '#EE9A52', num: '#7C310C', seal: '#E8782A' },
  s4: { top: '#F9C9B0', bot: '#D4452E', num: '#FFF4DC', seal: '#8A1A12' },
}
const FACE_GB: Record<string, { top: string; bot: string; num: string; seal: string }> = {
  s1: { top: '#F2F6EE', bot: '#BCD3C6', num: '#2F5B4B', seal: '#7FB09A' },
  s2: { top: '#FFF8D6', bot: '#F3DC78', num: '#7A5A08', seal: '#EFC93A' },
  s3: { top: '#FFEBC0', bot: '#F2B04A', num: '#7A4308', seal: '#E39A2A' },
  s4: { top: '#FFD6B8', bot: '#C84A2E', num: '#FFF8E4', seal: '#7A1E14' },
}

/** Short marks for what an upgrade card does (the card's own symbols), in the order they matter. */
export function upgradeMarks(d: NonNullable<ReturnType<typeof cardDef>>): { k: string; t: string }[] {
  const m: { k: string; t: string }[] = []
  if (d.plus) m.push({ k: 'plus', t: `+${d.plus}` })
  if (d.heat) m.push({ k: 'heat', t: `Heat ${d.heat}` })
  if (d.scrap) m.push({ k: 'scrap', t: `Scrap ${d.scrap}` })
  if (d.limit) m.push({ k: 'limit', t: `Limit ${d.limit > 0 ? '+' : ''}${d.limit}` })
  if (d.cool) m.push({ k: 'cool', t: `Cool ${d.cool}` })
  if (d.destress) m.push({ k: 'destress', t: `Calm ${d.destress}` })
  if (d.salvage) m.push({ k: 'salvage', t: `Salvage ${d.salvage}` })
  if (d.slip) m.push({ k: 'slip', t: `Slip +${d.slip}` })
  if (d.accel) m.push({ k: 'accel', t: 'Accel' })
  if (d.refresh) m.push({ k: 'refresh', t: 'Refresh' })
  if (d.direct) m.push({ k: 'direct', t: 'Direct' })
  if (d.once) m.push({ k: 'once', t: 'Once' })
  return m
}

/** One line per symbol of an upgrade card, in plain words (the card detail note). */
export function upgradeLines(d: NonNullable<ReturnType<typeof cardDef>>): string[] {
  const n: string[] = []
  const sp = d.speed.filter((v) => v > 0)
  if (sp.length > 1) n.push(`Speed: choose ${sp.join(' or ')} after the flips.`)
  else if (sp.length === 1) n.push(`Speed ${sp[0]}.`)
  if (d.plus) n.push(`+${d.plus}: flip ${d.plus} card${d.plus > 1 ? 's' : ''} from the deck and add their Speed.`)
  if (d.heat) n.push(`Heat ${d.heat}: pay ${d.heat} Heat from the engine when played (too dear: it is discarded and you flip instead).`)
  if (d.scrap) n.push(`Scrap ${d.scrap}: ${d.scrap} card${d.scrap > 1 ? 's' : ''} from the deck top go to the discard pile.`)
  if (d.limit) n.push(`Corner speed limits ${d.limit > 0 ? '+' : ''}${d.limit} this turn.`)
  if (d.cool) n.push(`Cooldown ${d.cool}: cool ${d.cool} more Heat from your hand.`)
  if (d.destress) n.push(`Calm ${d.destress}: discard up to ${d.destress} Stress from your hand.`)
  if (d.salvage) n.push(`Salvage ${d.salvage}: shuffle up to ${d.salvage} discarded cards back into the deck.`)
  if (d.slip) n.push(`Slipstream +${d.slip}: all or none, added to a slipstream.`)
  if (d.accel) n.push('Accelerate: +1 Speed for each "+" so far, and for each later flip.')
  if (d.refresh) n.push('Refresh: at the end of the turn it may go back on the deck top.')
  if (d.direct) n.push('Direct play: play it from your hand in the react step.')
  if (d.once) n.push('One time only: it leaves the game after it is played.')
  return n
}

/** One upgrade card (g1..g66): a blue lacquer plate with the Speed it gives, and each symbol as a small tag. */
function UpgradeFace({ kind, w, selected, order, dim, delay = 0, rot = 0, onClick, still, lift = 0 }: { kind: HeatCard; w: number; selected?: boolean; order?: number; dim?: boolean; delay?: number; rot?: number; onClick?: () => void; still?: boolean; lift?: number }) {
  const t = useT()
  const d = cardDef(kind)
  const h = Math.round(w * 1.42)
  const big = w >= 40
  const r = w * 0.12
  const sv = d ? d.speed.filter((v) => v > 0) : []
  // a run of three or more values reads as a range ("1-4"), so the numeral stays big on a small card
  const run = sv.length >= 3 && sv.every((v, i) => i === 0 || v === sv[i - 1] + 1)
  const sp = sv.length ? (run ? `${sv[0]}-${sv[sv.length - 1]}` : sv.join('/')) : d?.plus ? '+' : ''
  const marks = d ? upgradeMarks(d) : []
  const fs = Math.min(w * 0.62, (w * 0.8) / (Math.max(1, sp.length) * 0.6))
  return (
    <button type="button" disabled={!onClick} onClick={onClick} className={still ? undefined : 'ao-card'} aria-label={`upgrade ${d?.type ?? kind}`}
      style={{ ['--i' as string]: delay, ['--rot' as string]: `${rot}deg`, ['--ty' as string]: `${selected ? -Math.max(14, w * 0.42) : lift}px`, position: 'relative', width: w, height: h, flex: 'none', padding: 0, border: 0, background: 'none', cursor: onClick ? 'pointer' : 'default', transformOrigin: '50% 100%',
        transform: still ? `translateY(${selected ? -w * 0.42 : lift}px) rotate(${rot}deg)` : undefined, zIndex: selected ? 5 : 1, filter: dim ? 'saturate(.35) brightness(.65)' : undefined }}>
      <div className={selected && !still ? 'au-pick' : undefined} style={{ position: 'absolute', inset: 0, borderRadius: r, overflow: 'hidden', background: 'linear-gradient(180deg, #DCE8F4, #8FB2D6 58%, #5F86B2)',
        boxShadow: selected ? `0 0 0 2.5px ${BRASS_LIT}, 0 0 26px 8px rgba(${t.glowRGB},.85), 0 16px 20px rgba(2,4,16,.7)` : `0 0 0 1.5px ${BRASS_DEEP}, 0 4px 6px rgba(6,10,30,.5)` }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: '5%', textAlign: 'center', fontFamily: FN, fontWeight: 800, fontSize: fs, lineHeight: 1, color: '#1D3556', textShadow: '0 2px 0 rgba(255,255,255,.5)' }}>{sp}</div>
        {big && marks.length > 0 && (
          <div style={{ position: 'absolute', left: '7%', right: '7%', top: sp ? '48%' : '34%', display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'center' }}>
            {marks.slice(0, w >= 60 ? 4 : 3).map((x) => <span key={x.k} style={{ fontFamily: FL, fontWeight: 800, fontSize: Math.max(7.5, w * 0.125), lineHeight: 1, padding: '2px 3px', borderRadius: 4, background: x.k === 'heat' ? '#8A2A1A' : '#1D3556', color: '#FFF6E2', whiteSpace: 'nowrap' }}>{x.t}</span>)}
          </div>
        )}
        {big && d && (marks.length === 0 ? w >= 48 : w >= 60) && <div style={{ position: 'absolute', left: '5%', right: '5%', bottom: '6%', textAlign: 'center', lineHeight: 1.05, fontFamily: FD, fontWeight: 700, fontSize: Math.max(5.5, Math.min(w * 0.1, (w * 0.84) / (Math.max(...d.type.split(' ').map((x) => x.length)) * 0.72))), letterSpacing: 0.2, color: '#1D3556', opacity: 0.85, textTransform: 'uppercase' }}>{d.type}</div>}
        {!big && marks.length > 0 && <i style={{ position: 'absolute', left: '50%', bottom: '10%', width: 6, height: 6, marginLeft: -3, borderRadius: 6, background: '#1D3556' }} />}
        <i style={{ position: 'absolute', inset: Math.max(2.5, w * 0.05), borderRadius: Math.max(2, r - 2), border: '1px solid rgba(29,53,86,.6)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(60% 40% at 25% 8%, rgba(255,255,255,.4), transparent 70%)', pointerEvents: 'none' }} />
      </div>
      {selected && order !== undefined && order > 0 && <span style={{ position: 'absolute', top: -7, right: -4, width: 18, height: 18, borderRadius: 18, background: t.hot, color: CREAM, fontFamily: FL, fontWeight: 800, fontSize: 12, lineHeight: '18px', textAlign: 'center', boxShadow: `0 0 0 1.5px ${BRASS_LIT}, 0 0 8px rgba(255,150,80,.9)`, zIndex: 2 }}>{order}</span>}
    </button>
  )
}

/** One card. USA: washi with a sunburst behind the numeral and a maple corner. GB: washi with seigaiha waves along the foot and a ginkgo corner. */
export function HeatCardFace({ kind, w, selected, order, dim, delay = 0, rot = 0, onClick, still, lift = 0, pick }: { kind: HeatCard; w: number; selected?: boolean; order?: number; dim?: boolean; delay?: number; rot?: number; onClick?: () => void; still?: boolean; lift?: number; pick?: boolean }) {
  if (cardDef(kind)?.asHeat) return <BaseFace kind="H" w={w} selected={selected} order={order} dim={dim} delay={delay} rot={rot} onClick={onClick} still={still} lift={lift} pick={pick} />
  if (kind.startsWith('g')) return <UpgradeFace kind={kind} w={w} selected={selected} order={order} dim={dim} delay={delay} rot={rot} onClick={onClick} still={still} lift={lift} />
  return <BaseFace kind={kind} w={w} selected={selected} order={order} dim={dim} delay={delay} rot={rot} onClick={onClick} still={still} lift={lift} pick={pick} />
}
function BaseFace({ kind, w, selected, order, dim, delay = 0, rot = 0, onClick, still, lift = 0, pick }: { kind: HeatCard; w: number; selected?: boolean; order?: number; dim?: boolean; delay?: number; rot?: number; onClick?: () => void; still?: boolean; lift?: number; pick?: boolean }) {
  const t = useT()
  const usa = t.id === 'usa'
  const h = Math.round(w * 1.42)
  const f = (usa ? FACE_USA : FACE_GB)[kind]
  const big = w >= 40
  const num = kind === 'u0' ? '0' : kind === 'u5' ? '5' : kind.startsWith('s') ? kind.slice(1) : ''
  const r = w * 0.12
  const metal = kind === 'u0' || kind === 'u5'
  const wave = `radial-gradient(circle at 50% 100%, transparent 38%, rgba(60,110,120,.28) 40% 46%, transparent 48%) 0 100% / ${w * 0.3}px ${w * 0.18}px repeat-x, radial-gradient(circle at 50% 100%, transparent 38%, rgba(60,110,120,.2) 40% 46%, transparent 48%) ${w * 0.15}px 88% / ${w * 0.3}px ${w * 0.18}px repeat-x`
  const rays = `repeating-conic-gradient(from 0deg at 50% 50%, ${f?.seal ?? '#fff'}44 0deg 8deg, transparent 8deg 20deg)`
  const inner: ReactNode = (() => {
    if (kind === 'H') return (
      <>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(90% 70% at 50% 64%, rgba(255,120,40,.6), transparent 70%)' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: '15%', display: 'flex', justifyContent: 'center' }}><Flame size={w * 0.56} still={still} /></div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '10%', textAlign: 'center', fontFamily: FD, fontWeight: 700, fontSize: w * 0.17, letterSpacing: 1.6, color: '#FFE0A8' }}>HEAT</div>}
      </>
    )
    if (kind === 'X') return (
      <>
        <svg viewBox="0 0 40 52" style={{ position: 'absolute', left: '22%', top: '9%', width: '56%', height: '46%' }}>
          <path d="M23 1 L11 27 L20 27 L15 51 L31 21 L22 21 L28 1Z" fill="#FFD460" stroke="#FFF6D6" strokeWidth=".8" strokeLinejoin="round" />
        </svg>
        <div style={{ position: 'absolute', left: 0, right: 0, top: '56%', textAlign: 'center', fontFamily: FN, fontWeight: 800, fontSize: w * 0.3, lineHeight: 1, color: '#FFF1C8' }}>?</div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '9%', textAlign: 'center', fontFamily: FD, fontWeight: 700, fontSize: w * 0.15, letterSpacing: 1.4, color: '#FFD9A0' }}>STRESS</div>}
      </>
    )
    return (
      <>
        {!metal && usa && <div style={{ position: 'absolute', left: '50%', top: '47%', width: w * 1.5, height: w * 1.5, marginLeft: -w * 0.75, marginTop: -w * 0.75, borderRadius: '50%', background: rays, WebkitMaskImage: 'radial-gradient(circle, #000 20%, transparent 68%)', maskImage: 'radial-gradient(circle, #000 20%, transparent 68%)' }} />}
        {!metal && <div style={{ position: 'absolute', left: '50%', top: '47%', width: w * 0.82, height: w * 0.82, marginLeft: -w * 0.41, marginTop: -w * 0.41, borderRadius: '50%', background: f.seal, opacity: kind === 's4' ? 0.45 : 0.28 }} />}
        {!metal && !usa && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '30%', background: wave, opacity: 0.9 }} />}
        {metal && <><Stud style={{ left: 3, top: 3, transform: 'scale(.8)' }} /><Stud style={{ right: 3, top: 3, transform: 'scale(.8)' }} /><Stud style={{ left: 3, bottom: 3, transform: 'scale(.8)' }} /><Stud style={{ right: 3, bottom: 3, transform: 'scale(.8)' }} /></>}
        {!metal && <div style={{ position: 'absolute', left: w * 0.06, top: h * 0.04 }}><Leaf kind={usa ? (kind === 's2' ? 'ginkgo' : 'maple') : 'ginkgo'} color={f.seal} size={w * 0.22} /></div>}
        <div style={{ position: 'absolute', left: 0, right: 0, top: '15%', textAlign: 'center', fontFamily: FN, fontWeight: 800, fontSize: w * 0.76, lineHeight: 1, color: metal ? '#2C2210' : f.num, textShadow: metal ? '0 1px 0 rgba(255,255,255,.7)' : kind === 's4' ? '0 2px 0 rgba(0,0,0,.4)' : '0 2px 0 rgba(255,255,255,.4)' }}>{num}</div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '8%', textAlign: 'center', fontFamily: FD, fontWeight: 700, fontSize: w * 0.13, letterSpacing: 1.8, color: metal ? '#5A3E08' : f.num, opacity: 0.8 }}>{metal ? 'UPGRADE' : 'SPEED'}</div>}
      </>
    )
  })()
  const fibres = `repeating-linear-gradient(17deg, ${t.fibre} 0 1px, transparent 1px 5px)`
  const bg = kind === 'H' ? `linear-gradient(180deg, ${usa ? '#34121A' : '#10202E'}, #0D0509)` : kind === 'X' ? 'linear-gradient(180deg, #B52B22, #5A0F18)' : metal ? `linear-gradient(135deg, ${BRASS_LIT}, ${BRASS} 55%, ${BRASS_DEEP})` : `${fibres}, linear-gradient(180deg, ${f.top}, ${f.bot})`
  return (
    <button type="button" disabled={!onClick} onClick={onClick} className={still ? undefined : 'ao-card'} aria-label={`card ${kind}`}
      style={{ ['--i' as string]: delay, ['--rot' as string]: `${rot}deg`, ['--ty' as string]: `${selected ? -Math.max(14, w * 0.42) : lift}px`, position: 'relative', width: w, height: h, flex: 'none', padding: 0, border: 0, background: 'none', cursor: onClick ? 'pointer' : 'default', transformOrigin: '50% 100%',
        transform: still ? `translateY(${selected ? -w * 0.42 : lift}px) rotate(${rot}deg)` : undefined, zIndex: selected ? 5 : 1, filter: dim ? 'saturate(.35) brightness(.65)' : undefined }}>
      <div className={selected && !still && pick !== false ? 'au-pick' : undefined} style={{ position: 'absolute', inset: 0, borderRadius: r, background: bg, overflow: 'hidden',
        boxShadow: selected ? `0 0 0 2.5px ${BRASS_LIT}, 0 0 26px 8px rgba(${t.glowRGB},.85), 0 16px 20px rgba(2,4,16,.7)` : `0 0 0 1.5px ${kind === 'H' || kind === 'X' ? BRASS : t.lacqDeep}, 0 4px 6px rgba(6,10,30,.5)` }}>
        {inner}
        <i style={{ position: 'absolute', inset: Math.max(2.5, w * 0.05), borderRadius: Math.max(2, r - 2), border: `1px solid ${metal ? 'rgba(90,55,5,.55)' : 'rgba(212,169,78,.8)'}`, pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(60% 40% at 25% 8%, rgba(255,255,255,.34), transparent 70%)', pointerEvents: 'none' }} />
        {!still && <span className="ao-sheen" style={{ animationDuration: '6s', animationDelay: `${-delay * 0.6}s`, opacity: 0.45 }} />}
      </div>
      {selected && order !== undefined && order > 0 && <span style={{ position: 'absolute', top: -7, right: -4, width: 18, height: 18, borderRadius: 18, background: t.hot, color: CREAM, fontFamily: FL, fontWeight: 800, fontSize: 12, lineHeight: '18px', textAlign: 'center', boxShadow: `0 0 0 1.5px ${BRASS_LIT}, 0 0 8px rgba(255,150,80,.9)`, zIndex: 2 }}>{order}</span>}
    </button>
  )
}

/* ------------------------------------------------------------------ buttons, plaques */

export function Btn({ children, big, tone = 'sun', disabled, onClick, style, sfx, hook }: { children: ReactNode; big?: boolean; tone?: 'sun' | 'jade' | 'lacquer' | 'slate'; disabled?: boolean; onClick?: () => void; style?: CSSProperties; /** the tap's sound (a Heat cue name; screens/heat/sound.ts) */ sfx?: string; /** `data-heat`: where the tutorial's guide points */ hook?: string }) {
  const t = useT()
  const bg = tone === 'sun' ? `linear-gradient(180deg, #FFF0B8, ${BRASS} 48%, #B8862A)` : tone === 'jade' ? 'linear-gradient(180deg, #A8EBCF, #3DBB92 50%, #1D7D62)' : tone === 'lacquer' ? `linear-gradient(180deg, ${t.lacqLit}, ${t.lacq} 70%)` : 'linear-gradient(180deg, #8FA3B6, #55697C 60%, #36475A)'
  const edge = tone === 'sun' ? '#6E4A0C' : tone === 'jade' ? '#0C4A3A' : tone === 'lacquer' ? t.lacqDeep : '#1F2D3B'
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="ao-btn" data-sfx={sfx} data-heat={hook}
      style={{ position: 'relative', overflow: 'hidden', border: 0, borderRadius: big ? 16 : 12, minHeight: big ? 52 : 44, padding: big ? '0 20px' : '0 12px', fontFamily: FD, fontWeight: 800, fontSize: big ? 17 : 15, letterSpacing: big ? 1.4 : 0.8, textTransform: 'uppercase', cursor: disabled ? 'default' : 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: tone === 'lacquer' || tone === 'slate' ? BRASS_LIT : disabled ? '#7A7390' : tone === 'jade' ? '#06291F' : '#3A1A02', background: disabled ? 'linear-gradient(180deg, #6E6A86, #4A4668)' : bg,
        boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.4)' : `0 4px 0 ${edge}, 0 10px 18px rgba(6,10,30,.5), inset 0 1.5px 0 rgba(255,255,255,.75), inset 0 0 0 1px ${tone === 'lacquer' ? 'rgba(232,190,100,.5)' : 'rgba(255,255,255,.2)'}`, textShadow: disabled || tone === 'lacquer' || tone === 'slate' ? 'none' : '0 1px 0 rgba(255,255,255,.55)', ...style }}>
      {!disabled && tone === 'sun' && <span className="ao-sheen" />}
      <Stud style={{ left: 6, top: '50%', marginTop: -3.5, transform: 'scale(.75)' }} /><Stud style={{ right: 6, top: '50%', marginTop: -3.5, transform: 'scale(.75)' }} />
      <span style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>{children}</span>
    </button>
  )
}

/** A round warning sign with the Heat-free speed. The ring is the track's colour. */
export const Plaque = ({ n, size = 38, hot }: { n: number | string; size?: number; hot?: boolean }) => {
  const t = useT()
  return (
    <span className={hot ? 'ao-flash' : undefined} style={{ position: 'relative', width: size, height: size, flex: 'none', display: 'inline-block' }}>
      <svg width={size} height={size} viewBox="0 0 40 40"><circle cx="20" cy="20" r="18.5" fill="#FFF6E2" stroke={t.ink} strokeWidth="1.4" /><circle cx="20" cy="20" r="15" fill="none" stroke={t.id === 'usa' ? '#D12A18' : '#2D6A8E'} strokeWidth="3.6" /></svg>
      <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FN, fontWeight: 800, fontSize: size * 0.46, color: t.ink, lineHeight: 1 }}>{n}</span>
    </span>
  )
}

/** The wordmark: HEAT in big brushed letters with a slow glint, in the track's colours. */
export function Wordmark({ small }: { small?: boolean }) {
  const t = useT()
  const usa = t.id === 'usa'
  const grad = usa ? 'linear-gradient(100deg, #FFF1C8 0%, #FFB45E 30%, #FFF1C8 50%, #FF8A5C 72%, #FFF1C8 100%)' : 'linear-gradient(100deg, #FFFFFF 0%, #FFE9A8 28%, #FFFFFF 50%, #F4D060 72%, #FFFFFF 100%)'
  const shadow = usa ? '0 4px 0 #8A2A1A, 0 10px 20px rgba(40,6,40,.6)' : '0 2px 0 #1E5C7A, 0 4px 0 #14405A, 0 6px 0 #0E3550, 0 12px 20px rgba(10,40,70,.6)'
  return (
    <div style={{ position: 'relative' }}>
      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: small ? 52 : 70, lineHeight: 0.9, letterSpacing: 5, filter: usa ? 'drop-shadow(0 0 16px rgba(255,150,90,.9))' : 'drop-shadow(0 0 1px #14405A) drop-shadow(0 0 12px rgba(255,235,170,.8))' }}>
        <span className="au-word" style={{ backgroundImage: grad, display: 'inline-block', textShadow: 'none' }}>HEAT</span>
      </div>
      <div style={{ position: 'absolute', left: 0, top: 0, fontFamily: FD, fontWeight: 800, fontSize: small ? 52 : 70, lineHeight: 0.9, letterSpacing: 5, color: 'transparent', textShadow: shadow, zIndex: -1 }} aria-hidden>HEAT</div>
      <div style={{ fontFamily: FL, fontWeight: 700, fontSize: small ? 13 : 16, letterSpacing: 3.4, textTransform: 'uppercase', color: usa ? '#FFD8C0' : '#FFFFFF', marginTop: 5, textShadow: usa ? '0 2px 4px rgba(40,6,40,.85)' : '0 2px 5px rgba(10,40,70,.8)' }}>Pedal to the Metal</div>
      <div style={{ fontFamily: FD, fontWeight: 700, fontSize: small ? 9.5 : 10.5, letterSpacing: 1.5, whiteSpace: 'nowrap', textTransform: 'uppercase', color: usa ? '#FFB45E' : '#FFF0B0', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6, textShadow: '0 1px 3px rgba(0,0,0,.6)' }}>
        <Leaf kind={usa ? 'maple' : 'ginkgo'} color={usa ? '#E04A2C' : '#F7D452'} size={small ? 12 : 14} />{t.name} · {t.sub}
      </div>
    </div>
  )
}

export type { Theme }
