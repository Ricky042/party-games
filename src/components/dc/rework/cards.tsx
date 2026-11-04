// The Rework's card faces at every size (design_handoff_rework/README.md §2.4): tile (hand, choice grids), Pack cell
// (the Pack at 8–12), Pack row (4–6), mini (the table, piles, chips), full cover (read in full, reveals), chip (in front
// of you), the draft card, and the stacks row (Kick, the Super-Villain). Every face: the source frame (3 px of source
// colour inside a 2 px ink border; a bridge split on the 135° diagonal), the white cost box, pips against it, the name,
// the subtype mark + word, the source glyph, VP; art never behind text. A back face is the variant cover: ink inside the
// same frame, a chrome cost box and the FLIPPED tag.
import type React from 'react'
import type { CardFaceData, RwFaceData } from '../types'
import { rw, disp, num, body, chipTint } from './theme'
import { typeTint } from '../tokens'
import { SRC, SUB, Coin, Glyph, Mark, Pips, SubMark, VpMark, TrainBadge, FlipTab, FlipTag, ModTab, PowerTag } from './parts'
import type { Src } from './parts'

const KW = /\b(Transform \d|Rally (?:Hero|Villain|Equipment|Super Power|Location)|Duo (?:[A-Z][a-z]+(?: [A-Z][a-z]+)*)|Attack|Defend|Training|Mimic \d|Deploy|Mod|Rampage \d+|Conquer|Corrupt|Ritual|Accelerate|Mutate|Ongoing|Game end|First Appearance)\b/g

/** Rules text with its keywords set in caps at .9em. */
export function Rules({ text, style, clamp }: { text: string; style?: React.CSSProperties; clamp?: number }) {
  const lines = text.split('\n')
  return (
    <div style={{ ...body(13, 700, { lineHeight: 1.22 }), color: 'inherit', textWrap: 'pretty', ...(clamp ? { overflow: 'hidden', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: clamp } : {}), ...style } as React.CSSProperties}>
      {lines.map((l, i) => <span key={i}>{i ? <br /> : null}{kwSplit(l)}</span>)}
    </div>
  )
}
function kwSplit(l: string): React.ReactNode[] {
  const out: React.ReactNode[] = []
  let last = 0
  for (const m of l.matchAll(KW)) {
    if (m.index! > last) out.push(l.slice(last, m.index))
    out.push(<span key={m.index} style={{ textTransform: 'uppercase', fontSize: '.9em', letterSpacing: '.03em', whiteSpace: 'nowrap' }}>{m[0]}</span>)
    last = m.index! + m[0].length
  }
  if (last < l.length) out.push(l.slice(last))
  return out
}

const data = (card: CardFaceData): RwFaceData => card.rw ?? { src: ['colourless'], sub: card.type === 'weakness' ? 'weakness' : 'starter' }

/** The frame's colour: the source, or a bridge split on the diagonal (first source top-left). */
export function frameBg(src: Src[]): string {
  return src.length > 1 ? `linear-gradient(135deg, ${SRC[src[0]].c} 0 50%, ${SRC[src[1]].c} 50% 100%)` : SRC[src[0]].c
}
const srcName = (src: Src[]) => src.map(s => SRC[s].name).join(' / ')

/** The art slot: the card's picture, or rays in its source with the subtype mark (the fallback until pictures are picked). */
export function Art({ card, sil = 28, style, big, focus }: { card: CardFaceData; sil?: number; style?: React.CSSProperties; big?: boolean; focus?: string }) {
  const d = data(card)
  const a1 = SRC[d.src[0]].c, a2 = d.src.length > 1 ? SRC[d.src[1]].c : SRC[d.src[0]].c2
  return (
    <div style={{ position: 'relative', overflow: 'hidden', background: a1, ...style }}>
      {d.art ? <img src={`${import.meta.env.BASE_URL}dc-art/${card.id}${big ? '-1024' : ''}.webp`} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: focus }} /> : (
        <>
          <div style={{ position: 'absolute', inset: '-40%', background: `repeating-conic-gradient(from -4deg, ${a1} 0deg 8deg, ${a2} 8deg 16deg)` }} />
          <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle, rgba(26,27,43,.3) 1.2px, transparent 1.5px)', backgroundSize: '4px 4px',
            WebkitMaskImage: 'radial-gradient(circle, transparent 30%, #000 85%)', maskImage: 'radial-gradient(circle, transparent 30%, #000 85%)' }} />
          <span style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', zIndex: 1, filter: `drop-shadow(2px 2px 0 ${rw.ink})`, display: 'flex' }}>
            <SubMark sub={d.sub} size={sil} />
          </span>
        </>
      )}
    </div>
  )
}

/** The type line: subtype mark + word · source glyph(s) (+ word) · VP. */
export function TypeLine({ card, z = 12, srcWord = true, subWord = true, vp = true, extra, style }: { card: CardFaceData; z?: number; srcWord?: boolean; subWord?: boolean; vp?: boolean; extra?: React.ReactNode; style?: React.CSSProperties }) {
  const d = data(card)
  const flipped = !!d.back
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, ...body(11, 600, { lineHeight: 1 }), color: flipped ? rw.chrome : rw.muted, whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', ...style }}>
      <SubMark sub={d.sub} size={z} />{subWord ? <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{SUB[d.sub].n}</span> : null}
      <span>·</span>{d.src.map(s => <Glyph key={s} s={s} size={z} />)}{srcWord ? <span>{srcName(d.src)}</span> : null}
      {vp && card.vp !== '' && card.vp !== undefined ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flex: 'none' }}>· <VpMark size={z - 1} />{card.vp}</span> : null}
      {extra}
    </div>
  )
}

/** The frame: source colour inside an ink border; the face inside it card (or ink for a back). */
function Frame({ card, children, style, pad = 3, border = 2, radius = 6, shadow = '2px 2px 0 ' + rw.ink, dc, onClick, label, over }: {
  card: CardFaceData; children: React.ReactNode; style?: React.CSSProperties; pad?: number; border?: number; radius?: number; shadow?: string; dc?: string; onClick?: () => void; label?: string
  /** what hangs off the card (badges, tabs, tags): outside the face, so nothing clips it */
  over?: React.ReactNode
}) {
  const d = data(card)
  return (
    <div data-dc={dc} onClick={onClick} role={onClick ? 'button' : undefined} aria-label={label}
      style={{ position: 'relative', boxSizing: 'border-box', border: border + 'px solid ' + rw.ink, borderRadius: radius, background: frameBg(d.src), padding: pad, boxShadow: shadow, cursor: onClick ? 'pointer' : undefined, ...style }}>
      <div style={{ position: 'relative', height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: Math.max(2, radius - 3),
        border: (border > 2 ? 2 : 1.5) + 'px solid ' + rw.ink, background: d.back ? rw.flip : typeTint[d.sub], color: d.back ? rw.card : rw.ink }}>
        {children}
      </div>
      {over}
    </div>
  )
}

/** The cost box: white (chrome on a back); the price now big with the printed cost struck small when lower. */
function CostBox({ card, w, size, h, column, pips, pipSize, children }: { card: CardFaceData; w: number; size: number; h?: number | string; column?: boolean; pips?: boolean; pipSize?: number; children?: React.ReactNode }) {
  const d = data(card)
  const pr = d.price
  const lower = !!pr && pr.now < pr.printed
  const shown = pr ? pr.now : card.superVillain || card.cost !== undefined ? card.cost : '–'
  return (
    <div style={{ flex: 'none', width: w, height: h, position: 'relative', boxSizing: 'border-box', background: d.back ? rw.chrome : lower ? rw.gold : rw.white, color: rw.ink, borderRight: '2px solid ' + rw.ink,
      display: 'flex', flexDirection: column ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: column ? 3 : 0 }}>
      {lower ? <s data-rw="struck" style={{ ...num(Math.max(13, Math.round(size * 0.62)), { fontWeight: 800 }), color: rw.stamp, textDecorationThickness: 2.5, textDecorationColor: rw.stamp, lineHeight: 0.9 }}>{pr!.printed}</s> : null}
      <span style={num(size)}>{d.backstory && !card.cost ? '–' : shown}</span>
      {pips ? <Pips pips={d.pips} size={pipSize} lit={d.lit} /> : null}
      {children}
    </div>
  )
}

// ── Tile: the hand, choice grids ──

/** A hand tile: header 28 (cost, pips, name), then art 30% beside the text and the type line. `short`: no text. */
export function RwTile({ card, short, dc, onClick, style, dim }: { card: CardFaceData; short?: boolean; dc?: string; onClick?: () => void; style?: React.CSSProperties; dim?: boolean }) {
  const d = data(card)
  return (
    <Frame card={card} dc={dc} onClick={onClick} label={card.name} style={{ height: '100%', minHeight: 58, opacity: dim ? 0.6 : 1, ...style }}
      over={<>{d.counters ? <TrainBadge n={d.counters} /> : null}{d.mods?.length ? <ModTab names={d.mods.map(m => m.name)} style={{ bottom: -12 }} /> : null}
        {d.flip ? <FlipTab cost={d.flip.cost} ready={d.flip.ready} style={{ top: 4, bottom: 'auto', right: -6 }} /> : null}</>}>
      <div style={{ display: 'flex', alignItems: 'stretch', height: 28, flex: 'none', borderBottom: '2px solid ' + rw.ink }}>
        <CostBox card={card} w={28} size={20} />
        {d.pips?.n ? <span style={{ display: 'flex', alignItems: 'center', padding: '0 3px 0 4px', borderRight: '1.5px solid rgba(26,27,43,.25)' }}><Pips pips={d.pips} size={13} lit={d.lit} /></span> : null}
        <div style={{ alignSelf: 'center', padding: '0 6px', flex: 1, minWidth: 0, ...disp(17), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</div>
      </div>
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <Art card={card} sil={22} style={{ flex: 'none', width: '30%', maxWidth: 84, borderRight: '2px solid ' + rw.ink }} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '5px 6px', minWidth: 0, gap: 4 }}>
          {short ? <span /> : <Rules text={card.text} clamp={4} />}
          <TypeLine card={card} srcWord={false} extra={d.back ? <FlipTag /> : null} />
        </div>
      </div>
    </Frame>
  )
}

// ── The Pack: cell (8–12) and row (4–6) ──

export interface PackAct { can: boolean; need: number; watch?: boolean; onBuy?: () => void }

function BuyTab({ act, wide }: { act: PackAct; wide?: boolean }) {
  if (act.watch) return null
  if (act.can) {
    return (
      <button onClick={e => { e.stopPropagation(); act.onBuy?.() }} aria-label="Buy" style={{ flex: 'none', width: wide ? 52 : 26, border: 0, borderLeft: '2px solid ' + rw.ink, background: rw.gold, color: rw.ink,
        display: 'flex', alignItems: 'center', justifyContent: 'center', ...disp(wide ? 16 : 12, { letterSpacing: '.06em' }), writingMode: 'vertical-rl', transform: 'rotate(180deg)', padding: 0, cursor: 'pointer' }}>BUY</button>
    )
  }
  return (
    <div style={{ flex: 'none', width: wide ? 52 : 26, borderLeft: '2px dashed ' + rw.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, ...num(15), color: rw.ink }}>
      +{act.need}{wide ? <small style={body(9, 600, { lineHeight: 1 })}>more</small> : null}
    </div>
  )
}

/** A Pack cell: price box 32 (price, struck printed, pips under), the art column, name, type line, text when tall enough
 *  (container query), the BUY tab or +N. */
export function RwCell({ card, act, dc, onClick, style }: { card: CardFaceData; act: PackAct; dc?: string; onClick?: () => void; style?: React.CSSProperties }) {
  const dim = !act.can && !act.watch
  return (
    <Frame card={card} dc={dc} onClick={onClick} label={card.name} pad={2} style={{ minHeight: 44, height: '100%', ...style }}>
      <div className="rw-cell" style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <div style={{ display: 'flex', flex: 1, minWidth: 0, opacity: dim ? 0.6 : 1 }}>
          <CostBox card={card} w={34} size={24} column pips pipSize={12} />
          <Art card={card} sil={18} style={{ flex: 'none', width: 'clamp(26px, 19cqw, 64px)', borderRight: '2px solid ' + rw.ink }} />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, padding: '3px 5px' }}>
            <div style={{ ...disp(16), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</div>
            <TypeLine card={card} z={11} srcWord={false} subWord={false} />
            <div className="rw-cell-text" style={{ ...body(12, 700, { lineHeight: 1.18 }), overflow: 'hidden', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2 } as React.CSSProperties}>
              <Rules text={card.text} style={{ fontSize: 12, lineHeight: 1.18 }} />
            </div>
          </div>
        </div>
        <BuyTab act={act} />
      </div>
    </Frame>
  )
}

/** A Pack row: price box 44, art 24% (≤ 96), name / text 2 lines / type line, BUY 52 or +N more. */
export function RwRow({ card, act, dc, onClick, style }: { card: CardFaceData; act: PackAct; dc?: string; onClick?: () => void; style?: React.CSSProperties }) {
  const dim = !act.can && !act.watch
  return (
    <Frame card={card} dc={dc} onClick={onClick} label={card.name} pad={2} style={{ minHeight: 52, maxHeight: 96, height: '100%', ...style }}>
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <div style={{ display: 'flex', flex: 1, minWidth: 0, opacity: dim ? 0.6 : 1 }}>
          <CostBox card={card} w={44} size={27} column pips pipSize={13} />
          <Art card={card} sil={26} style={{ flex: 'none', width: '24%', maxWidth: 96, borderRight: '2px solid ' + rw.ink }} />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, padding: '3px 7px' }}>
            <div style={{ ...disp(19), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</div>
            <Rules text={card.text} clamp={2} style={{ fontSize: 12.5 }} />
            <TypeLine card={card} z={12} />
          </div>
        </div>
        <BuyTab act={act} wide />
      </div>
    </Frame>
  )
}

/** A Pack tile, Justice League Dark's line-up tile in the Rework's frame (the user's call, 2026-11-04): the picture fills
 *  it, the price box on its corner (struck printed price, pips under), the name and the text's first line. Tapping reads
 *  it in full (BUY is there); on your turn a card you can't afford is greyed out. */
export function RwPackTile({ card, act, dc, onClick }: { card: CardFaceData; act: PackAct; dc?: string; onClick?: () => void }) {
  const grey = !act.can && !act.watch
  const d = data(card)
  const first = card.text.split('\n')[0] ?? ''
  return (
    <Frame card={card} dc={dc} onClick={onClick} label={card.name + ', cost ' + (d.price?.now ?? card.cost) + (act.can && !act.watch ? ', you can afford it' : '')} pad={2}
      style={{ minHeight: 0, height: '100%', opacity: grey ? 0.5 : 1, filter: grey ? 'grayscale(.85)' : undefined }}>
      <div className="rw-tile" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative', borderBottom: '2px solid ' + rw.ink }}>
          <Art card={card} sil={24} focus="center 30%" style={{ position: 'absolute', inset: 0 }} />
          <div style={{ position: 'absolute', left: 0, top: 0, display: 'flex', height: 22, borderBottom: '2px solid ' + rw.ink, zIndex: 1 }}>
            <CostBox card={card} w={d.price && d.price.now < d.price.printed ? 40 : 24} size={17} />
            {d.pips?.n ? <span style={{ display: 'flex', alignItems: 'center', padding: '0 3px', background: rw.white, borderRight: '2px solid ' + rw.ink }}><Pips pips={d.pips} size={10} lit={d.lit} /></span> : null}
          </div>
        </div>
        <div style={{ flex: 'none', padding: '3px 6px 2px', ...disp(15, { lineHeight: 1.05 }), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</div>
        <div className="rw-tile-text" style={{ flex: 'none', padding: '0 6px 4px', marginTop: -1, ...body(10.5, 600, { lineHeight: 1.2 }), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{first}</div>
      </div>
    </Frame>
  )
}

/** A gap in the Pack: the slot's size, dashed, naming the buyer. */
export function RwGap({ title = 'Bought', line = 'No refill till the Pack’s empty', dc, style, onInk }: { title?: string; line?: string; dc?: string; style?: React.CSSProperties; onInk?: boolean }) {
  return (
    <div data-dc={dc} style={{ boxSizing: 'border-box', border: '2px dashed ' + (onInk ? rw.mutedOnInk : rw.muted), borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2,
      ...body(11, 600, { lineHeight: 1.2 }), color: onInk ? rw.mutedOnInk : rw.muted, textAlign: 'center', padding: 4, background: onInk ? 'transparent' : 'rgba(248,245,236,.35)', minHeight: 44, overflow: 'hidden', ...style }}>
      <b style={{ ...disp(14), color: onInk ? rw.card : rw.ink }}>{title}</b>
      <span>{line}</span>
    </div>
  )
}

// ── Mini: the table, piles, chips ──

/** A mini: 64 × 94 (56 × 82 at 667; 52 × 76 watching). Header 17 (cost, pips, glyphs), art, name strip; the Power tag,
 *  the ↻ tab, the Training badge, the Mod tab and the Rampage meter around it. */
export function RwMini({ card, w = 64, h = 94, power, dc, onClick, style, onFlip }: { card: CardFaceData; w?: number; h?: number; power?: number; dc?: string; onClick?: () => void; style?: React.CSSProperties
  /** the ↻ tab opens the flip screen */
  onFlip?: () => void }) {
  const d = data(card)
  return (
    <Frame card={card} dc={dc} onClick={onFlip && d.flip ? onFlip : onClick} label={card.name + (d.flip ? `, can flip for ${d.flip.cost}` : '')} pad={2} style={{ width: w, height: h, flex: 'none', ...style }}
      over={<>
        {power ? <PowerTag n={power} /> : null}
        {d.flip ? <FlipTab cost={d.flip.cost} ready={d.flip.ready} /> : null}
        {d.counters ? <TrainBadge n={d.counters} scale={0.8} /> : null}
        {d.mods?.length ? <ModTab names={d.mods.map(m => m.name)} /> : null}
        {d.rampage ? <RampageMeter x={d.rampage.x} now={d.rampage.now} /> : null}
      </>}>
      <div style={{ display: 'flex', alignItems: 'center', height: 17, flex: 'none', gap: 2, paddingRight: 2, borderBottom: '1.5px solid ' + rw.ink }}>
        <div style={{ width: 17, height: '100%', flex: 'none', background: d.back ? rw.chrome : rw.white, color: rw.ink, borderRight: '1.5px solid ' + rw.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', ...num(13) }}>
          {d.backstory && !card.cost ? '–' : card.cost}
        </div>
        <Pips pips={d.pips} size={10} lit={d.lit} />
        <span style={{ marginLeft: 'auto', display: 'flex' }}>{d.src.map(s => <Glyph key={s} s={s} size={10} />)}</span>
      </div>
      <Art card={card} sil={typeof w === 'number' && !Number.isNaN(w) ? Math.round(w * 0.31) : 20} style={{ flex: 1, minHeight: 0 }} />
      <div style={{ flex: 'none', ...disp(11), padding: 3, borderTop: '1.5px solid ' + rw.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</div>
    </Frame>
  )
}

/** The Rampage meter under a mini: RAMPAGE 8 · 7/8, gold with ✓ when reached. */
export function RampageMeter({ x, now }: { x: number; now: number }) {
  const done = now >= x
  return (
    <span data-rw="meter" style={{ position: 'absolute', left: 2, right: 2, bottom: -13, height: 11, zIndex: 3, boxSizing: 'border-box', border: '1.5px solid ' + rw.ink, borderRadius: 3, background: done ? rw.gold : rw.card, overflow: 'hidden',
      ...body(7.5, 700, { lineHeight: '8px' }), color: rw.ink, textAlign: 'center', whiteSpace: 'nowrap' }}>
      {!done ? <span data-rw="meterFill" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.min(100, (now / x) * 100)}%`, background: 'rgba(244,205,75,.55)', transformOrigin: 'left center' }} /> : null}
      <span style={{ position: 'relative' }}>RAMPAGE {x} · {done ? '✓' : `${now}/${x}`}</span>
    </span>
  )
}

// ── The full cover: read in full, reveals ──

/** A card read in full: header 46 (cost, pips 20, glyph + source word), the art (gives up height first), name 32, type,
 *  text 16, Mod boxes, the Transform line, VP. A back adds "↻ FLIPPED · FROM BRUCE WAYNE". `bands`: the First
 *  Appearance band, Hush's requirement or lock, under the text. */
export function RwCover({ card, width = 300, dc, style, bands, sfx, artMax = 300 }: { card: CardFaceData; width?: number | string; dc?: string; style?: React.CSSProperties; bands?: React.ReactNode; sfx?: string; artMax?: number }) {
  const d = data(card)
  const pr = d.price
  // a small cover (the card call's, the flip screen's front): a lower header, no source word
  const small = typeof width === 'number' && width < 200
  const hh = small ? 34 : 46
  return (
    <Frame card={card} dc={dc} pad={4} border={3} radius={8} shadow="6px 6px 0 #000" style={{ width, maxWidth: '100%', maxHeight: '100%', display: 'flex', flexDirection: 'column', ...style }}>
      <div style={{ display: 'flex', alignItems: 'stretch', height: hh, flex: 'none', borderBottom: '2px solid ' + rw.ink }}>
        <div style={{ flex: 'none', width: hh, position: 'relative', background: d.back ? rw.chrome : pr && pr.now < pr.printed ? rw.gold : rw.white, color: rw.ink, borderRight: '2px solid ' + rw.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          {pr && pr.now < pr.printed ? <s data-rw="struck" style={{ ...num(small ? 14 : 18, { fontWeight: 800 }), color: rw.stamp, textDecorationThickness: 2.5, textDecorationColor: rw.stamp, lineHeight: 0.9 }}>{pr.printed}</s> : null}
          <span style={num(small ? 24 : 31)}>{d.backstory && !card.cost ? '–' : pr ? pr.now : card.cost}</span>
        </div>
        {d.pips?.n ? <span style={{ display: 'flex', alignItems: 'center', padding: small ? '0 4px' : '0 6px', gap: 3 }}><Pips pips={d.pips} size={small ? 14 : 20} lit={d.lit} /></span> : null}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 5, padding: small ? '0 5px' : '0 8px', ...body(small ? 10.5 : 12.5, 700, { lineHeight: 1 }), minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}>
          <SubMark sub={d.sub} size={small ? 12 : 16} />{small ? null : <span>{SUB[d.sub].n}</span>}<span>·</span>
          {d.src.map(s => <Glyph key={s} s={s} size={small ? 12 : 16} />)}{small ? null : <span>{srcName(d.src)}</span>}
        </div>
      </div>
      {d.back ? (
        <div style={{ margin: '6px 10px 0', display: 'flex', alignItems: 'center', gap: 6, ...body(11, 700, { lineHeight: 1 }), letterSpacing: '.08em', color: rw.chrome }}>
          <Mark k="transform" size={13} col={rw.chrome} sw={2.6} />FLIPPED · FROM {d.back.toUpperCase()}
        </div>
      ) : null}
      <div style={{ position: 'relative', alignSelf: 'stretch', width: '100%', flex: '1 1 auto', minHeight: 60, maxHeight: artMax, aspectRatio: '1 / 1', borderBottom: '2px solid ' + rw.ink, overflow: 'hidden', ...(d.back ? { marginTop: 6, borderTop: '2px solid ' + rw.ink } : {}) }}>
        <Art card={card} sil={64} big style={{ position: 'absolute', inset: 0 }} />
        {sfx ? <span style={{ position: 'absolute', left: 10, top: 10, zIndex: 2, fontFamily: "'Bangers', system-ui", fontSize: 30, color: rw.gold, WebkitTextStroke: '1.5px ' + rw.ink, textShadow: '3px 3px 0 ' + rw.ink, transform: 'rotate(-8deg)', paintOrder: 'stroke fill' }}>{sfx}</span> : null}
      </div>
      <div style={{ flex: 'none', ...disp(small ? 22 : 32, { lineHeight: 0.95 }), padding: small ? '6px 8px 2px' : '8px 10px 2px' }}>{card.name}</div>
      <div style={{ flex: 'none', padding: small ? '2px 8px 6px' : '4px 10px 10px' }}><Rules text={card.text} style={{ fontSize: small ? 12.5 : 16, lineHeight: 1.25 }} /></div>
      {bands}
      {(d.mods ?? []).map(m => (
        <div key={m.name} style={{ margin: '0 10px 6px', display: 'flex', alignItems: 'center', gap: 6, background: SRC.science.c, border: '1.5px solid ' + rw.ink, borderRadius: 4, padding: '4px 7px', ...body(12, 700, { lineHeight: 1.2 }), color: rw.ink, flex: 'none' }}>
          <Mark k="mod" size={14} /><span><b>MOD · {m.name.toUpperCase()}</b> {m.text}</span>
        </div>
      ))}
      {d.tf ? (
        <div style={{ margin: '0 10px 8px', display: 'flex', alignItems: 'center', gap: 6, border: '1.5px solid ' + rw.ink, borderRadius: 4, padding: '5px 7px', ...body(12.5, 700, { lineHeight: 1.2 }), background: rw.white, color: rw.ink, flex: 'none' }}>
          <Mark k="transform" size={16} /><span>TRANSFORM {d.tf.cost} · flips to <b>{d.tf.to}</b> for good</span>
        </div>
      ) : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '0 10px 8px', ...num(16), flex: 'none' }}>
        <VpMark size={16} />{card.vp} VP
        {d.counters ? (
          <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, ...body(12, 700, { lineHeight: 1 }) }}>
            <TrainBadge n={d.counters} style={{ position: 'static' }} /> Training counters · kept all game
          </span>
        ) : null}
      </div>
    </Frame>
  )
}

// ── Chips: in front of you ──

/** A chip, 44 high: art disc 32, name, the kind with its mark. Location (green tint), Deployed (cyan tint, pin), Ritual
 *  (dashed, magenta tint, hourglass). */
export function RwChip({ card, kind, sub, onClick, dc, tail, style }: { card: CardFaceData; kind: 'loc' | 'dep' | 'rit'; sub?: string; onClick?: () => void; dc?: string; tail?: React.ReactNode; style?: React.CSSProperties }) {
  const line = sub ?? { loc: 'Location · stays', dep: 'Deployed · upkeep 1', rit: 'Ritual · next turn' }[kind]
  return (
    <div data-dc={dc} onClick={onClick} role={onClick ? 'button' : undefined} aria-label={card.name + ', ' + line}
      style={{ flex: 'none', height: 44, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px 0 4px', border: '2px ' + (kind === 'rit' ? 'dashed' : 'solid') + ' ' + rw.ink, borderRadius: 22,
        background: chipTint[kind], boxShadow: '2px 2px 0 ' + rw.ink, minWidth: 0, maxWidth: 190, color: rw.ink, cursor: onClick ? 'pointer' : undefined, ...style }}>
      <div style={{ flex: 'none', width: 32, height: 32, borderRadius: '50%', border: '2px solid ' + rw.ink, overflow: 'hidden', position: 'relative', boxSizing: 'border-box' }}>
        <Art card={card} sil={14} style={{ position: 'absolute', inset: 0 }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <b style={{ ...disp(14), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</b>
        <small style={{ display: 'flex', alignItems: 'center', gap: 3, ...body(10.5, 600, { lineHeight: 1 }), color: rw.muted, whiteSpace: 'nowrap' }}>
          {kind === 'loc' ? <SubMark sub="location" size={12} /> : <span data-rw={kind === 'rit' ? 'hourglass' : undefined} style={{ display: 'inline-flex' }}><Mark k={kind === 'dep' ? 'deploy' : 'ritual'} size={12} /></span>}{line}
        </small>
      </div>
      {tail}
    </div>
  )
}

// ── The draft card ──

/** A Backstory in the draft: upright; an ink head (BACKSTORY + glyph), square art, the name (wraps 2), type, text,
 *  "↻ flips to …", READ. Chosen: a gold ring and a tick. */
export function RwDraftCard({ card, on, onClick, onRead, nameSize = 17, rulesSize = 12.5, dc, style }: { card: CardFaceData; on?: boolean; onClick?: () => void; onRead?: () => void; nameSize?: number; rulesSize?: number; dc?: string; style?: React.CSSProperties }) {
  const d = data(card)
  return (
    <Frame card={card} dc={dc} onClick={onClick} label={card.name + (on ? ', kept' : '')}
      shadow={on ? `0 0 0 3px ${rw.gold}, 0 0 0 5px ${rw.ink}, 2px 2px 0 5px ${rw.ink}` : undefined} style={{ maxHeight: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', ...style }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, height: 24, padding: '0 6px', borderBottom: '2px solid ' + rw.ink, flex: 'none', background: rw.ink, color: rw.card, ...body(10, 700, { lineHeight: 1 }), letterSpacing: '.1em' }}>
        BACKSTORY<span style={{ marginLeft: 'auto', display: 'flex' }}>{d.src.map(s => <Glyph key={s} s={s} size={13} />)}</span>
      </div>
      <Art card={card} sil={30} style={{ flex: '0 1 auto', aspectRatio: '1 / 1', minHeight: 36, borderBottom: '2px solid ' + rw.ink }} />
      <div style={{ padding: '6px 6px 2px', ...disp(nameSize, { lineHeight: 0.95 }), textWrap: 'balance' } as React.CSSProperties}>{card.name}</div>
      <TypeLine card={card} z={11} vp={false} style={{ padding: '0 6px 4px' }} />
      <div style={{ padding: '0 6px 7px' }}>
        <Rules text={card.text.replace(/\nTransform \d\.?$/, '\nTransform ' + (d.tf?.cost ?? '') + '.')} style={{ fontSize: rulesSize }} />
        {d.tf ? <div style={{ marginTop: 4, display: 'flex', gap: 3, alignItems: 'center', ...body(11, 700, { lineHeight: 1.15 }), color: rw.muted }}><Mark k="transform" size={12} /><span>flips to {d.tf.to}</span></div> : null}
      </div>
      {on ? <span style={{ position: 'absolute', top: -10, right: -10, zIndex: 3 }}><Tick /></span> : null}
      {onRead ? (
        <button onClick={e => { e.stopPropagation(); onRead() }} aria-label={'Read ' + card.name}
          style={{ position: 'absolute', top: 22, right: -2, zIndex: 3, minWidth: 44, minHeight: 44, padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end', cursor: 'pointer' }}>
          <span style={{ ...disp(11), background: rw.card, color: rw.ink, border: '1.5px solid ' + rw.ink, borderRadius: 3, padding: '3px 4px 2px', marginTop: 4, marginRight: 4 }}>READ</span>
        </button>
      ) : null}
    </Frame>
  )
}

/** The chosen tick: a white disc with an ink border; on ink, gold. */
export function Tick({ on = true, size = 26 }: { on?: boolean; size?: number }) {
  return (
    <span style={{ width: size, height: size, boxSizing: 'border-box', borderRadius: '50%', border: '2.5px solid ' + rw.ink, background: on ? rw.ink : rw.white, color: rw.gold, flex: 'none',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', ...num(16) }}>{on ? '✓' : ''}</span>
  )
}

// ── The stacks row: Kick and the Super-Villain ──

const stackShadow = `2px 2px 0 ${rw.card}, 4px 4px 0 ${rw.ink}`

/** The Kick stack: cost 3, "+2 Power · N left", BUY. */
export function KickTile({ count, act, onClick, dc = 'kick' }: { count: number; act: PackAct; onClick?: () => void; dc?: string }) {
  return (
    <div data-dc={dc} onClick={onClick} role={onClick ? 'button' : undefined} aria-label={`Kick, ${count} left`} style={{ border: '2px solid ' + rw.ink, borderRadius: 6, boxShadow: stackShadow, display: 'flex', overflow: 'hidden',
      background: rw.card, color: rw.ink, position: 'relative', minWidth: 0, cursor: onClick ? 'pointer' : undefined, opacity: count ? 1 : 0.6 }}>
      <div style={{ flex: 'none', width: 30, background: rw.white, borderRight: '2px solid ' + rw.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', ...num(22) }}>3</div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 6px', gap: 3 }}>
        <b style={disp(17)}>Kick</b>
        <span style={{ ...body(11, 600, { lineHeight: 1.15 }), color: rw.muted }}>{count ? `+2 Power · ${count} left` : 'None left'}</span>
      </div>
      {count ? <BuyTab act={act} /> : null}
    </div>
  )
}

/** The Super-Villain stack on ink: cost, art, name, "Super-Villain · ★VP · N left", and DEFEAT / +N / Hush's lock. */
export function SvTile({ card, count, act, locked, onClick, stamp, dc = 'superVillain' }: { card: CardFaceData; count: number; act: PackAct; locked?: boolean; onClick?: () => void; stamp?: React.ReactNode; dc?: string }) {
  return (
    <div data-dc={dc} onClick={onClick} role={onClick ? 'button' : undefined} aria-label={`${card.name}, Super-Villain, ${count} left${locked ? ', locked' : ''}`}
      style={{ border: '2px solid ' + rw.ink, borderRadius: 6, boxShadow: stackShadow, display: 'flex', overflow: 'hidden', background: rw.ink, color: rw.card, position: 'relative', minWidth: 0, cursor: onClick ? 'pointer' : undefined }}>
      <div style={{ flex: 'none', width: 30, background: rw.white, color: rw.ink, borderRight: '2px solid ' + rw.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', ...num(22) }}>{card.cost}</div>
      <Art card={card} sil={18} style={{ width: 44, flex: 'none', borderRight: '2px solid ' + rw.ink }} />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 6px', gap: 3 }}>
        <b style={{ ...disp(16), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</b>
        <span style={{ ...body(11, 600, { lineHeight: 1.15 }), color: rw.mutedOnInk, display: 'flex', alignItems: 'center', gap: 3, whiteSpace: 'nowrap', overflow: 'hidden' }}>Super-Villain · <VpMark size={10} />{card.vp} · {count} left</span>
      </div>
      {locked ? (
        <div data-rw="lock" style={{ flex: 'none', width: 62, borderLeft: '2px dashed ' + rw.mutedOnInk, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, padding: '0 3px', textAlign: 'center',
          ...body(9.5, 700, { lineHeight: 1.05 }), color: rw.card }}>
          <Mark k="lock" size={18} col={rw.card} />NEEDS A FLIPPED CARD IN PLAY
        </div>
      ) : act.watch ? null : act.can ? (
        <button onClick={e => { e.stopPropagation(); act.onBuy?.() }} style={{ flex: 'none', width: 30, border: 0, borderLeft: '2px solid ' + rw.ink, background: rw.gold, color: rw.ink, ...disp(12, { letterSpacing: '.06em' }),
          writingMode: 'vertical-rl', transform: 'rotate(180deg)', padding: 0, cursor: 'pointer' }}>DEFEAT</button>
      ) : (
        <div style={{ flex: 'none', width: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', ...num(15), color: rw.card, borderLeft: '2px dashed ' + rw.mutedOnInk }}>+{act.need}</div>
      )}
      {stamp}
    </div>
  )
}

/** A face for any CardFace variant (the DC pieces the Rework shares draw its cards through this). */
export function RwFace({ card, variant, style }: { card: CardFaceData; variant: 'tile' | 'row' | 'mini' | 'full'; style?: React.CSSProperties }) {
  if (variant === 'full') return <RwCover card={card} style={style} />
  if (variant === 'mini') return <RwMini card={card} w={'100%' as unknown as number} h={'100%' as unknown as number} style={style} power={card.power} />
  if (variant === 'row') return <RwRow card={card} act={{ can: true, need: 0, watch: true }} style={style} />
  return <RwTile card={card} style={style} />
}

export { Coin }
