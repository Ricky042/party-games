// Duel for Middle-earth, round 2: the choices a move can call for (frames C1–C8, C2b; final_A/lotr/v2/frames-sheets.js),
// each a sheet over the dimmed table, answering the engine's waiting step (lotrLogic `waitingFor`) with a `Choice`.
import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Choice, LotrState, Maneuver, Race, Region, Step, TokenPower } from '../../types/lotr'
import { CARDS, RACES, REGIONS, REGION_NAMES, TOKENS, adjacent } from '../../data/lotrCards'
import { opponentOf, regionsHeld, stepRegions, unitsIn, unitsInReserve } from '../../utils/lotrLogic'
import { Coin, Mark, RACE_MARK, REGION_MARK, SKILL_MARK } from './Parts'
import { AMB, CardFace, INK, MUT, Seal } from './Card'
import { MapV2, boardOf } from './MapV2'
import type { Outcome } from './MapV2'
import { Foot, Head, Lead, Note, Panel } from './Sheet'
import { Icon } from './icons'
import { AllianceScene } from './art'
import { an, transient } from './motion'
import { TokenFormula } from './Reads'
import { RACE_NAME, cardEffect, cardTitle } from './view'
import type { Frame } from './frame'

export interface ChoiceV2Props {
  F: Frame
  st: LotrState
  me: string
  step: Step
  onChoose: (c: Choice) => void
  /** M26: the sheet lowers after its choice */
  closing?: boolean
  /** the sheet's "Look around": lowers it to see the rest of the game */
  onLook?: () => void
  /** C4 on the other player's phone: nothing to choose; `kept` once they've chosen, a tap moving on */
  watching?: { name: string; kept?: TokenPower; onContinue: () => void }
}

const LookContext = createContext<(() => void) | undefined>(undefined)

/**
 * A choice lowered so its player can look around (the user's call; not one of design's frames). It stays mounted, so
 * what's selected in it is still selected when it comes back. A rise and fall like the sheet's own (M25, M26).
 */
export function LookAway({ F, away, children }: { F: Frame; away: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const was = useRef(away)
  const held = useRef<(Animation | null)[]>([])
  useLayoutEffect(() => {
    const el = root.current
    if (!el || was.current === away) return
    was.current = away
    held.current.forEach(a => a?.cancel())
    held.current = []
    const lowers = [...el.querySelectorAll('[data-lowers]')], dims = [...el.querySelectorAll('[data-dim]')]
    const up = { transform: 'none' }, down = { transform: `translateY(${F.H}px)` }
    if (!away) {
      el.style.visibility = ''
      lowers.forEach(x => transient(an(x, [down, up], 320, 0, 'settle')))
      dims.forEach(x => transient(an(x, [{ opacity: 0 }, { opacity: 1 }], 200, 0, 'linear')))
      return
    }
    held.current = [...lowers.map(x => an(x, [up, down], 260, 0, 'slide')), ...dims.map(x => an(x, [{ opacity: 1 }, { opacity: 0 }], 200, 0, 'linear'))]
    let still = true
    Promise.all(held.current.map(a => a?.finished.catch(() => null))).then(() => { if (still) el.style.visibility = 'hidden' })
    return () => { still = false }
  }, [away]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={root} style={{ display: 'contents', pointerEvents: away ? 'none' : undefined }}>{children}</div>
}

/** The card a choice came from, small (U.capCard: 32 × 44, bare). */
export function Cap({ id }: { id: string }) {
  const c = CARDS[id]
  if (!c) return null
  return <span style={{ position: 'relative', width: 32, height: 44, flex: 'none', display: 'block' }}><CardFace c={c} x={0} y={0} w={32} h={44} wh={38} ph={12} bare /></span>
}

function source(st: LotrState): ReactNode {
  const id = st.last?.cardId
  if (st.last?.what === 'play' && id && CARDS[id]) return <Cap id={id} />
  if (st.last?.what === 'landmark') return <Lead><Icon name="lm" size={20} /></Lead>
  return null
}

export function ChoiceSheetV2(props: ChoiceV2Props) {
  return <LookContext.Provider value={props.onLook}><ChoiceBody {...props} /></LookContext.Provider>
}

function ChoiceBody(props: ChoiceV2Props) {
  switch (props.step.kind) {
    case 'units': return <UnitsChoice {...props} />
    case 'move': return <MoveChoice {...props} />
    case 'removeUnit': case 'removeFortress': return <RemoveChoice {...props} />
    case 'tokens': return <TokenChoice {...props} />
    case 'raceTokens': return <RaceChoice {...props} />
    case 'discardGrey': return <GreyChoice {...props} />
    case 'fromDiscard': return <DiscardChoice {...props} />
    case 'entsAction': return <EntsChoice {...props} />
    default: return null
  }
}

const P = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) =>
  <button className="bt p" onClick={onClick} disabled={disabled}>{children}</button>

/** A sheet with the map (C1–C3): head, the map filling to the note, the note, the buttons. */
function MapSheet({ F, st, me, lead, title, sub, map, icon, note, foot, closing }: {
  closing?: boolean; F: Frame; st: LotrState; me: string; lead: ReactNode; title: string; sub: string
  map: Omit<Parameters<typeof MapV2>[0], 'x' | 'y' | 'w' | 'h' | 'board' | 'mySide'>; icon: ReactNode; note: ReactNode; foot: ReactNode
}) {
  const top = F.st + (F.c ? 6 : 20)
  const ft = F.H - F.sb - 12 - 52
  const noteY = ft - (F.c ? 58 : 72)
  const mt = top + (F.c ? 78 : 92)
  const them = opponentOf(st, me)
  const onLook = useContext(LookContext)
  return (
    <>
      <Panel F={F} top={top} closing={closing} onLook={onLook}>
        <div style={{ position: 'absolute', left: 16, right: 16, top: 22 }}><Head F={F} lead={lead} title={title} sub={sub} /></div>
      </Panel>
      <div data-lowers className={closing ? 'abs' : 'abs sheet-in'} style={{ left: 0, top: 0, zIndex: 11, ...(closing ? { animation: 'lotr-fade-out 160ms linear 90ms forwards' } : {}) }}>
        <MapV2 x={16} y={mt} w={F.W - 32} h={noteY - mt - 10} board={boardOf(st, me, them)} mySide={st.players[me].side ?? 'fellowship'} {...map} />
        <div className="abs" style={{ left: 16, top: noteY, width: F.W - 32 }}><Note icon={icon}>{note}</Note></div>
      </div>
      <Foot F={F} closing={closing}>{foot}</Foot>
    </>
  )
}

/** A sheet from `top` with its head 24 below (C4–C8). */
function MidSheet({ F, top, lead, title, sub, children, foot, closing }: { closing?: boolean; F: Frame; top: number; lead: ReactNode; title: string; sub: string; children: ReactNode; foot: ReactNode }) {
  const onLook = useContext(LookContext)
  // data-choice: M13 lowers this very sheet once its token has lifted out of it
  return (
    <div data-choice className="abs" style={{ left: 0, top: 0, width: 0, height: 0 }}>
      <Panel F={F} top={top} closing={closing} onLook={onLook}>
        <div style={{ position: 'absolute', left: 16, right: 16, top: 24 }}><Head F={F} lead={lead} title={title} sub={sub} /></div>
      </Panel>
      <div data-lowers className={closing ? 'abs' : 'abs sheet-in'} style={{ left: 0, top: 0, width: F.W, zIndex: 11, ...(closing ? { animation: 'lotr-fade-out 160ms linear 90ms forwards' } : {}) }}>{children}</div>
      <Foot F={F} closing={closing}>{foot}</Foot>
    </div>
  )
}

const unitIcon = (st: LotrState, pid: string, s = 18) => <Mark name={st.players[pid]?.side === 'sauron' ? 'parts/unitSauron' : 'parts/unitFellowship'} size={s} />

// ── C1, a Region for units ───────────────────────────────────────────────────────────────────────────────────
function UnitsChoice({ F, st, me, step, onChoose, closing }: ChoiceV2Props) {
  const s = step as Extract<Step, { kind: 'units' }>
  const them = opponentOf(st, me)
  const regions = stepRegions(st, step)
  const n = Math.min(s.n, unitsInReserve(st, me))
  // C1b: nothing is chosen until the player taps a Region (one allowed Region is chosen for them)
  const [sel, setSel] = useState<Region | null>(() => (regions.length === 1 ? regions[0] : null))
  const any = regions.length === 7
  const what = `${n} unit${n === 1 ? '' : 's'}`
  const v = (one: string, many: string) => (n === 1 ? one : many)
  const name = st.players[them].name
  const noteFor = (r: Region) => {
    const theirs = unitsIn(st, r, them), mine = unitsIn(st, r, me), fort = st.fortresses[r].includes(me)
    return theirs
      ? `${what} ${v('fights', 'fight')} ${Math.min(n, theirs)} of ${name}'s ${theirs} in ${REGION_NAMES[r]}.${n > theirs ? ` ${n - theirs} ${n - theirs === 1 ? 'stays' : 'stay'} and ${n - theirs === 1 ? 'takes' : 'take'} it.` : ''}`
      : fort ? `${what} ${v('joins', 'join')} your fortress in ${REGION_NAMES[r]}.` : mine ? `${what} ${v('joins', 'join')} your ${mine} in ${REGION_NAMES[r]}.` : `${what} ${v('arrives', 'arrive')} in ${REGION_NAMES[r]} and ${v('holds', 'hold')} it.`
  }
  // item 8: what placing here would do, shown on the map under each allowed Region's flag
  const outcomeOf = (r: Region): Outcome => {
    const h = unitsIn(st, r, them), m = unitsIn(st, r, me)
    return h ? { t: 'fight', n, have: h } : m ? { t: 'join', n, have: m } : { t: 'arrive', n }
  }
  const other = sel && regions.find(r => r !== sel)
  const otherNote = !any && other && unitsIn(st, other, them) ? ` In ${REGION_NAMES[other]} they would fight ${Math.min(n, unitsIn(st, other, them))} of ${name}'s ${unitsIn(st, other, them)}.` : ''
  // before choosing, C1b's short form: "Lindon: 2 arrive and hold it. Enedwaith: 2 fight her 1, and your last one takes it."
  const brief = (r: Region) => {
    const theirs = unitsIn(st, r, them), mine = unitsIn(st, r, me)
    const left = n - theirs
    return `${REGION_NAMES[r]}: ${theirs ? `${n} ${v('fights', 'fight')} ${name}'s ${theirs}${left > 0 ? `, and ${left === 1 ? 'your last one takes' : `your last ${left} take`} it` : ''}.` : mine ? `${n} ${v('joins', 'join')} your ${mine}.` : `${n} ${v('arrives', 'arrive')} and ${v('holds', 'hold')} it.`}`
  }
  const note = sel ? <>{noteFor(sel)}{otherNote}</> : any ? 'Tap the Region they go to.' : regions.map(brief).join(' ')
  const chips = any ? (sel ? [sel] : []) : regions
  return (
    <MapSheet F={F} closing={closing} st={st} me={me} lead={source(st) ?? <Lead><Mark name="parts/banner" size={18} /></Lead>} title={`Place ${what}`}
      sub={any ? 'In any Region' : `${regions.map(r => REGION_NAMES[r]).join(' or ')}${st.last?.what === 'play' ? ', as the card shows' : ''}`}
      map={{ hl: any ? [] : regions, sel: sel ? [sel] : [], opt: Object.fromEntries(chips.map(r => [r, outcomeOf(r)])), onRegion: setSel }}
      icon={sel ? <Mark name={REGION_MARK[sel]} size={18} /> : <Mark name="parts/banner" size={18} />} note={note}
      foot={sel ? <P onClick={() => onChoose({ region: sel })}>Place in {REGION_NAMES[sel]}</P> : <P disabled onClick={() => {}}>Choose a Region</P>} />
  )
}

// ── C2 and C2b, a movement ───────────────────────────────────────────────────────────────────────────────────
function MoveChoice({ F, st, me, step, onChoose, closing }: ChoiceV2Props) {
  const them = opponentOf(st, me)
  const froms = stepRegions(st, step)
  const [from, setFrom] = useState<Region | null>(froms.length === 1 ? froms[0] : null)
  const [to, setTo] = useState<Region | null>(null)
  const neighbours = from ? REGIONS.filter(r => adjacent(from, r)) : []
  const pick = (r: Region) => {
    if (!from || (froms.includes(r) && !neighbours.includes(r))) { setFrom(r); setTo(null); return }
    if (r === from) { setFrom(null); setTo(null); return }
    if (neighbours.includes(r)) setTo(r)
  }
  const theirs = to ? unitsIn(st, to, them) : 0
  const ents = st.steps.some(s => s.kind === 'entsAction')
  const name = st.players[them].name
  const note = !from ? 'Choose the Region a unit leaves from.'
    : !to ? `From ${REGION_NAMES[from]} to a Region next to it.`
    : theirs ? `Your unit meets ${name}'s in ${REGION_NAMES[to]}. Both are removed.`
    : unitsIn(st, to, me) || st.fortresses[to].includes(me) ? `Your unit joins your forces in ${REGION_NAMES[to]}.` : `Your unit reaches ${REGION_NAMES[to]}.`
  return (
    <MapSheet F={F} closing={closing} st={st} me={me} lead={<Lead>{ents ? <Mark name="races/ents" size={18} /> : <Mark name="parts/maneuverMove" size={18} />}</Lead>} title="Move a unit"
      sub={from ? `From ${REGION_NAMES[from]} to a Region next to it` : 'One of your units, to a Region next to it'}
      map={{ hl: from ? [...neighbours, ...froms.filter(r => r !== from)] : froms, sel: [from, to].filter(Boolean) as Region[], arrow: from && to ? [from, to] : undefined, lose: to && theirs ? { [to]: 1 } : {}, onRegion: pick }}
      icon={to && theirs ? <>{unitIcon(st, me, 16)}<Icon name="x" size={12} />{unitIcon(st, them, 16)}</> : <Mark name="parts/maneuverMove" size={18} />} note={note}
      foot={<>
        {from
          ? <button className="bt s" style={{ flex: '0 0 128px' }} aria-label="Back" onClick={() => { setFrom(null); setTo(null) }}><Icon name="back" /></button>
          : <button className="bt s" style={{ flex: '0 0 128px' }} onClick={() => onChoose({ skip: true })}>Skip</button>}
        <P disabled={!from || !to} onClick={() => from && to && onChoose({ from, to })}><Mark name="parts/maneuverMove" size={20} />{to ? `Move to ${REGION_NAMES[to]}` : 'Move'}</P>
      </>} />
  )
}

// ── C3, an enemy unit or fortress ────────────────────────────────────────────────────────────────────────────
function RemoveChoice({ F, st, me, step, onChoose, closing }: ChoiceV2Props) {
  const them = opponentOf(st, me)
  const regions = stepRegions(st, step)
  const fortress = step.kind === 'removeFortress'
  const [sel, setSel] = useState<Region>(regions[0])
  const ents = st.steps.find(s => s.kind === 'entsAction')
  const entsLeft = ents && ents.kind === 'entsAction' ? ents.left : null
  const after = useMemo(() => {
    const units = unitsIn(st, sel, them) - (fortress ? 0 : 1)
    const fort = st.fortresses[sel].includes(them) && !fortress
    const empties = units <= 0 && !fort
    return { empties, held: regionsHeld(st, them).length - (empties ? 1 : 0) }
  }, [st, sel, them, fortress])
  const name = st.players[them].name
  return (
    <MapSheet F={F} closing={closing} st={st} me={me}
      lead={<Lead>{ents ? <Mark name="races/ents" size={18} /> : fortress ? <Mark name="parts/fortress" size={18} /> : <Mark name="parts/maneuverRemoveUnit" size={18} />}</Lead>}
      title={fortress ? 'Remove an enemy fortress' : 'Remove an enemy unit'}
      sub={entsLeft != null ? `The Ents, action ${3 - entsLeft} of 3` : fortress ? `It goes back to ${name}` : `One of ${name}'s units`}
      map={{ hl: regions, sel: [sel], lose: fortress ? {} : { [sel]: 1 }, onRegion: setSel }}
      icon={fortress ? <Mark name="parts/fortress" size={18} /> : unitIcon(st, them)}
      note={after.empties ? `${REGION_NAMES[sel]} empties. ${name} would hold ${after.held} Region${after.held === 1 ? '' : 's'}.` : `${name} keeps a hold on ${REGION_NAMES[sel]}.`}
      foot={<P onClick={() => onChoose({ region: sel })}>Remove from {REGION_NAMES[sel]}</P>} />
  )
}

// ── C4, an Alliance ──────────────────────────────────────────────────────────────────────────────────────────
function TokenChoice({ F, step, onChoose, closing, watching }: ChoiceV2Props) {
  const opts = (step as Extract<Step, { kind: 'tokens' }>).options
  const [picked, setSel] = useState<TokenPower>(opts[0])
  // watching, only the token they kept is ever marked: what they're leaning towards isn't shared
  const sel = watching ? watching.kept ?? null : picked
  const kept = watching?.kept
  const races = opts.map(t => TOKENS[t].race)
  const sameRace = new Set(races).size === 1
  const race = TOKENS[sel ?? opts[0]].race
  const g = tokenGeom(F, opts.length)
  const root = useRef<HTMLDivElement>(null)
  // M49: the panels rise 40 px and fade in, 80 apart (360 settle at 120); each seal drops onto its picture's edge,
  // 1.2 → 1 (300 land at 320); a light glints across the chosen seal (600 sine at 700); each picture drifts
  // 1.04 ↔ 1.08 and 6 px sideways (7 s, alternate)
  useLayoutEffect(() => {
    const el = root.current
    if (!el || closing) return
    el.querySelectorAll('[data-panel]').forEach((p, i) => {
      an(p, [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 360, 120 + i * 80, 'settle')
      an(p.querySelector('.seal'), [{ transform: 'scale(1.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 300, 320 + i * 80, 'land')
      an(p.querySelector('[data-art] .scn'), [{ transform: `scale(1.04) translateX(${i % 2 ? 3 : -3}px)` }, { transform: `scale(1.08) translateX(${i % 2 ? -3 : 3}px)` }], 7000, 0, 'sine', { ambient: true, loop: true, alt: true })
    })
    an(el.querySelector('[data-panel][aria-pressed="true"] [data-glint]'), [{ transform: 'translateX(-120%) rotate(20deg)' }, { transform: 'translateX(360%) rotate(20deg)' }], 600, 700, 'sine')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // the other player's choice lands: the kept panel gets the ring as a tap would, and the light glints across its seal
  const keptSeen = useRef(kept)
  useLayoutEffect(() => {
    if (!kept || keptSeen.current === kept) return
    keptSeen.current = kept
    an(root.current?.querySelector(`[data-panel="${kept}"]`), [{ transform: 'scale(1.04)' }, { transform: 'none' }], 220, 0, 'land')
    an(root.current?.querySelector(`[data-panel="${kept}"] [data-glint]`), [{ transform: 'translateX(-120%) rotate(20deg)' }, { transform: 'translateX(360%) rotate(20deg)' }], 600, 120, 'sine')
  }, [kept])
  // tapping the other panel moves the amber ring across: the new one grows 1.04 → 1 (220 land)
  const pickToken = (t: TokenPower) => {
    if (watching || t === sel) return
    setSel(t)
    requestAnimationFrame(() => an(root.current?.querySelector(`[data-panel="${t}"]`), [{ transform: 'scale(1.04)' }, { transform: 'none' }], 220, 0, 'land'))
  }
  return (
    <MidSheet F={F} closing={closing} top={g.top} title={!watching ? 'Choose an Alliance' : kept ? `${watching.name} keeps ${RACE_NAME[race]}` : 'Alliance tokens'}
      lead={<span style={{ display: 'flex', gap: 3 }}>{races.map((r, k) => <span key={k} className="chip" style={{ height: 40, minWidth: 34 }}><Mark name={RACE_MARK[r]} size={18} /></span>)}</span>}
      sub={kept ? (opts.length > 2 ? 'The other two go back.' : 'The other goes back.')
        : sameRace ? `Two ${RACE_NAME[race]} tokens. ${watching ? 'One is kept' : 'Keep one'}; the other goes back.` : `Three Races, one token each. ${watching ? 'One is kept.' : 'Keep one.'}`}
      foot={!watching ? <P onClick={() => onChoose({ token: picked })}><Mark name={RACE_MARK[race]} size={20} />Keep {RACE_NAME[race]}</P>
        : kept ? <button className="bt s" onClick={watching.onContinue}>Continue</button>
        : <P disabled onClick={() => {}}>{watching.name} is choosing</P>}>
      <div ref={root} className="abs" style={{ left: 16, top: g.y, width: F.W - 32, display: 'flex', justifyContent: 'space-between' }}>
        {opts.map(t => {
          const on = sel === t
          return (
            <button key={t} data-panel={t} aria-pressed={on} onClick={() => pickToken(t)} style={{
              position: 'relative', width: g.cw, height: g.ph, borderRadius: 10, overflow: 'hidden', background: '#15151A', padding: 0,
              boxShadow: on ? `0 0 0 2.5px ${AMB},0 0 28px rgba(255,181,71,.3)` : '0 0 0 1px rgba(243,238,228,.16)', transition: 'box-shadow 160ms linear, opacity 200ms linear',
              opacity: kept && !on ? 0.45 : undefined,
            }}>
              {/* C4: the top of the panel is the token's own picture (art-v4, Nightfall) */}
              <div data-art style={{ position: 'absolute', left: 0, top: 0, width: g.cw, height: g.artH, overflow: 'hidden' }}>
                <AllianceScene t={t} />
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '50%', background: 'linear-gradient(rgba(21,21,26,0),#15151A)' }} />
              </div>
              <div style={{ position: 'absolute', left: 0, right: 0, top: g.artH - g.ss * 0.55, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: F.c ? 8 : 12, textAlign: 'center', padding: '0 12px' }}>
                <span data-tokseal={t} style={{ position: 'relative', display: 'flex', borderRadius: '50%', overflow: 'hidden' }}>
                  <Seal race={t === 'hobbitsEagle' ? 'eagle' : TOKENS[t].race} s={g.ss} on={on} label={RACE_NAME[TOKENS[t].race]} />
                  <i data-glint aria-hidden style={{ position: 'absolute', left: 0, top: '-20%', width: '30%', height: '140%', background: 'linear-gradient(90deg,rgba(255,255,255,0),rgba(255,248,230,.75),rgba(255,255,255,0))', transform: 'translateX(-120%) rotate(20deg)', pointerEvents: 'none' }} />
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: 28, color: INK }}><TokenFormula t={t} /></div>
                <span style={{ font: "500 14px/20px 'Work Sans'", color: on || (watching && !kept) ? INK : MUT, textWrap: 'pretty' } as CSSProperties}>{TOKENS[t].text}</span>
              </div>
            </button>
          )
        })}
      </div>
    </MidSheet>
  )
}

/** C4's geometry (frames-v3.js FR.C4): panels from `y`, the picture the top 46 % (42 % at 375), the seal on its edge. */
export function tokenGeom(F: Frame, n: number) {
  const top = F.c ? 96 : Math.round(F.H * 0.2)
  const y = top + (F.c ? 104 : 112)
  const cw = (F.W - 32 - (n - 1) * 12) / n
  const ph = F.H - F.sb - 12 - 52 - 20 - y
  const artH = Math.round(ph * (F.c ? 0.42 : 0.46))
  const ss = (F.c ? 68 : 84) * (n > 2 ? 0.8 : 1)
  return { top, y, cw, ph, artH, ss }
}

// ── C5, the Grey Havens: which Race's tokens ─────────────────────────────────────────────────────────────────
function RaceChoice({ F, st, me, onChoose, closing }: ChoiceV2Props) {
  const open = RACES.filter(r => st.tokenStacks[r].length)
  const [sel, setSel] = useState<Race>(open[0])
  const held = new Set(st.players[me].cards.map(id => CARDS[id]?.race).filter(Boolean))
  const top = F.c ? 120 : Math.round(F.H * 0.3)
  const y = top + (F.c ? 96 : 110)
  return (
    <MidSheet F={F} closing={closing} top={top} lead={<Lead><Mark name="banners/lindonShip" size={18} /></Lead>} title="The Grey Havens" sub="Choose a Race: you see its top two Alliance tokens and keep one"
      foot={<P onClick={() => onChoose({ race: sel })}><Mark name={RACE_MARK[sel]} size={20} />Take {RACE_NAME[sel]}</P>}>
      <div className="abs" style={{ left: 16, top: y, width: F.W - 32, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {RACES.map(r => {
          const on = sel === r, left = st.tokenStacks[r].length
          return (
            <button key={r} className={`opt${on ? ' on' : ''}${left ? '' : ' off'}`} disabled={!left} aria-pressed={on} onClick={() => setSel(r)}>
              <span style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', background: on ? AMB : 'rgba(243,238,228,.08)', color: on ? '#2A1806' : INK }}>
                <Mark name={RACE_MARK[r]} size={20} />
              </span>
              <div style={{ minWidth: 0 }}>{RACE_NAME[r]}<small>{left ? `${left} left` : 'none left'}</small></div>
            </button>
          )
        })}
      </div>
      <div className="abs" style={{ left: 16, top: y + (F.c ? 204 : 212), width: F.W - 32 }}>
        <Note icon={<Icon name="people" size={20} />}>{held.has(sel) ? `You hold ${RACE_NAME[sel]} already: an Alliance token is a power, not a Race symbol.` : `${RACE_NAME[sel]}: draw the top two tokens, keep one.`}</Note>
      </div>
    </MidSheet>
  )
}

/** A card to choose (C6, C7): bare, w × 1.3w, ringed amber when chosen, its name under it. */
function Pick({ id, w, on, label, onClick }: { id: string; w: number; on: boolean; label: string; onClick: () => void }) {
  const h = Math.round(w * 1.3)
  return (
    <button aria-pressed={on} onClick={onClick} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, width: w + 8 }}>
      <span style={{ position: 'relative', width: w, height: h, borderRadius: 5, boxShadow: on ? `0 0 0 3px ${AMB},0 0 18px rgba(255,181,71,.4)` : undefined }}>
        <CardFace c={CARDS[id]} x={0} y={0} w={w} h={h} wh={h - 6} ph={Math.round(w * 0.26)} bare />
      </span>
      <span style={{ font: "600 13px/17px 'Work Sans'", textAlign: 'center', color: on ? INK : MUT }}>{label}</span>
    </button>
  )
}

// ── C6, Isengard: one of the opponent's grey cards ───────────────────────────────────────────────────────────
function GreyChoice({ F, st, me, onChoose, closing }: ChoiceV2Props) {
  const them = opponentOf(st, me)
  const greys = st.players[them].cards.filter(id => CARDS[id]?.colour === 'grey')
  const [sel, setSel] = useState(greys[0])
  const name = st.players[them].name
  const top = F.c ? 120 : Math.round(F.H * 0.28)
  const y = top + (F.c ? 100 : 118)
  const w = F.c ? 84 : F.big ? 104 : 94
  const rows = Math.ceil(greys.length / 3)
  const c = CARDS[sel]
  return (
    <MidSheet F={F} closing={closing} top={top} lead={<Lead><Icon name="lm" size={20} /></Lead>} title="Isengard" sub={`Discard one of ${name}'s grey cards. She loses its skill.`}
      foot={<P onClick={() => onChoose({ cardId: sel })}>Discard {cardTitle(c)}</P>}>
      <div className="abs" style={{ left: 16, top: y, width: F.W - 32, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
        {greys.map((id, k) => <Pick key={`${id}${k}`} id={id} w={w} on={sel === id} label={cardTitle(CARDS[id])} onClick={() => setSel(id)} />)}
      </div>
      <div className="abs" style={{ left: 16, top: y + rows * (Math.round(w * 1.3) + 35) + (F.c ? 19 : 27), width: F.W - 32 }}>
        <Note icon={<Mark name={SKILL_MARK[(c?.gives ?? c?.choice ?? ['ruse'])[0]]} size={18} />}>{name} loses {cardTitle(c)} from her skills. It goes to the discard.</Note>
      </div>
    </MidSheet>
  )
}

// ── C7, Barad-dûr or the Wizards: a card from the discard ────────────────────────────────────────────────────
function DiscardChoice({ F, st, me, onChoose, closing }: ChoiceV2Props) {
  const pile = st.discard
  const [sel, setSel] = useState(pile[0])
  const fellowship = st.players[me].side === 'fellowship'
  const c = CARDS[sel]
  const top = F.st + (F.c ? 40 : F.big ? 120 : 96)
  const y = top + (F.c ? 96 : 110)
  const w = F.c ? 76 : F.big ? 100 : 92
  const noteY = F.H - F.sb - 12 - 52 - (F.c ? 56 : 66)
  return (
    <MidSheet F={F} closing={closing} top={top} lead={<Lead>{st.last?.what === 'landmark' ? <Icon name="lm" size={20} /> : <Mark name="races/wizards" size={18} />}</Lead>}
      title="The discard pile" sub="Play one of these cards for free" foot={<P onClick={() => onChoose({ cardId: sel })}>Play {cardTitle(c)}, free</P>}>
      <div className="abs" style={{ left: 16, top: y - 6, width: F.W - 32, height: (F.c && pile.length > 3 ? Math.round(w * 1.3) + 42 : noteY - y - 8), overflowY: 'auto', padding: '6px 0' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '16px 8px', justifyItems: 'center' }}>
          {pile.map((id, k) => <Pick key={`${id}${k}`} id={id} w={w} on={sel === id} label={cardTitle(CARDS[id])} onClick={() => setSel(id)} />)}
        </div>
      </div>
      {/* 375 × 667: one row shows, the rest scroll (C7) */}
      {F.c && pile.length > 3 && (
        <div className="abs" style={{ left: 0, top: y + Math.round(w * 1.3) + 36, width: F.W, textAlign: 'center', font: "500 13px 'Work Sans'", color: MUT }}>{pile.length - 3} more · scroll</div>
      )}
      <div className="abs" style={{ left: 16, top: noteY, width: F.W - 32 }}>
        <Note icon={<span className={`t-${c.colour}`} style={{ width: 16, height: 22, borderRadius: 2, background: 'var(--tc)', border: '1px solid #08090F', display: 'inline-block' }} />}>{cardTitle(c)}: {cardEffect(c, fellowship)}</Note>
      </div>
    </MidSheet>
  )
}

// ── C8, the Ents: three times, choose ────────────────────────────────────────────────────────────────────────
function EntsChoice({ F, st, me, step, onChoose, closing }: ChoiceV2Props) {
  const them = opponentOf(st, me)
  const done = 3 - (step as Extract<Step, { kind: 'entsAction' }>).left
  const name = st.players[them].name
  const enemyRegions = REGIONS.filter(r => unitsIn(st, r, them))
  const myUnits = REGIONS.some(r => unitsIn(st, r, me))
  const opts: { a: Maneuver; icon: ReactNode; t: string; s: string; ok: boolean }[] = [
    { a: 'removeUnit', icon: unitIcon(st, them, 22), t: 'Remove an enemy unit', ok: !!enemyRegions.length,
      s: enemyRegions.length ? `${name} has units in ${enemyRegions.map(r => `${REGION_NAMES[r]} (${unitsIn(st, r, them)})`).join(', ')}` : `${name} has no units on the map` },
    { a: 'loseCoin', icon: <Coin size={24} n="−1" />, t: `${name} loses a coin`, s: `She has ${st.players[them].coins}`, ok: st.players[them].coins > 0 },
    { a: 'move', icon: <Mark name="parts/maneuverMove" size={20} />, t: 'Make a movement', s: myUnits ? 'Move one of your units' : 'You have no units on the map', ok: myUnits },
  ]
  const [sel, setSel] = useState<Maneuver>((opts.find(o => o.ok) ?? opts[0]).a)
  const top = F.c ? 150 : Math.round(F.H * 0.34)
  const y = top + (F.c ? 88 : 100)
  return (
    <MidSheet F={F} closing={closing} top={top} lead={<Lead><Mark name="races/ents" size={18} /></Lead>} title="The Ents" sub="Three times, choose one"
      foot={<P onClick={() => onChoose({ action: sel })}>{sel === 'loseCoin' ? `${name} loses a coin` : 'Choose on the map'}</P>}>
      <div className="abs" style={{ left: 16, top: y - 10, width: F.W - 32, display: 'flex', alignItems: 'center', gap: 6 }}>
        {[0, 1, 2].map(i => <span key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: i < done ? AMB : i === done ? INK : 'rgba(243,238,228,.15)' }} />)}
        <span style={{ font: "500 14px 'Work Sans'", color: MUT, marginLeft: 6 }}>{done + 1} of 3</span>
      </div>
      <div className="abs" style={{ left: 16, top: y + 12, width: F.W - 32, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {opts.map(o => (
          <button key={o.a} className={`opt${sel === o.a ? ' on' : ''}`} disabled={!o.ok} aria-pressed={sel === o.a} onClick={() => setSel(o.a)}>
            <span style={{ width: 36, display: 'flex', justifyContent: 'center' }}>{o.icon}</span>
            <div>{o.t}<small>{o.s}</small></div>
          </button>
        ))}
      </div>
    </MidSheet>
  )
}
