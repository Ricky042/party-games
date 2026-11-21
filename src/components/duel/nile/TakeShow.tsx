// The show for a card taken from the lineup (the mockup's `takeDemo`, from arts5.js): the card rises big over a scrim, a
// pill says who played it and what kind it was, a line says what it does, then the card flies to what it changed by its
// colour (War tab, Science, a resource, the coin chip, the points chip, the city), the discard pile, or under a Wonder.
// It starts from where the card was: the lifted card's box for your own move (`from`), the front-row slot for theirs.
// Drawn in NileTable's `full` layer, so it shares the table's geometry; targets are measured from the plates and the
// tab buttons on the page. All CSS animations (so a tap's .pg-7w-skip finishes them); timings come from `timingOf`.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { roadAt } from './WarTab'
import type { CSSProperties, ReactNode } from 'react'
import type { Card, Science, Wonder } from '../../../types/duel'
import type { CostView } from '../view'
import { pillarAt } from './ScienceTab'
import { useTableGeo } from '../Play'
import { SCIENCE } from '../art'
import { CardFace, NILE_RATIO } from './CardFace'
import { isvg } from './gen/kit.js'
import { WonderCardN } from './Draft'
import { LAND_MS, beatOf, gainOf, rowRect } from '../../../screens/duelSequence'
import { cue as playCue } from '../../../audio/useSound'
import { showCues } from '../../../audio/derive/duelShow'
import type { Beat, Sequence, Timing } from '../../../screens/duelSequence'

/** A rect in the table's own px (the scene), or the page's (`from`, the lifted card's DOM box). */
export interface Box { x: number; y: number; w: number; h: number }
interface Pt { x: number; y: number; w: number; h: number }

const GOLD = 'radial-gradient(circle at 50% 45%,#fff3c4,#f1c65a 60%,#c98a1c)'
const INK = '#f3f4f7'

const LABEL: Record<Beat, string> = { war: 'Military card', sci: 'Science card', brown: 'Raw material', grey: 'Manufactured good', coin: 'Commerce card', vp: 'Civic card', any: 'Other card', discard: 'Discard pile', wonder: 'Wonder' }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** What the pill and the line say; pure, so it is tested. */
export function showWords(beat: Beat, card: Card, who: string, wonder?: Wonder, mine?: boolean): { pill: string; kind: string; sub: string } {
  const g = gainOf(card)
  const n = (k: number, one: string, many = one + 's') => `${k} ${k === 1 ? one : many}`
  const sci = card.effects.find(e => e.kind === 'science')
  switch (beat) {
    case 'war': return { pill: `${who} played`, kind: LABEL.war, sub: g.shields ? `${n(g.shields, 'shield')} · pushes the front` : 'pushes the front' }
    case 'sci': return { pill: `${who} played`, kind: LABEL.sci, sub: sci && sci.kind === 'science' ? `${cap(SCIENCE[sci.symbol].name)} · a science symbol` : 'a science symbol' }
    case 'brown': case 'grey': return { pill: `${who} played`, kind: LABEL[beat], sub: g.resources.length ? [...new Set(g.resources)].map(r => `${cap(r)} × ${g.resources.filter(x => x === r).length}`).join(' · ') : card.name }
    case 'coin': return { pill: `${who} played`, kind: LABEL.coin, sub: g.coins ? `+${n(g.coins, 'coin')}` : card.name }
    case 'vp': return { pill: `${who} played`, kind: LABEL.vp, sub: g.points ? `+${n(g.points, 'point')}` : card.name }
    case 'discard': return { pill: `${who} ${mine ? 'discard' : 'discards'}`, kind: card.name, sub: 'onto the discard pile' }
    case 'wonder': return { pill: `${who} ${mine ? 'build' : 'builds'} a Wonder`, kind: wonder ? wonder.name.replace(/^The /, '') : 'a Wonder', sub: `with ${card.name}` }
    default: return { pill: `${who} played`, kind: card.name, sub: mine ? 'joins your city' : 'joins their city' }
  }
}

const A = (name: string, delay: number, dur: number, ease = 'cubic-bezier(.3,.7,.2,1)'): CSSProperties => ({ animation: `${name} ${dur}ms ${ease} ${delay}ms both` })
/** fades in, holds, fades out over `dur` (it starts at `delay`) */
const win = (delay: number, dur: number, wy = 10): CSSProperties => ({ ...A('pg-7w-tk-window', delay, dur, 'ease-out'), ['--wy' as string]: `${wy}px` } as CSSProperties)

/** How long the risen card is held before it flies (ms): short, so a take reads as one motion. */
export const HOLD_MINE = 250, HOLD_THEIRS = 400
/** The rise of their card from the front row. */
export const RISE_THEIRS = 480
/** The Science page fades in over this long, and the card's flight (and its landing, at the keyframe the flyx/flyy animations reach the target) */
export const SCI_IN_MS = 200, FLY_MS = 600, FLY_LAND = 0.8
/** A science take asks the table (NileTable provides this) to show the Science page: the page fades in at `at`, goes away at `at + ms`,
 *  and the pillar lights at `land` (all ms after the show starts). Null when the show ends. */
export interface SciShow { symbol: Science; mine: boolean; at: number; ms: number; land: number }
export const SciShowCtx = createContext<((s: SciShow | null) => void) | null>(null)

export function TakeShow({ seq, mine, t, who, from, card, wonder, theirName, cost }: {
  seq: Sequence; mine: boolean; t: Timing; who: string; from: Box | null; card: Card; wonder?: Wonder; theirName: string; cost?: CostView
}) {
  const setSci = useContext(SciShowCtx)
  const P = useTableGeo()
  const root = useRef<HTMLDivElement>(null)
  // the hold before the flight is short; war and Wonder keep the sequence's own times (the war tab and the tile are timed from them)
  const beat0 = beatOf(card, seq.what)
  const sciEff = beat0 === 'sci' ? card.effects.find(e => e.kind === 'science') : undefined
  const sciSym = sciEff && sciEff.kind === 'science' ? sciEff.symbol : undefined
  const sciAt = (mine ? 0 : RISE_THEIRS) + (mine ? HOLD_MINE : HOLD_THEIRS)
  const flyAt = sciSym ? sciAt + SCI_IN_MS + 60 : beat0 === 'war' || beat0 === 'wonder' ? t.flyAt : Math.min(t.flyAt, sciAt)
  // when the card reaches its target: the keyframe time of the flight (the ring and the plate's pulse start here, with no delay)
  const landAt = flyAt + (beat0 === 'wonder' ? 370 : beat0 === 'war' && t.peek ? Math.round((LAND_MS + 150) * 0.66) : Math.round(FLY_MS * FLY_LAND))
  const [geo, setGeo] = useState<{ chips: Pt[]; res: Pt[]; plate: Pt; war: Pt | null; sci: Pt | null; origin: { x: number; y: number }; loser: Pt | null } | null>(null)
  const beat = beat0

  // the targets, measured on the page once this is drawn
  useLayoutEffect(() => {
    const r = root.current
    const scene = r?.parentElement
    if (!r || !scene) return
    const o = r.getBoundingClientRect()
    const rel = (el: Element | null | undefined): Pt | null => {
      if (!el) return null
      const b = el.getBoundingClientRect()
      return { x: b.left - o.left + b.width / 2, y: b.top - o.top + b.height / 2, w: b.width, h: b.height }
    }
    const bar = scene.querySelector(mine ? '.pbar.me' : '.pbar.opp')
    const loserBar = seq.tokenLoss ? scene.querySelector(seq.tokenLoss.who === 'you' ? '.pbar.me' : '.pbar.opp') : null
    const fallback = { x: P.W / 2, y: mine ? P.yourStatus.y + P.yourStatus.h / 2 : P.theirStatus.y + P.theirStatus.h / 2, w: 60, h: 28 }
    setGeo({
      chips: [...(bar?.querySelectorAll('.chip') ?? [])].map(e => rel(e)!),
      res: [...(bar?.querySelectorAll('.res > span') ?? [])].map(e => rel(e)!),
      plate: rel(bar) ?? { ...fallback, w: P.W - 16, h: 54 },
      war: rel(scene.querySelector('[data-tab="war"]')), sci: rel(scene.querySelector('[data-tab="science"]')),
      origin: { x: o.left, y: o.top },
      loser: rel(loserBar?.querySelector('.chip')),
    })
  }, [seq, mine, P])

  // the plate's pulse is timed from the landing: the scene carries the time for the CSS
  useLayoutEffect(() => {
    const scene = root.current?.parentElement
    if (!scene) return
    scene.style.setProperty('--7w-land', landAt + 'ms')
    return () => { scene.style.removeProperty('--7w-land') }
  }, [landAt])
  // a science take: ask the table to show the Science page (a layer over the table, like the War tab's peek)
  useEffect(() => {
    if (!sciSym || !setSci) return
    setSci({ symbol: sciSym, mine, at: sciAt, ms: landAt + 1150 - sciAt, land: landAt - sciAt })
    return () => setSci(null)
  }, [sciSym, mine, sciAt, landAt, setSci])

  // the show's sounds, at the same times as what is seen (a tap that skips the show unmounts this, which stops the rest)
  useEffect(() => {
    const cues = showCues({
      beat: beat0, mine, flyAt, landAt, sciAt, showMs: t.showMs, peek: t.peek, pawnAt: t.pawnAt, tokenAt: t.tokenAt,
      steps: Math.abs(seq.pawnTo - seq.pawnFrom), tokenLost: !!seq.tokenLoss, resource: gainOf(card).resources[0],
    })
    const ids = cues.map(c => window.setTimeout(() => playCue('duel', c.cue), c.at))
    return () => ids.forEach(id => window.clearTimeout(id))
  }, [seq]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!geo) return <div ref={root} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />

  const W = P.W, H = P.H
  // where the card starts (its own box) and its big place
  const slotBox = rowRect(P, seq.openBefore, seq.slot)
  const start: Box | null = mine && from ? { x: from.x - geo.origin.x, y: from.y - geo.origin.y, w: from.w, h: from.h } : slotBox
  const pillTop = P.theirStatus.y + P.theirStatus.h + 8
  const room = P.yourStatus.y - 78 - (pillTop + 44)
  let cw: number, cx: number, cy: number
  if (mine && start) { cw = start.w; cx = start.x + start.w / 2; cy = start.y + start.h / 2 }
  else {
    cw = Math.max(70, Math.min(W * 0.44, 170, room / NILE_RATIO))
    cx = W / 2
    cy = Math.max(pillTop + 44 + (cw * NILE_RATIO) / 2, Math.min(H * 0.4, P.yourStatus.y - 78 - (cw * NILE_RATIO) / 2))
  }
  const ch = Math.round(cw * NILE_RATIO)
  const sx = start ? start.x + start.w / 2 - cx : 0, sy = start ? start.y + start.h / 2 - cy : 0, ss = start ? start.w / cw : 0.4
  const riseMs = mine ? 0 : 480

  const pillar = sciSym ? pillarAt(W, P.content!.h, sciSym) : null
  // the target of the flight
  const chip = (i: number) => geo.chips[i] ?? geo.plate
  const g = gainOf(card)
  const resIdx = ['wood', 'clay', 'stone', 'glass', 'papyrus'].indexOf(g.resources[0] ?? '')
  // a military card that moves the pawn lands on the road, where the pawn stands (the War tab is drawn under it, at the content place)
  const onRoad = beat === 'war' && !!t.peek
  const road = onRoad ? roadAt(W, P.content!.h, seq.pawnFrom) : null
  const target: Pt = beat === 'war' ? (road ? { x: road.x, y: P.content!.y + road.y - 16, w: 30, h: 30 } : geo.war ?? geo.plate)
    : beat === 'sci' ? (pillar ? { ...pillar, y: P.content!.y + pillar.y } : geo.sci ?? chip(2))
    : beat === 'brown' || beat === 'grey' ? geo.res[resIdx] ?? geo.plate
    : beat === 'coin' || beat === 'discard' ? (beat === 'discard' ? { x: W - 46, y: P.inset.top + 28, w: 40, h: 40 } : chip(0))
    : beat === 'vp' ? chip(1)
    : geo.plate
  const tx = target.x - cx, ty = target.y - cy
  const words = showWords(beat, card, who, wonder, mine)
  const edge = mine ? '#ffbe5c' : '#8fc4ff'
  const lit = (extra: CSSProperties = {}): CSSProperties => ({ position: 'absolute', pointerEvents: 'none', ...extra })

  const ring = (p: Pt, at: number, dur = 1100, key?: string): ReactNode => (
    <span key={key} aria-hidden className="pg-7w-tkm" style={lit({ left: p.x - p.w / 2 - 4, top: p.y - p.h / 2 - 3, width: p.w + 8, height: p.h + 6, borderRadius: 99, border: '2px solid #ffe3a0', boxShadow: '0 0 16px #ffd58a', ...A('pg-7w-tk-ring', at, dur, 'ease-out') })} />
  )
  const pop = (p: Pt, text: string, at: number, col = '#ffe3a0', key?: string): ReactNode => (
    <span key={key} aria-hidden className="pg-7w-tkm" style={lit({ left: p.x - 40, top: p.y + p.h / 2 + 2, width: 80, textAlign: 'center', font: '800 19px system-ui', color: col, textShadow: '0 2px 6px #000', ...A('pg-7w-tk-pop', at, 1100, 'ease-out') })}>{text}</span>
  )

  // a Wonder: the tile appears below the card, the card tucks under it, it lights gold, then the gold fills the screen for the cinematic
  const tileW = Math.min(176, W * 0.46), tileH = Math.round(tileW * 1.1)
  const tileCy = Math.min(P.yourStatus.y - 70 - tileH / 2, cy + ch / 2 + tileH / 2 + 12)
  const wonderEls = beat === 'wonder' && (
    <>
      <div className="w7n" style={{ ...lit({ inset: 'auto', left: cx - tileW / 2, top: tileCy - tileH / 2, width: tileW, height: tileH, overflow: 'visible', zIndex: 3, borderRadius: 14 }), ...A('pg-7w-tk-tile', mine ? 350 : 800, 420, 'cubic-bezier(.2,.8,.2,1)') }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: 14, ...A('pg-7w-tk-lit', t.showMs - 1300, 500, 'ease-out') }}>
          {wonder ? <WonderCardN wonder={wonder} own={mine ? 'me' : 'opp'} /> : null}
        </div>
      </div>
      <div aria-hidden style={lit({ inset: 0, background: GOLD, zIndex: 9, ...A('pg-7w-tk-flash', t.showMs - 520, 520, 'ease-in') })} />
    </>
  )

  const subTop = mine ? cy + ch / 2 + 56 : cy + ch / 2 + 12
  const pillStyle: CSSProperties = mine ? { left: 0, right: 0, top: cy + ch / 2 + 12 } : { left: 0, right: 0, top: pillTop }
  const dur = beat === 'wonder' ? flyAt + 300 : onRoad ? flyAt + 150 : sciSym ? sciAt + 120 : flyAt + 550

  return (
    <div ref={root} aria-hidden className="pg-7w-tk" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 22, overflow: 'hidden' }}>
      {/* one scrim from start to end. Yours starts at full strength and blurred, as the lifted card's dim was (that unmounts as this mounts), so the dim never drops and comes back; theirs fades in */}
      <div className="pg-7w-tkscrim" style={lit({ inset: 0, background: 'radial-gradient(circle at 50% 40%,rgba(20,8,34,.55),rgba(10,4,20,.84))', ...(mine && from ? { backdropFilter: 'blur(14px) brightness(.8)', WebkitBackdropFilter: 'blur(14px) brightness(.8)', ...A('pg-7w-tk-scrim', 0, beat === 'war' && onRoad ? flyAt + 200 : dur + 300, 'linear') } : win(0, beat === 'war' && onRoad ? flyAt + 200 : dur + 300, 0)) })} />
      <div style={lit({ ...pillStyle, display: 'flex', justifyContent: 'center', zIndex: 4 })}>
        <div className="pg-7w-tkm" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 14px 5px 6px', borderRadius: 99, background: '#12141c', border: `1px solid ${edge}88`, color: INK, font: '13px system-ui', maxWidth: W - 24, ...win(mine ? 80 : 120, dur + 100) }}>
          <span style={{ width: 24, height: 24, flex: 'none', borderRadius: '50%', background: edge, color: '#0d1420', fontWeight: 800, display: 'grid', placeItems: 'center' }}>{(who[0] ?? '?').toUpperCase()}</span>
          <b style={{ whiteSpace: 'nowrap' }}>{words.pill}</b><span style={{ color: '#a4abbb', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>· {words.kind}</span>
        </div>
      </div>
      {/* the card: rises from its place (outer), then flies to its target (inner) */}
      <div style={lit({ left: cx - cw / 2, top: cy - ch / 2, width: cw, height: ch, zIndex: beat === 'wonder' ? 2 : 3 })}>
        <div className="pg-7w-tkmr" style={{ position: 'absolute', inset: 0, ['--sx' as string]: `${sx}px`, ['--sy' as string]: `${sy}px`, ['--ss' as string]: ss.toFixed(3), ['--sr' as string]: mine ? '0deg' : '-4deg',
          ...(riseMs ? A('pg-7w-tk-rise', 0, riseMs, 'cubic-bezier(.2,.8,.2,1)') : {}) } as CSSProperties}>
          {beat === 'wonder' ? (
            <div className="pg-7w-tkmf" style={{ position: 'absolute', inset: 0, filter: 'drop-shadow(0 14px 20px rgba(0,0,0,.55))', ['--tx' as string]: '0px', ['--ty' as string]: `${tileCy - cy}px`,
              ['--ts' as string]: '.45', ...A('pg-7w-tk-tuck', flyAt, 460, 'cubic-bezier(.55,0,.75,.4)') } as CSSProperties}>
              <CardFace card={card} cost={cost} width={cw} />
            </div>
          ) : (
            // across (outer), then up or down (inner), each with its own easing: the card travels a curve and settles on its target
            <div className="pg-7w-tkmf" style={{ position: 'absolute', inset: 0, filter: 'drop-shadow(0 14px 20px rgba(0,0,0,.55))', ['--tx' as string]: `${tx}px`,
              ...A(onRoad ? 'pg-7w-tk-landx' : 'pg-7w-tk-flyx', flyAt, onRoad ? LAND_MS + 150 : 600, 'linear') } as CSSProperties}>
              <div className="pg-7w-tkmf" style={{ position: 'absolute', inset: 0, ['--ty' as string]: `${ty}px`, ['--ts' as string]: onRoad ? '.2' : '.16',
                ...A(onRoad ? 'pg-7w-tk-landy' : 'pg-7w-tk-flyy', flyAt, onRoad ? LAND_MS + 150 : 600, 'linear') } as CSSProperties}>
                <CardFace card={card} cost={cost} width={cw} />
              </div>
            </div>
          )}
        </div>
      </div>
      {beat !== 'wonder' && (
        <div className="pg-7w-tkm" style={lit({ left: 12, right: 12, top: subTop, textAlign: 'center', color: INK, font: '800 16px system-ui', textShadow: '0 2px 8px #000', zIndex: 4, ...win(mine ? 60 : 380, Math.max(360, flyAt + 150 - (mine ? 60 : 380))) })}>{words.sub}</div>
      )}
      {beat === 'wonder' && (
        <div className="pg-7w-tkm" style={lit({ left: 12, right: 12, top: tileCy + tileH / 2 + 10, textAlign: 'center', color: INK, font: '800 15px system-ui', textShadow: '0 2px 8px #000', zIndex: 4, ...win(mine ? 400 : 850, t.showMs - 1100) })}>{words.kind} · {words.sub}</div>
      )}
      {wonderEls}
      {/* at the target */}
      {beat === 'war' && !onRoad && geo.war && ring(geo.war, flyAt + 400, 1100)}
      {onRoad && t.peek && geo.war && ring(geo.war, t.peek[0], 900, 'wt')}
      {onRoad && road && ring({ x: target.x, y: target.y, w: 44, h: 44 }, flyAt + Math.round(LAND_MS * 0.66), 700, 'wl')}
      {/* a science take: the Science tab lights as its page comes up, and the pillar says what it gained as the card lands (the pillar's own fill is NileTable's layer) */}
      {beat === 'sci' && geo.sci && <span aria-hidden className="pg-7w-tkm" style={lit({ left: geo.sci.x - geo.sci.w / 2, top: geo.sci.y - geo.sci.h / 2, width: geo.sci.w, height: geo.sci.h, borderRadius: 14, background: 'rgba(255,190,92,.2)', ...A('pg-7w-tab-lit', sciAt, landAt + 1150 - sciAt, 'linear') })} />}
      {beat === 'sci' && geo.sci && ring(geo.sci, sciAt, 900, 'st')}
      {beat === 'sci' && pillar && pop({ x: target.x, y: target.y + 10, w: pillar.w, h: pillar.h }, '+1', landAt, mine ? '#ffd58a' : '#9fe0ff')}
      {beat === 'sci' && !pillar && ring(geo.sci ?? chip(2), landAt)}
      {(beat === 'brown' || beat === 'grey') && ring(target, landAt)}
      {(beat === 'brown' || beat === 'grey') && pop(target, `+${g.resources.filter(r => r === g.resources[0]).length || 1}`, landAt)}
      {beat === 'coin' && ring(chip(0), landAt)}
      {beat === 'coin' && g.coins > 0 && pop(chip(0), `+${g.coins}`, landAt, '#ffd58a')}
      {beat === 'vp' && ring(chip(1), landAt)}
      {beat === 'vp' && g.points > 0 && pop(chip(1), `+${g.points}`, landAt, '#f0e2a0')}
      {beat === 'any' && ring({ ...geo.plate, w: Math.min(geo.plate.w, 200), h: 30 }, landAt)}
      {beat === 'discard' && pop(target, 'Discard pile', landAt, '#ffe3a0')}
      {/* the war: the token on the road lifts off and its coins go off the loser's chip */}
      {beat === 'war' && t.peek && seq.tokenLoss && geo.loser && (<>
        {ring(geo.loser, t.peek[0] + t.tokenAt + 350, 900, 'lr')}
        {pop(geo.loser, `−${seq.tokenLoss.coins}`, t.peek[0] + t.tokenAt + 380, '#ff9a8a', 'lp')}
      </>)}
      {beat === 'war' && t.peek && (
        <div className="pg-7w-tkm" style={lit({ left: 0, right: 0, top: P.content!.y + 10, display: 'flex', justifyContent: 'center', zIndex: 4, ...win(t.peek[0] + t.pawnAt - 120, Math.min(1500, t.peek[1] - t.peek[0] - t.pawnAt + 80), -8) })}>
          <span style={{ padding: '4px 14px', borderRadius: 99, background: '#12141c', border: '1px solid #ffd58a88', font: '800 13px system-ui', color: '#ffe9c4' }}>
            {seq.pawnFrom === seq.pawnTo ? 'The front holds' : `The front moves ${Math.abs(seq.pawnTo - seq.pawnFrom)} toward ${seq.pawnTo > seq.pawnFrom ? theirName : 'you'}`}
          </span>
        </div>
      )}
    </div>
  )
}


/** The progress token an opponent took, flying from the panel to their plate (viewport px; fixed, so it is above the panel's own fade). */
export function TokenFly({ id, from, to }: { id: string; from: { x: number; y: number; w: number; h: number }; to: { x: number; y: number } }) {
  const cx = from.x + from.w / 2, cy = from.y + from.h / 2
  const size = Math.max(34, from.w)
  return (
    <div aria-hidden className="w7n" style={{ position: 'fixed', inset: 'auto', left: cx - size / 2, top: cy - size / 2, width: size, height: size, overflow: 'visible', zIndex: 70, pointerEvents: 'none' }}>
      <div className="pg-7w-tkmf" style={{ width: size, height: size, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'radial-gradient(circle at 40% 35%,#5b3a86,#2a1650)', boxShadow: '0 0 0 2px #ffe3ae, 0 0 22px #ffbe5c',
        ['--tx' as string]: `${to.x - cx}px`, ['--ty' as string]: `${to.y - cy}px`, ['--ts' as string]: '.35', ...A('pg-7w-tk-fly', 0, 600, 'cubic-bezier(.55,0,.75,.4)') } as CSSProperties}>
        <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: isvg(id, Math.round(size * 0.7), '#ffe3ae', '#1a1040') }} />
      </div>
    </div>
  )
}
