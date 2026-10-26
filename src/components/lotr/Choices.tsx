// Duel for Middle-earth: the choices a move can call for (frames C1–C8), each a sheet over the dimmed table. They
// answer the engine's waiting step (lotrLogic `waitingFor`) with a `Choice`.
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Choice, LotrState, Maneuver, Race, Region, Step, TokenPower } from '../../types/lotr'
import { CARDS, RACES, REGION_NAMES, TOKENS, adjacent } from '../../data/lotrCards'
import { opponentOf, regionsHeld, stepRegions, unitsIn, unitsInReserve } from '../../utils/lotrLogic'
import { AMBER, Coin, Mark, RACE_MARK, REGION_MARK, SKILL_MARK, Ui } from './Parts'
import { MapView } from './MapView'
import { Mini } from './Table'
import { RACE_NAME, cardEffect, cardTitle } from './view'
import { TokenFormula } from './Reads'
import { SheetHead } from './SheetHead'
export { SheetHead }

export interface ChoiceProps {
  st: LotrState
  me: string
  step: Step
  onChoose: (c: Choice) => void
  /** px from the top, design's 812 coordinates already placed (C1: 100; C4: 250 …) */
  top: (y: number) => string
  compact: boolean
  /** the map's height for C1–C3 */
  mapH: number
}

const LeadChip = ({ children }: { children: ReactNode }) => <span className="chip" style={{ height: 40, flex: 'none' }}>{children}</span>

/** Where the step came from, for its lead mark: the card just played, else a Landmark or a token. */
function source(st: LotrState): ReactNode {
  const id = st.last?.cardId
  if (st.last?.what === 'play' && id && CARDS[id]) return <Mini c={CARDS[id]} w={30} h={40} />
  if (st.last?.what === 'landmark') return <LeadChip><Ui name="tower" size={18} /></LeadChip>
  return null
}

export function ChoiceSheet(props: ChoiceProps) {
  const { step } = props
  switch (step.kind) {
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

const Foot = ({ children }: { children: ReactNode }) => <div className="foot btns">{children}</div>
const Primary = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) =>
  <button className="bt p" onClick={onClick} disabled={disabled}>{children}</button>

// ── C1, a region for units ─────────────────────────────────────────────────────────────────────────
function UnitsChoice({ st, me, step, onChoose, top, compact, mapH }: ChoiceProps) {
  const s = step as Extract<Step, { kind: 'units' }>
  const them = opponentOf(st, me)
  const regions = stepRegions(st, step)
  const n = Math.min(s.n, unitsInReserve(st, me))
  const [sel, setSel] = useState<Region>(() => regions.find(r => !unitsIn(st, r, them)) ?? regions[0])
  const any = regions.length === 7
  const theirs = unitsIn(st, sel, them)
  const mine = unitsIn(st, sel, me)
  const fort = st.fortresses[sel].includes(me)
  const what = `${n} unit${n === 1 ? '' : 's'}`
  const v = (one: string, many: string) => (n === 1 ? one : many)
  const note = theirs
    ? `${what} ${v('fights', 'fight')} ${Math.min(n, theirs)} of ${st.players[them].name}'s ${theirs} in ${REGION_NAMES[sel]}.${n > theirs ? ` ${n - theirs} stay.` : ''}`
    : fort ? `${what} ${v('joins', 'join')} your fortress in ${REGION_NAMES[sel]}.` : mine ? `${what} ${v('joins', 'join')} your ${mine} in ${REGION_NAMES[sel]}.` : `${what} ${v('arrives', 'arrive')} in ${REGION_NAMES[sel]}.`
  const other = regions.find(r => r !== sel)
  const otherNote = !any && other && unitsIn(st, other, them) ? ` In ${REGION_NAMES[other]} they would fight ${Math.min(n, unitsIn(st, other, them))} of ${st.players[them].name}'s ${unitsIn(st, other, them)}.` : ''
  return (
    <>
      <div className="dimmer" />
      <div className="sheet" style={{ top: top(compact ? 40 : 100) }}>
        <SheetHead lead={source(st) ?? <LeadChip><Mark name="parts/banner" size={18} /></LeadChip>} title={`Place ${what}`}
          sub={any ? 'In any Region' : `${regions.map(r => REGION_NAMES[r]).join(' or ')}${st.last?.what === 'play' ? ', as the card shows' : ''}`} />
        <div style={{ position: 'relative', height: mapH, marginTop: compact ? 8 : 16 }}>
          <MapView st={st} me={me} them={them} w={343} h={mapH} hl={regions} sel={[sel]} add={{ [sel]: n }} lose={{ [sel]: Math.min(n, theirs) }} onRegion={setSel} />
        </div>
        <div className="note" style={{ marginTop: 18 }}><Mark name={REGION_MARK[sel]} size={18} />{note}{otherNote}</div>
      </div>
      <Foot><Primary onClick={() => onChoose({ region: sel })}>Place in {REGION_NAMES[sel]}</Primary></Foot>
    </>
  )
}

// ── C2, a movement ────────────────────────────────────────────────────────────────────────────────
function MoveChoice({ st, me, step, onChoose, top, compact, mapH }: ChoiceProps) {
  const them = opponentOf(st, me)
  const froms = stepRegions(st, step)
  const [from, setFrom] = useState<Region | null>(froms.length === 1 ? froms[0] : null)
  const [to, setTo] = useState<Region | null>(null)
  const neighbours = from ? (Object.keys(REGION_NAMES) as Region[]).filter(r => adjacent(from, r)) : []
  const pick = (r: Region) => {
    if (!from || (froms.includes(r) && !neighbours.includes(r))) { setFrom(r); setTo(null); return }
    if (r === from) { setFrom(null); setTo(null); return }
    if (neighbours.includes(r)) setTo(r)
  }
  const theirs = to ? unitsIn(st, to, them) : 0
  const ents = st.steps.some(s => s.kind === 'entsAction')
  const note = !from ? 'Choose the Region a unit leaves from.'
    : !to ? `From ${REGION_NAMES[from]} to a Region next to it.`
    : theirs ? `Your unit meets ${st.players[them].name}'s in ${REGION_NAMES[to]}. Both are removed.`
    : unitsIn(st, to, me) || st.fortresses[to].includes(me) ? `Your unit joins your forces in ${REGION_NAMES[to]}.` : `Your unit reaches ${REGION_NAMES[to]}.`
  return (
    <>
      <div className="dimmer" />
      <div className="sheet" style={{ top: top(compact ? 40 : 100) }}>
        <SheetHead lead={<LeadChip><Mark name="parts/maneuverMove" size={18} /></LeadChip>} title="Move a unit"
          sub={ents ? 'The Ents' : from ? `From ${REGION_NAMES[from]} to a Region next to it` : 'One of your units, to a Region next to it'} />
        <div style={{ position: 'relative', height: mapH, marginTop: compact ? 8 : 16 }}>
          <MapView st={st} me={me} them={them} w={343} h={mapH}
            hl={from ? [...neighbours, ...froms.filter(r => r !== from)] : froms}
            sel={[from, to].filter(Boolean) as Region[]} arrow={from && to ? [from, to] : undefined}
            lose={to && theirs ? { [to]: 1 } : {}} onRegion={pick} />
        </div>
        <div className="note" style={{ marginTop: 18 }}>
          {to && theirs ? <><span className={st.players[me].side === 'fellowship' ? 'uf' : 'us'} /><Ui name="close" size={14} /><span className={st.players[me].side === 'fellowship' ? 'us' : 'uf'} /></> : <Mark name="parts/maneuverMove" size={18} />}
          {note}
        </div>
      </div>
      <Foot>
        {from
          ? <button className="bt s" aria-label="Back" onClick={() => { setFrom(null); setTo(null) }}><Ui name="back" size={20} /></button>
          : <button className="bt s" onClick={() => onChoose({ skip: true })}>Skip</button>}
        <Primary disabled={!from || !to} onClick={() => from && to && onChoose({ from, to })}>
          <Mark name="parts/maneuverMove" size={20} />{to ? `Move to ${REGION_NAMES[to]}` : 'Move'}
        </Primary>
      </Foot>
    </>
  )
}

// ── C3, an enemy unit or fortress ─────────────────────────────────────────────────────────────────
function RemoveChoice({ st, me, step, onChoose, top, compact, mapH }: ChoiceProps) {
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
    const held = regionsHeld(st, them).length - (empties ? 1 : 0)
    return { empties, held }
  }, [st, sel, them, fortress])
  const name = st.players[them].name
  return (
    <>
      <div className="dimmer" />
      <div className="sheet" style={{ top: top(compact ? 40 : 100) }}>
        <SheetHead lead={<LeadChip>{ents ? <Mark name="races/ents" size={18} /> : fortress ? <Mark name="parts/fortress" size={18} /> : <Mark name="parts/maneuverRemoveUnit" size={18} />}</LeadChip>}
          title={fortress ? 'Remove an enemy fortress' : 'Remove an enemy unit'}
          sub={entsLeft != null ? `The Ents, action ${3 - entsLeft} of 3` : fortress ? `It goes back to ${name}` : `One of ${name}'s units`} />
        <div style={{ position: 'relative', height: mapH, marginTop: compact ? 8 : 16 }}>
          <MapView st={st} me={me} them={them} w={343} h={mapH} hl={regions} sel={[sel]} lose={fortress ? {} : { [sel]: 1 }} onRegion={setSel} />
        </div>
        <div className="note" style={{ marginTop: 18 }}>
          {fortress ? <Mark name="parts/fortress" size={18} /> : <span className={st.players[me].side === 'fellowship' ? 'us' : 'uf'} />}
          {after.empties ? `${REGION_NAMES[sel]} empties. ${name} would hold ${after.held} Region${after.held === 1 ? '' : 's'}.` : `${name} keeps a hold on ${REGION_NAMES[sel]}.`}
        </div>
      </div>
      <Foot><Primary onClick={() => onChoose({ region: sel })}>Remove from {REGION_NAMES[sel]}</Primary></Foot>
    </>
  )
}

// ── C4, an Alliance ───────────────────────────────────────────────────────────────────────────────
function TokenChoice({ step, onChoose, top, compact }: ChoiceProps) {
  const opts = (step as Extract<Step, { kind: 'tokens' }>).options
  const [sel, setSel] = useState<TokenPower>(opts[0])
  const races = opts.map(t => TOKENS[t].race)
  const sameRace = new Set(races).size === 1
  const race = TOKENS[sel].race
  return (
    <>
      <div className="dimmer" />
      <div className="sheet" style={{ top: top(compact ? 180 : 250) }}>
        <SheetHead lead={<span className="row" style={{ gap: 3 }}>{races.map((r, k) => <span key={k} className="chip" style={{ height: 30, padding: '0 6px' }}><Mark name={RACE_MARK[r]} size={16} /></span>)}</span>}
          title="Choose an Alliance" sub={sameRace ? `Two ${RACE_NAME[race]} tokens. Keep one; the other goes back.` : 'Three Races, one token each. Keep one.'} />
        <div style={{ display: 'flex', justifyContent: opts.length === 2 ? 'space-around' : 'space-between', marginTop: 18 }}>
          {opts.map((t, k) => (
            <button key={t} style={{ width: 106, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}
              aria-pressed={sel === t} onClick={() => setSel(t)}>
              <div className={`seal fx${sel === t ? ' sel' : ''}`} style={{ animation: `lotr-flip 420ms cubic-bezier(.2,.8,.2,1) ${k * 120}ms both` }}>
                <Mark name={RACE_MARK[TOKENS[t].race]} size={28} /><b style={{ font: '700 12px var(--ui)' }}>{RACE_NAME[TOKENS[t].race]}</b>
              </div>
              <div className="row" style={{ gap: 3, height: 36 }}><TokenFormula t={t} /></div>
              <span style={{ font: '500 13px/18px var(--ui)', color: sel === t ? '#F3EEE4' : '#BCB6AB' }}>{TOKENS[t].text}</span>
            </button>
          ))}
        </div>
      </div>
      <Foot><Primary onClick={() => onChoose({ token: sel })}><Mark name={RACE_MARK[race]} size={20} />Keep {RACE_NAME[race]}</Primary></Foot>
    </>
  )
}

// ── C5, the Grey Havens: which Race's tokens ───────────────────────────────────────────────────────
function RaceChoice({ st, me, onChoose, top, compact }: ChoiceProps) {
  const open = RACES.filter(r => st.tokenStacks[r].length)
  const [sel, setSel] = useState<Race>(open[0])
  const held = new Set(st.players[me].cards.map(id => CARDS[id]?.race).filter(Boolean))
  return (
    <>
      <div className="dimmer" />
      <div className="sheet" style={{ top: top(compact ? 180 : 250) }}>
        <SheetHead lead={<LeadChip><Mark name="banners/lindonShip" size={18} /></LeadChip>} title="The Grey Havens" sub="Choose a Race: you see its top two Alliance tokens and keep one" />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 16 }}>
          {RACES.map(r => {
            const on = sel === r, empty = !st.tokenStacks[r].length
            return (
              <button key={r} className={`opt${on ? ' on' : ''}`} disabled={empty} aria-pressed={on} onClick={() => setSel(r)}>
                <span style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none',
                  background: on ? AMBER : 'rgba(243,238,228,.08)', color: on ? '#2A1806' : '#F3EEE4' }}><Mark name={RACE_MARK[r]} size={20} /></span>
                {RACE_NAME[r]}
                <span className="sht" style={{ marginLeft: 'auto', whiteSpace: 'nowrap', fontSize: 13 }}>{empty ? 'none left' : `${st.tokenStacks[r].length} left`}</span>
              </button>
            )
          })}
        </div>
        <div className="note" style={{ marginTop: 16 }}><Ui name="people" size={18} />
          {held.has(sel) ? `You hold ${RACE_NAME[sel]} already: an Alliance token is a power, not a Race symbol.` : `${RACE_NAME[sel]}: draw the top two tokens, keep one.`}
        </div>
      </div>
      <Foot><Primary onClick={() => onChoose({ race: sel })}><Mark name={RACE_MARK[sel]} size={20} />Take {RACE_NAME[sel]}</Primary></Foot>
    </>
  )
}

// ── C6, Isengard: one of the opponent's grey cards ────────────────────────────────────────────────
function GreyChoice({ st, me, onChoose, top, compact }: ChoiceProps) {
  const them = opponentOf(st, me)
  const greys = st.players[them].cards.filter(id => CARDS[id]?.colour === 'grey')
  const [sel, setSel] = useState(greys[0])
  const name = st.players[them].name
  return (
    <>
      <div className="dimmer" />
      <div className="sheet" style={{ top: top(compact ? 180 : 250) }}>
        <SheetHead lead={<LeadChip><Ui name="tower" size={18} /></LeadChip>} title="Isengard" sub={`Discard one of ${name}'s grey cards. She loses its skill.`} />
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 20 }}>
          {greys.map((id, k) => {
            const c = CARDS[id]
            return (
              <button key={`${id}${k}`} className={`gc${sel === id ? ' on' : ''}`} aria-pressed={sel === id} onClick={() => setSel(id)}>
                <span className="mini t-grey" style={{ gap: 2 }}>{(c.choice ?? c.gives ?? []).map((s, j) => <Mark key={j} name={SKILL_MARK[s]} size={c.choice || (c.gives?.length ?? 0) > 1 ? 18 : 26} />)}</span>
                {cardTitle(c)}
              </button>
            )
          })}
        </div>
        <div className="note" style={{ marginTop: 20 }}><Mark name={SKILL_MARK[(CARDS[sel]?.gives ?? CARDS[sel]?.choice ?? ['ruse'])[0]]} size={18} />
          {`${name} loses ${cardTitle(CARDS[sel])} from her skills. It goes to the discard.`}
        </div>
      </div>
      <Foot><Primary onClick={() => onChoose({ cardId: sel })}>Discard {cardTitle(CARDS[sel])}</Primary></Foot>
    </>
  )
}

// ── C7, Barad-dûr or the Wizards: a card from the discard ─────────────────────────────────────────
function DiscardChoice({ st, me, onChoose, top, compact }: ChoiceProps) {
  const pile = st.discard
  const [sel, setSel] = useState(pile[0])
  const fellowship = st.players[me].side === 'fellowship'
  const c = CARDS[sel]
  return (
    <>
      <div className="dimmer" />
      <div className="sheet" style={{ top: top(compact ? 120 : 190) }}>
        <SheetHead lead={<LeadChip>{st.last?.what === 'landmark' ? <Ui name="tower" size={18} /> : <Mark name="races/wizards" size={18} />}</LeadChip>}
          title="The discard pile" sub="Play one of these cards for free" />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '18px 8px', marginTop: 16, maxHeight: compact ? 250 : 330, overflowY: 'auto', padding: '6px 4px' }}>
          {pile.map((id, k) => (
            <button key={`${id}${k}`} className={`gc${sel === id ? ' on' : ''}`} aria-pressed={sel === id} onClick={() => setSel(id)}>
              <Mini c={CARDS[id]} w={76} h={100} />{cardTitle(CARDS[id])}
            </button>
          ))}
        </div>
        <div className="note" style={{ marginTop: 16 }}><Mini c={c} w={18} h={24} />{cardTitle(c)}: {cardEffect(c, fellowship)}</div>
      </div>
      <Foot><Primary onClick={() => onChoose({ cardId: sel })}>Play {cardTitle(c)}, free</Primary></Foot>
    </>
  )
}

// ── C8, the Ents: three times, choose ─────────────────────────────────────────────────────────────
function EntsChoice({ st, me, step, onChoose, top, compact }: ChoiceProps) {
  const them = opponentOf(st, me)
  const done = 3 - (step as Extract<Step, { kind: 'entsAction' }>).left
  const name = st.players[them].name
  const enemyRegions = (Object.keys(REGION_NAMES) as Region[]).filter(r => unitsIn(st, r, them))
  const myUnits = (Object.keys(REGION_NAMES) as Region[]).some(r => unitsIn(st, r, me))
  const opts: { a: Maneuver; icon: ReactNode; t: string; s: string; ok: boolean }[] = [
    { a: 'removeUnit', icon: <span className={st.players[me].side === 'fellowship' ? 'us' : 'uf'} />, t: 'Remove an enemy unit',
      s: enemyRegions.length ? `${name} has units in ${enemyRegions.map(r => `${REGION_NAMES[r]} (${unitsIn(st, r, them)})`).join(', ')}` : `${name} has no units on the map`, ok: !!enemyRegions.length },
    { a: 'loseCoin', icon: <Coin size={24} n="−1" />, t: `${name} loses a coin`, s: `She has ${st.players[them].coins}`, ok: st.players[them].coins > 0 },
    { a: 'move', icon: <Mark name="parts/maneuverMove" size={20} />, t: 'Make a movement', s: myUnits ? 'Move one of your units' : 'You have no units on the map', ok: myUnits },
  ]
  const [sel, setSel] = useState<Maneuver>((opts.find(o => o.ok) ?? opts[0]).a)
  return (
    <>
      <div className="dimmer" />
      <div className="sheet" style={{ top: top(compact ? 230 : 300) }}>
        <SheetHead lead={<LeadChip><Mark name="races/ents" size={18} /></LeadChip>} title="The Ents" sub="Three times, choose one" />
        <div className="row" style={{ gap: 6, marginTop: 10 }}>
          {[0, 1, 2].map(i => <span key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: i < done ? AMBER : i === done ? '#F3EEE4' : 'rgba(243,238,228,.15)' }} />)}
          <span className="sht" style={{ marginLeft: 6 }}>{done + 1} of 3</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {opts.map(o => (
            <button key={o.a} className={`opt${sel === o.a ? ' on' : ''}`} disabled={!o.ok} aria-pressed={sel === o.a} onClick={() => setSel(o.a)}>
              <span style={{ width: 36, display: 'flex', justifyContent: 'center' }}>{o.icon}</span>
              <div><div>{o.t}</div><span className="sht">{o.s}</span></div>
            </button>
          ))}
        </div>
      </div>
      <Foot><Primary onClick={() => onChoose({ action: sel })}>{sel === 'loseCoin' ? `${name} loses a coin` : 'Choose on the map'}</Primary></Foot>
    </>
  )
}

