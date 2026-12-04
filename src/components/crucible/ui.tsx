// Crucible's small parts: buttons (copper for the one to press, glass for the rest), sheets that rise from the bench,
// essence drops and pips, the vials, choice chips and the alembic mark.
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
import type { Ess, Pips } from '../../data/crucible'
import { ESSES } from '../../data/crucible'
import { ANY_FILL, CR, ESS_LOOK, F, safeBottom, safeTop } from './crLook'

export function Btn({ children, onPress, lit, danger, disabled, style, label }: {
  children: ReactNode; onPress?: () => void; lit?: boolean; danger?: boolean; disabled?: boolean; style?: CSSProperties; label?: string
}) {
  const bg = disabled ? 'rgba(236,238,255,.05)'
    : lit ? `linear-gradient(180deg, #e9a874, ${CR.copper} 55%, #a8612f)`
    : danger ? 'rgba(255,138,138,.14)' : 'rgba(208,219,255,.08)'
  return (
    <button type="button" className="cr-press" onClick={onPress} disabled={disabled} aria-label={label}
      style={{
        minHeight: 46, padding: '0 14px', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        background: bg, color: disabled ? 'rgba(236,238,255,.32)' : lit ? '#2a1206' : danger ? '#ffd0d0' : CR.ink,
        boxShadow: lit && !disabled
          ? `0 0 16px rgba(201,130,78,.35), inset 0 1px 0 rgba(255,230,200,.6), inset 0 -3px 0 rgba(90,40,10,.35)`
          : `inset 0 0 0 1px ${danger ? 'rgba(255,138,138,.45)' : disabled ? CR.faint : CR.brassEdge}`,
        fontFamily: F.body, fontWeight: 700, fontSize: 15, letterSpacing: '.02em', whiteSpace: 'nowrap', ...style,
      }}>{children}</button>
  )
}

/** A sheet over the workshop. `onClose` adds the scrim tap and a close button. */
export function Sheet({ title, sub, children, foot, onClose, z = 40 }: {
  title?: ReactNode; sub?: ReactNode; children: ReactNode; foot?: ReactNode; onClose?: () => void; z?: number
}) {
  return (
    <div className="cr-fade-in" style={{ position: 'absolute', inset: 0, zIndex: z, background: 'rgba(6,7,16,.7)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}
      onClick={onClose}>
      <div className="cr-sheet-in" onClick={e => e.stopPropagation()} role="dialog" aria-modal
        style={{
          maxHeight: `calc(100% - ${safeTop} - 12px)`, display: 'flex', flexDirection: 'column',
          background: `linear-gradient(180deg, ${CR.raised}, ${CR.glassSolid} 26%, ${CR.night})`, borderRadius: '22px 22px 0 0',
          boxShadow: `0 -1px 0 ${CR.brassEdge}, 0 -20px 60px rgba(0,0,0,.6)`, paddingBottom: `calc(${safeBottom} + 12px)`,
        }}>
        {(title || onClose) && (
          <div style={{ flex: 'none', display: 'flex', alignItems: 'flex-start', gap: 10, padding: '16px 16px 8px' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {title && <div style={{ fontFamily: F.disp, fontSize: 22, lineHeight: 1.15, color: CR.ink }}>{title}</div>}
              {sub && <div style={{ marginTop: 4, fontSize: 14, lineHeight: 1.35, color: CR.dim }}>{sub}</div>}
            </div>
            {onClose && (
              <button type="button" className="cr-press" onClick={onClose} aria-label="Close"
                style={{ flex: 'none', width: 40, height: 40, borderRadius: 20, background: 'rgba(208,219,255,.08)', color: CR.ink, fontSize: 20, lineHeight: '40px' }}>×</button>
            )}
          </div>
        )}
        <div className="cr-scroll" style={{ flex: 1, minHeight: 0, padding: '4px 16px 16px' }}>{children}</div>
        {foot && <div style={{ flex: 'none', display: 'flex', gap: 10, padding: '8px 16px 0' }}>{foot}</div>}
      </div>
    </div>
  )
}

/** Small capitals: what a number or a row is. */
export const Label = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <span style={{ fontFamily: F.body, fontWeight: 700, fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: CR.dim, ...style }}>{children}</span>
)

/** One essence as a glowing drop (or the prism for `any`). */
export function Drop({ e, size = 14, n, style }: { e: Ess | 'any'; size?: number; n?: number; style?: CSSProperties }) {
  const look = e === 'any' ? null : ESS_LOOK[e]
  const bg = look ? `radial-gradient(circle at 35% 30%, rgba(255,255,255,.7) 0 12%, ${look.liquid} 34%, ${look.deep} 100%)` : ANY_FILL
  return (
    <span aria-label={`${n ?? 1} ${look?.name ?? 'any'}`} style={{
      position: 'relative', flex: 'none', width: size, height: size, borderRadius: '50%', background: bg, display: 'inline-flex',
      alignItems: 'center', justifyContent: 'center', boxShadow: look ? `0 0 ${Math.round(size / 2)}px ${look.glow}` : '0 0 6px rgba(255,255,255,.3)',
      fontFamily: F.num, fontWeight: 800, fontSize: Math.round(size * 0.66), lineHeight: 1, color: look?.ink ?? '#1a1030', ...style,
    }}>{n !== undefined && n > 1 ? n : null}</span>
  )
}

const PIP_ORDER: Array<Ess | 'any'> = ['ember', 'tide', 'bloom', 'gold', 'any']
/** An amount of essence as drops: each kind once, its count inside when more than one. */
export function Pips({ p, size = 14, gap = 3, empty = 'free' }: { p: Pips | Partial<Record<Ess, number>>; size?: number; gap?: number; empty?: ReactNode }) {
  const kinds = PIP_ORDER.filter(k => ((p as Pips)[k] ?? 0) > 0)
  if (!kinds.length) return <span style={{ fontFamily: F.body, fontSize: Math.max(11, size - 1), color: CR.dim }}>{empty}</span>
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap }}>
      {kinds.map(k => <Drop key={k} e={k} size={size} n={(p as Pips)[k]} />)}
    </span>
  )
}

/** A vial of essence: the liquid rises with the count. `cap` is where the vial is full. Glass with essence in it is lit
 *  in that essence's colour. `showCount` off: the caller writes the count under the vial instead. */
export function Vial({ e, n, cap = 6, width = 44, height = 78, onPress, picked, label, showCount = true }: {
  e: Ess; n: number; cap?: number; width?: number; height?: number; onPress?: () => void; picked?: boolean; label?: string; showCount?: boolean
}) {
  const look = ESS_LOOK[e]
  const bodyH = height - 14
  const fill = Math.max(0, Math.min(1, n / cap))
  // proportional to the count; the floor only keeps 1 visible
  const liquidH = n > 0 ? Math.max(6, fill * (bodyH - 4)) : 0
  const lit = n > 0
  const rim = picked ? look.liquid : lit ? `color-mix(in oklab, ${look.liquid} 70%, transparent)` : 'rgba(208,219,255,.34)'
  const inner = (
    <>
      {/* the stopper (brass) and the neck */}
      <span style={{ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', width: width * 0.42, height: 7, borderRadius: 3, background: `linear-gradient(180deg, ${CR.brass}, ${CR.copperDeep})` }} />
      <span style={{
        position: 'absolute', top: 6, left: 0, right: 0, bottom: 0, borderRadius: `${width * 0.22}px ${width * 0.22}px ${width * 0.46}px ${width * 0.46}px`,
        background: lit
          ? `linear-gradient(90deg, color-mix(in oklab, ${look.liquid} 24%, transparent), color-mix(in oklab, ${look.liquid} 8%, transparent) 40%, color-mix(in oklab, ${look.liquid} 18%, transparent))`
          : 'linear-gradient(90deg, rgba(208,219,255,.10), rgba(208,219,255,.03) 40%, rgba(208,219,255,.09))',
        boxShadow: `inset 0 0 0 ${lit || picked ? 1.6 : 1.2}px ${rim}${lit ? `, 0 0 ${10 + fill * 16}px ${look.glow}` : ''}`, overflow: 'hidden',
      }}>
        {n > 0 && (
          <span className="cr-liquid" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: liquidH, background: `linear-gradient(180deg, ${look.liquid}, ${look.deep})` }}>
            <span className="cr-surface" style={{ position: 'absolute', left: '-10%', right: '-10%', top: -3, height: 6, borderRadius: '50%', background: look.liquid, filter: 'brightness(1.25)' }} />
            {[0, 1, 2].map(i => (
              <span key={i} className="cr-bubble" style={{ left: `${22 + i * 24}%`, bottom: 3, width: 3 + (i % 2), height: 3 + (i % 2), ['--d' as string]: `${2.2 + i * 0.7}s`, ['--dl' as string]: `${-i * 0.9}s`, ['--h' as string]: `${-Math.max(8, liquidH - 8)}px` }} />
            ))}
          </span>
        )}
        {/* the glass's highlight */}
        <span style={{ position: 'absolute', top: 6, bottom: 10, left: '16%', width: 3, borderRadius: 2, background: 'rgba(255,255,255,.18)' }} />
      </span>
      {showCount && <span style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(4, bodyH * 0.28), textAlign: 'center', fontFamily: F.num, fontWeight: 800, fontSize: Math.round(width * 0.5), lineHeight: 1,
        color: n > 0 ? '#fff' : 'rgba(236,238,255,.4)', textShadow: n > 0 ? `0 1px 3px ${look.deep}, 0 0 8px rgba(0,0,0,.5)` : 'none' }}>{n}</span>}
    </>
  )
  const box: CSSProperties = { position: 'relative', width, height, flex: 'none', display: 'block' }
  return onPress
    ? <button type="button" className="cr-press" onClick={onPress} aria-label={label ?? `${n} ${look.name}`} style={box}>{inner}</button>
    : <span role="img" aria-label={label ?? `${n} ${look.name}`} style={box}>{inner}</span>
}

/** A choice chip (an essence, a foe, a card). */
export function Chip({ children, on, onPress, disabled, tint, style }: {
  children: ReactNode; on?: boolean; onPress?: () => void; disabled?: boolean; tint?: string; style?: CSSProperties
}) {
  return (
    <button type="button" className="cr-press" onClick={onPress} disabled={disabled} aria-pressed={on}
      style={{
        minHeight: 36, padding: '0 11px', borderRadius: 18, display: 'inline-flex', alignItems: 'center', gap: 6, flex: 'none',
        background: on ? (tint ? `color-mix(in oklab, ${tint} 28%, ${CR.glassSolid})` : 'rgba(201,130,78,.28)') : 'rgba(208,219,255,.06)',
        boxShadow: `inset 0 0 0 ${on ? 1.5 : 1}px ${on ? (tint ?? CR.copper) : CR.edge}`,
        color: disabled ? 'rgba(236,238,255,.32)' : CR.ink, fontFamily: F.body, fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', ...style,
      }}>{children}</button>
  )
}

/** Choose one essence. */
export function EssChips({ value, onPick, allowed = ESSES }: { value?: Ess; onPick: (e: Ess) => void; allowed?: readonly Ess[] }) {
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 6 }}>
      {ESSES.map(e => (
        <Chip key={e} on={value === e} tint={ESS_LOOK[e].liquid} disabled={!allowed.includes(e)} onPress={() => onPick(e)}>
          <Drop e={e} size={14} />{ESS_LOOK[e].name}
        </Chip>
      ))}
    </span>
  )
}

/** The alembic: the game's mark, drawn in copper with a glowing flask. */
export function Alembic({ size = 64, glow = true }: { size?: number; glow?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ overflow: 'visible', filter: glow ? `drop-shadow(0 0 ${size / 6}px rgba(167,183,255,.55))` : undefined }}>
      <defs>
        <radialGradient id="cr-al-flask" cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#e6dcff" />
          <stop offset=".5" stopColor="#9a8bff" />
          <stop offset="1" stopColor="#3e4783" />
        </radialGradient>
      </defs>
      <circle cx="9" cy="15" r="5.5" fill="url(#cr-al-flask)" />
      <path d="M7.6 9.6A5.5 5.5 0 1 0 10.4 9.6M7.6 9.6V7M10.4 9.6V7M6.6 7h4.8M6.9 7a2.1 2.1 0 0 1 4.2 0M10.8 5.6l8.4 4.4v1.6" fill="none" stroke={CR.copper} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.4 15.6h9.2" stroke="rgba(255,255,255,.5)" strokeWidth=".6" />
      <circle cx="19.2" cy="14" r=".9" fill="#c9b8ff" />
    </svg>
  )
}

/** The height of an element, kept up to date (0 until it is laid out). */
export function useHeight<T extends HTMLElement>(): [RefObject<T>, number] {
  const ref = useRef<T>(null)
  const [h, setH] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setH(el.clientHeight)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setH(el.clientHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, h]
}
