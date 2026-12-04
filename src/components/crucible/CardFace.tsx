// Crucible's card faces. Recipes and Apparatus are dark glass with a cream apothecary label (a copper band for a Recipe,
// brass and a cog for an Apparatus); an order is a sheet of parchment with a wax seal for its VP. Text always comes from
// crText, so a face can never say something the card doesn't do. Sizes: `compact` (a grid or hand card, any width from
// about 96 px), `full` (a sheet) and the landscape `OrderTag` for the board.
import type { CSSProperties, ReactNode } from 'react'
import { crCard, crText } from '../../data/crucible'
import type { CrCard, CrCommission } from '../../data/crucible'
import { CR, F, ageNumeral } from './crLook'
import { Pips } from './ui'

const KIND: Record<CrCard['kind'], string> = { recipe: 'Recipe', apparatus: 'Apparatus', commission: 'Order' }
const PARCHMENT = 'linear-gradient(170deg, #f4e9d2, #e8d6b2 70%, #dcc59b)'
const LABEL = 'linear-gradient(180deg, #f6eedb, #e9dcbd)'
const INK = '#2b2233'

/** A small drawn mark for each kind (a flask, a cog, a sealed letter). */
export function KindMark({ kind, size = 12, color = CR.brass }: { kind: CrCard['kind']; size?: number; color?: string }) {
  const d = kind === 'recipe' ? 'M9.5 3h5M10.5 3v5.5L5 18.5A1.6 1.6 0 0 0 6.4 21h11.2a1.6 1.6 0 0 0 1.4-2.5L13.5 8.5V3M7.5 14h9'
    : kind === 'apparatus' ? 'M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1'
    : 'M3.5 6.5h17v11h-17zM3.5 6.5l8.5 6.5 8.5-6.5'
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}><path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

/** The wax seal with an order's VP. */
export function Seal({ vp, size = 30, bonus = 0 }: { vp: number; size?: number; bonus?: number }) {
  return (
    <span aria-label={`${vp} VP`} style={{
      position: 'relative', flex: 'none', width: size, height: size, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      background: 'radial-gradient(circle at 38% 32%, #b0567a, #7a2148 60%, #4e1030)', boxShadow: '0 1px 2px rgba(0,0,0,.45), inset 0 0 0 2px rgba(255,200,220,.18)',
      color: '#ffe9f2', fontFamily: F.num, fontWeight: 800, fontSize: Math.round(size * 0.48), lineHeight: 1,
    }}>
      {vp}
      {bonus > 0 && <span style={{ position: 'absolute', right: -6, top: -6, minWidth: 18, height: 17, padding: '0 3px', borderRadius: 9, background: CR.brass, color: '#2a1d06', fontFamily: F.body, fontWeight: 800, fontSize: 11, lineHeight: '17px', textAlign: 'center' }}>+{bonus}</span>}
    </span>
  )
}

interface FaceProps {
  id: string
  width: number
  /** shown with a raised copper rim */
  selected?: boolean
  /** a glow: it can be done now (deliverable, playable, affordable) */
  glow?: string
  dim?: boolean
  /** an order's VP on the board (its printed VP plus the bonus) */
  vpNow?: number
  badge?: ReactNode
  onPress?: () => void
  label?: string
  style?: CSSProperties
  /** height from the content (a hand card) rather than the fixed card shape */
  fit?: boolean
  /** a taller card than the usual shape (a grid with room to spare) */
  height?: number
}

/** How many lines `text` takes at `fs` in a column `w` wide (a rough measure: about half an em a character). */
function linesFor(text: string, fs: number, w: number): number {
  const perLine = Math.max(6, Math.floor(w / (fs * 0.52)))
  return text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / perLine)), 0)
}

/** The body text's size and line clamp so it fits between the label and the cost row (stepping down to 9 px). */
export function fitText(text: string, name: string, width: number, height: number, fs0: number, nameFs: number): { fs: number; lines: number } {
  const nameLines = Math.min(2, linesFor(name, nameFs * 1.05, width - 22))
  const top = 5 + 5 + 9 + nameLines * nameFs * 1.08
  const foot = Math.max(13, Math.round(width * 0.12)) + 10
  const avail = height - top - foot - 7
  let fs = fs0
  while (fs > 9 && linesFor(text, fs, width - 14) * fs * 1.25 > avail) fs = Math.max(9, fs - 0.5)
  return { fs, lines: Math.max(1, Math.floor(avail / (fs * 1.25))) }
}

/** A card at grid or hand size. */
export function CardFace({ id, width, selected, glow, dim, vpNow, badge, onPress, label, style, fit, height }: FaceProps) {
  const c = crCard(id)
  const h = Math.max(Math.round(width * 1.38), Math.round(height ?? 0))
  const fs = Math.max(9.5, Math.min(12.5, width * 0.095))
  // a narrow card (a hand of five at 375) fits its name on one line
  const narrow = width < 90
  const nameFs = narrow ? Math.max(9, Math.min(11, (width - 14) / (c.name.length * 0.5))) : Math.max(11, Math.min(15, width * 0.118))
  const outer: CSSProperties = {
    position: 'relative', width, height: fit ? undefined : h, flex: 'none', borderRadius: 10, overflow: 'hidden', textAlign: 'left', display: 'flex', flexDirection: 'column',
    opacity: dim ? 0.45 : 1, transform: selected ? 'translateY(-6px)' : undefined, transition: 'transform 160ms ease',
    ...(glow ? { ['--g' as string]: glow } : {}),
    boxShadow: selected ? `0 0 0 2px ${CR.copper}, 0 8px 18px rgba(0,0,0,.5), 0 0 16px rgba(201,130,78,.5)` : '0 3px 8px rgba(0,0,0,.45)',
    ...style,
  }
  const text = c.kind === 'commission' ? '' : crText(c)
  const fitted = fit ? { fs, lines: 7 } : fitText(text, c.name, width, h, fs, nameFs)
  const body = c.kind === 'commission' ? <OrderBody c={c} width={width} fs={fs} nameFs={nameFs} vpNow={vpNow} />
    : (
      <>
        <div style={{ flex: 'none', height: 5, background: c.kind === 'recipe' ? `linear-gradient(90deg, ${CR.copperDeep}, ${CR.copper}, ${CR.copperDeep})` : `linear-gradient(90deg, #8a6a30, ${CR.brass}, #8a6a30)` }} />
        <div style={{ flex: 'none', margin: '5px 5px 0', padding: '4px 6px 5px', borderRadius: 6, background: LABEL, color: INK, boxShadow: 'inset 0 0 0 1px rgba(120,90,50,.35)' }}>
          <div style={{ fontFamily: F.disp, fontSize: nameFs, lineHeight: 1.08, overflow: 'hidden', ...(narrow ? { whiteSpace: 'nowrap', textOverflow: 'ellipsis' } : { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }) }}>{c.name}</div>
        </div>
        <div style={{ flex: fit ? 'none' : 1, minHeight: 0, overflow: 'hidden', padding: '5px 7px 6px' }}>
          <div style={{ fontSize: fitted.fs, lineHeight: 1.25, color: CR.ink, whiteSpace: 'pre-line', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: fitted.lines, WebkitBoxOrient: 'vertical' }}>{text}</div>
        </div>
        <div style={{ flex: 'none', width: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 4, padding: '4px 6px 5px', borderTop: '1px solid rgba(220,184,120,.32)', background: 'rgba(8,10,22,.28)' }}>
          <KindMark kind={c.kind} size={12} color={c.kind === 'recipe' ? CR.copper : CR.brass} />
          <span style={{ flex: 1, minWidth: 0, fontFamily: F.num, fontSize: 13, fontWeight: 700, letterSpacing: '.06em', color: CR.foil, overflow: 'hidden', whiteSpace: 'nowrap' }}>{narrow ? '' : c.age ? ageNumeral(c.age) : 'Start'}</span>
          <Pips p={c.cost} size={Math.max(12, Math.round(width * 0.12))} gap={2} />
        </div>
      </>
    )
  const bg = c.kind === 'commission' ? PARCHMENT : 'linear-gradient(170deg, #2a3058, #1b1f3a 60%, #14172c)'
  const inner = <>{body}{badge}</>
  if (onPress) {
    return (
      <button type="button" className={`cr-press${glow ? ' cr-glow' : ''}`} onClick={onPress} aria-label={label ?? `${c.name}, ${KIND[c.kind]}`} style={{ ...outer, background: bg }}>{inner}</button>
    )
  }
  return <div className={glow ? 'cr-glow' : undefined} style={{ ...outer, background: bg }}>{inner}</div>
}

function OrderBody({ c, width, fs, nameFs, vpNow }: { c: CrCommission; width: number; fs: number; nameFs: number; vpNow?: number }) {
  const vp = vpNow ?? c.vp
  return (
    <>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'flex-start', gap: 4, padding: '7px 6px 0 8px' }}>
        <div style={{ flex: 1, minWidth: 0, fontFamily: F.disp, fontSize: nameFs, lineHeight: 1.08, color: INK, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{c.name}</div>
        <Seal vp={vp} size={Math.max(24, Math.round(width * 0.26))} bonus={vp - c.vp} />
      </div>
      <div style={{ flex: 'none', padding: '6px 8px 0' }}><Pips p={c.need} size={Math.max(14, Math.round(width * 0.15))} /></div>
      <div style={{ flex: 1, minHeight: 0, padding: '5px 8px 0', fontSize: fs * 0.95, lineHeight: 1.25, color: '#4a3d55', overflow: 'hidden' }}>
        {c.cond ? crText(c).split(' Only ')[1]?.replace(/^./, s => s.toUpperCase()) ?? '' : c.flavor ?? ''}
      </div>
      <div style={{ flex: 'none', width: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px 5px', borderTop: '1px solid rgba(80,60,40,.3)' }}>
        <KindMark kind="commission" size={11} color="#7a2148" />
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.05em', whiteSpace: 'nowrap', textTransform: 'uppercase', color: '#6a5a70' }}>{c.scope === 'private' ? 'Private' : 'Public'}{width >= 104 ? ` ${ageNumeral(c.age)}` : ''}</span>
      </div>
    </>
  )
}

/** A card in full, for a sheet: everything it says, its flavour, what it costs. */
export function FullCard({ id, vpNow }: { id: string; vpNow?: number }) {
  const c = crCard(id)
  const order = c.kind === 'commission'
  return (
    <div style={{
      width: 'min(300px, 100%)', borderRadius: 16, overflow: 'hidden', margin: '0 auto',
      background: order ? PARCHMENT : 'linear-gradient(170deg, #2a3058, #1b1f3a 60%, #14172c)',
      boxShadow: `0 0 36px rgba(167,183,255,.22), 0 10px 30px rgba(0,0,0,.5)${order ? '' : `, inset 0 0 0 1px ${CR.brassEdge}`}`,
    }}>
      {!order && <div style={{ height: 7, background: c.kind === 'recipe' ? `linear-gradient(90deg, ${CR.copperDeep}, ${CR.copper}, ${CR.copperDeep})` : `linear-gradient(90deg, #8a6a30, ${CR.brass}, #8a6a30)` }} />}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, margin: order ? '16px 16px 0' : '10px 10px 0', padding: order ? 0 : '10px 12px', borderRadius: 8, background: order ? 'transparent' : LABEL }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: F.disp, fontSize: 24, lineHeight: 1.1, color: INK }}>{c.name}</div>
          <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700, letterSpacing: '.12em', textTransform: 'uppercase', color: '#6a5a70' }}>
            <KindMark kind={c.kind} size={12} color={order ? '#7a2148' : c.kind === 'recipe' ? CR.copperDeep : '#8a6a30'} />
            {order ? `${(c as CrCommission).scope === 'private' ? 'Private' : 'Public'} order` : KIND[c.kind]} · {c.age ? `Age ${ageNumeral(c.age)}` : 'Starting card'}
          </div>
        </div>
        {order && <Seal vp={vpNow ?? c.vp} size={44} bonus={(vpNow ?? c.vp) - c.vp} />}
      </div>
      <div style={{ padding: '12px 16px 4px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: order ? '#6a5a70' : CR.dim }}>{order ? 'Needs' : c.kind === 'recipe' ? 'Recruit for' : 'Build for'}</span>
        <Pips p={order ? (c as CrCommission).need : c.cost} size={20} />
      </div>
      <div style={{ padding: '6px 16px 14px', fontSize: 16, lineHeight: 1.4, color: order ? INK : CR.ink, whiteSpace: 'pre-line' }}>{crText(c)}</div>
      {c.flavor && <div style={{ padding: '0 16px 16px', fontFamily: F.num, fontStyle: 'italic', fontSize: 14, color: order ? '#6a5a70' : CR.dim }}>{c.flavor}</div>}
    </div>
  )
}

/** A board order at strip size (landscape): name, need, seal. */
export function OrderTag({ id, vpNow, glow, onPress, mine, width = 132 }: { id: string; vpNow?: number; glow?: string; onPress?: () => void; mine?: boolean; width?: number }) {
  const c = crCard(id) as CrCommission
  const vp = vpNow ?? c.vp
  return (
    <button type="button" className={`cr-press${glow ? ' cr-glow' : ''}`} onClick={onPress} aria-label={`${c.name}: ${vp} VP${glow ? ', you can deliver it' : ''}`}
      style={{
        position: 'relative', flex: 'none', width, height: 70, borderRadius: 10, background: PARCHMENT, color: INK, textAlign: 'left',
        display: 'flex', flexDirection: 'column', padding: '6px 6px 6px 8px', gap: 4, ...(glow ? { ['--g' as string]: glow } : {}),
        boxShadow: mine ? `0 0 0 1.5px ${CR.copper}, 0 3px 8px rgba(0,0,0,.4)` : '0 3px 8px rgba(0,0,0,.4)',
      }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
        <span style={{ flex: 1, minWidth: 0, fontFamily: F.disp, fontSize: 13, lineHeight: 1.08, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{c.name}</span>
        <Seal vp={vp} size={26} bonus={vp - c.vp} />
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 4 }}>
        <Pips p={c.need} size={15} gap={2} />
        {c.cond && <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 800, letterSpacing: '.08em', color: '#7a2148' }}>IF…</span>}
      </div>
    </button>
  )
}
