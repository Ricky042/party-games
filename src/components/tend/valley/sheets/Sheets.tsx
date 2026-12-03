// Tend "Valley Road": what the sheets hold (SPEC.md group 6), each drawn in the valley look over TendSheet. The acts
// (do a task, claim a reward, give a card, sell a good, place a good) are the ones the ledger look uses, taken from
// SheetParts (topActs, bottomActs, freeActs, goodOptions) and usePlay, so the rules are the same in both looks.
import type { CSSProperties, ReactNode } from 'react'
import type { TendGain, TendTask, TendTaskCard } from '../../../../types/tendData'
import type { TendSheet as Sheet, TendWork } from '../../../../types/tend'
import { FARM_AREAS, LEFT_NEIGHBOR_TRACK, RIGHT_NEIGHBOR_TRACK } from '../../../../data/tend/sheets'
import { TEND_ITEMS } from '../../../../data/tend/items'
import { TASK_CARD_BY_ID } from '../../../../utils/tend/tendRound'
import { bottomDone, topDone } from '../../../../utils/tend/tendTask'
import { conditionMet } from '../../../../utils/tend/tendConditions'
import { giftNeighbor, sheetMetrics } from '../../../../utils/tend/tendSheet'
import { openSlots } from '../../../../utils/tend/tendAreas'
import { conditionHave } from '../../../../utils/tend/tendShop'
import { NEIGHBOR_CARD_BY_ID } from '../../../../utils/tend/tendNeighbors'
import { conditionText } from '../../TaskCards'
import { goodName } from '../../Goods'
import { bottomActs, bottomWhy, freeActs, goodOptions, topActs, TASK_NAME, type GoodGo, type GoodOption, type PlayApi, type TaskAct } from '../../SheetParts'
import type { FarmNeighbors } from '../../FarmSheet'
import { TEND_FONT } from '../../theme'
import { GoodIcon } from '../icons/GoodIcon'
import { FAMILY, TINT, VR, type Family } from '../palette'
import { SHEET_SOFT } from './TendSheet'

/** Task colours (SPEC.md section 2): Tend farm green, Chop wood plum (cream text), Mine amber, Fish blue. */
export const TASK_COLOR: Record<TendTask, { bg: string; fg: string }> = {
  tend: { bg: FAMILY.farm, fg: VR.ink }, chop: { bg: FAMILY.wood, fg: VR.cream }, mine: { bg: FAMILY.mining, fg: VR.ink }, fish: { bg: FAMILY.fish, fg: VR.ink },
}
export const TASK_ICON: Record<TendTask, string> = { tend: 'sprout', chop: 'axe', mine: 'pick', fish: 'hook' }
const PAPER = '#EFE2C8'
const GREEN_TEXT = '#2F7A22'
const RED_TEXT = '#B23A36'

const small: CSSProperties = { fontSize: 12, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: SHEET_SOFT }

const act = (kind: 'dark' | 'quiet' | 'go', off: boolean): CSSProperties => ({
  appearance: 'none', flex: 'none', minHeight: 44, padding: '0 12px', borderRadius: 11, cursor: off ? 'default' : 'pointer', opacity: off ? 0.4 : 1,
  fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  background: kind === 'dark' ? VR.ink : kind === 'go' ? FAMILY.farm : 'transparent', color: kind === 'dark' ? VR.cream : VR.ink,
  border: `1.5px solid ${VR.ink}`, boxShadow: kind === 'go' && !off ? `0 3px 0 ${VR.ink}` : 'none',
})

/** A task as a coloured tag: its mark, its name and how many actions it gives now. */
export function Tag({ t, n }: { t: TendTask; n?: number }) {
  const c = TASK_COLOR[t]
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 28, padding: '0 8px', borderRadius: 8, background: c.bg, color: c.fg, fontWeight: 800, fontSize: 13, whiteSpace: 'nowrap' }}>
      <GoodIcon id={TASK_ICON[t]} size={16} label="" />{TASK_NAME[t]}{n !== undefined && ` ×${n}`}
    </span>
  )
}
export const Or = () => <span style={{ fontWeight: 800, fontSize: 12, color: SHEET_SOFT }}>or</span>

/** A gain as icons: goods, coins, a free task, a choice, a cross-out. */
export function Gain({ gain }: { gain: TendGain }) {
  const bits: ReactNode[] = []
  gain.items?.forEach((id, i) => bits.push(<GoodIcon key={`i${i}`} id={id} size={24} />))
  gain.anyOf?.forEach((set, i) => bits.push(<span key={`a${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{i > 0 && <Or />}{set.map((id, j) => <GoodIcon key={j} id={id} size={24} />)}</span>))
  if (gain.coins) bits.push(<span key="c" style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontWeight: 800, fontSize: 14 }}>{gain.coins}<GoodIcon id="coin" size={22} /></span>)
  if (gain.task) bits.push(gain.task === 'any' ? <span key="t" style={{ fontWeight: 800, fontSize: 12 }}>any free task</span> : <Tag key="t" t={gain.task} />)
  gain.options?.forEach((o, i) => bits.push(<span key={`o${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>{i > 0 && <Or />}<Gain gain={o} /></span>))
  if (gain.cross) bits.push(<span key="x" style={{ fontWeight: 700, fontSize: 12 }}>cross 1 good in {gain.cross === 'projects' ? 'a project' : gain.cross === 'generalist' ? 'Generalist' : 'a fishing or farming badge'}</span>)
  if (gain.other) bits.push(<span key="w" style={{ fontWeight: 700, fontSize: 12 }}>{gain.other}</span>)
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>{bits}</span>
}

// ================================================================= Tasks

function TaskCardV({ play, sheet, card, i, cards, work, disabled }: { play: PlayApi; sheet: Sheet; card: TendTaskCard; i: number; cards: string; work: TendWork | null; disabled?: boolean }) {
  const first = card.top.find((t): t is TendTask => typeof t === 'string')
  const head = first ? TASK_COLOR[first] : { bg: PAPER, fg: VR.ink }
  const top = topDone(cards, i)
  const metrics = sheetMetrics(sheet)
  const met = conditionMet(card, metrics)
  const have = card.condition ? conditionHave(card.condition, metrics) : null
  const why = bottomWhy(play, card, i, cards, work)
  const claimed = bottomDone(cards, i)
  const acts = top ? [] : topActs(play, sheet, card, i, work, disabled)
  const claims = bottomActs(play, card, i, disabled)
  const text = (a: TaskAct) => (a.kind === 'do' ? `Do ${TASK_NAME[a.task!]}` : a.kind === 'claim' ? (a.choice ? a.text : 'Claim') : a.text)
  const hf: CSSProperties = { padding: '8px 10px', display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }
  return (
    <div style={{ borderRadius: 13, background: '#fff', border: `1.5px solid ${VR.ink}`, boxShadow: `0 3px 0 ${VR.ink}`, overflow: 'hidden' }}>
      <div style={{ minHeight: 30, padding: '0 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, background: head.bg, color: head.fg, borderBottom: `1.5px solid ${VR.ink}` }}>
        <b style={{ fontWeight: 800, fontSize: 16 }}>{card.name}</b>
        <small style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>{top ? 'top done ✓' : card.deck === 'starter' ? 'Starter' : `Season ${card.deck.slice(1)}`}</small>
      </div>
      <div style={hf}>
        {card.top.map((t, k) => (
          <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {k > 0 && <Or />}
            {typeof t === 'string' ? <Tag t={t} n={acts.find((a) => a.task === t)?.n ?? undefined} /> : <Gain gain={t.gain} />}
          </span>
        ))}
        {card.topNote && <span style={{ fontSize: 12, fontWeight: 700, color: SHEET_SOFT }}>{card.topNote}</span>}
        {top && <span style={{ marginLeft: 'auto', fontWeight: 800, fontSize: 13, color: GREEN_TEXT }}>Done</span>}
      </div>
      {acts.length > 0 && (
        <div style={{ ...hf, paddingTop: 0 }}>
          {acts.map((a) => <button key={a.key} type="button" data-tend={a.kind === 'do' ? `do:${a.task}` : undefined} disabled={a.off} onClick={a.run} style={act(a.kind === 'skip' ? 'quiet' : 'dark', a.off)}>{text(a)}</button>)}
        </div>
      )}
      {card.condition && card.bottom && (
        <div style={{ ...hf, borderTop: '2px dashed rgba(35,32,47,.35)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, flex: 1, minWidth: 140, lineHeight: 1.15 }}>
            <i aria-hidden style={{ width: 18, height: 18, borderRadius: '50%', border: `2px solid ${VR.ink}`, boxSizing: 'border-box', flex: 'none', display: 'grid', placeItems: 'center', fontStyle: 'normal', fontSize: 11, fontWeight: 800, background: met ? FAMILY.farm : 'transparent' }}>{met ? '✓' : ''}</i>
            <span>{conditionText(card.condition)}{have !== null && card.condition.kind !== 'rodUpgrade' && <><br />you have {have}</>}</span>
          </span>
          <Gain gain={card.bottom} />
          {claimed
            ? <span style={{ fontWeight: 800, fontSize: 13, color: GREEN_TEXT, marginLeft: 4 }}>Claimed ✓</span>
            : claims.map((a) => <button key={a.key} type="button" disabled={a.off} onClick={a.run} style={act(a.off ? 'dark' : 'go', a.off)}>{text(a)}</button>)}
          {why && !claimed && <span style={{ flexBasis: '100%', fontSize: 12, fontWeight: 600, color: SHEET_SOFT }}>{why}</span>}
        </div>
      )}
    </div>
  )
}

export function TasksBody({ play, sheet, work, cards, free, picks, disabled }: {
  play: PlayApi; sheet: Sheet; work: TendWork | null; cards: string; free: string[]; picks: string[]; disabled?: boolean
}) {
  const frees = freeActs(play, sheet, free, work, disabled)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {picks.map((id, i) => {
        const card = TASK_CARD_BY_ID[id]
        return card ? <TaskCardV key={`${id}-${i}`} play={play} sheet={sheet} card={card} i={i} cards={cards} work={work} disabled={disabled} /> : null
      })}
      {picks.length === 0 && <div style={{ fontSize: 14, fontWeight: 700, color: SHEET_SOFT }}>No task cards this round.</div>}
      {frees.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 2 }}>
          <div style={small}>Free tasks waiting</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {frees.map((a) => (
              <button key={a.key} type="button" disabled={a.off} onClick={a.run} style={{
                ...act('dark', a.off), border: `1.5px solid ${VR.ink}`, background: a.any ? VR.gold : TASK_COLOR[a.task!].bg, color: a.any ? VR.ink : TASK_COLOR[a.task!].fg,
              }}>
                <GoodIcon id={TASK_ICON[a.task!]} size={18} label="" />{a.any ? 'Any · ' : 'Free '}{TASK_NAME[a.task!]} ×{a.n}
              </button>
            ))}
          </div>
        </div>
      )}
      {work && <div style={{ fontSize: 13, fontWeight: 700, color: VR.ink }}>A {TASK_NAME[work.task as TendTask] ?? work.task} task is running: finish it (Done in the bar) before starting another.</div>}
      <div style={{ fontSize: 12, fontWeight: 600, color: SHEET_SOFT, lineHeight: 1.3 }}>×N is how many actions a task gives with your upgrades; an energy bar adds one, once per task. Edit corrects your own sheet (a box without its good, farm work without a task, any good in cargo). It is not saved.</div>
    </div>
  )
}

/** The Tasks sheet's Edit switch. */
export function EditToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" data-sfx="edit" aria-pressed={on} aria-label="Edit mode" onClick={() => onChange(!on)} style={{
      appearance: 'none', flex: 'none', height: 44, padding: '0 4px', border: 0, background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
      fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 13, color: VR.ink,
    }}>
      Edit
      <i aria-hidden style={{ position: 'relative', width: 38, height: 22, borderRadius: 11, background: on ? FAMILY.farm : '#B9A88A', display: 'block', transition: 'background 160ms' }}>
        <i style={{ position: 'absolute', top: 2, left: on ? 18 : 2, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left 160ms cubic-bezier(.2,.8,.2,1)' }} />
      </i>
    </button>
  )
}

// ================================================================= Neighbor cards

const BONUS_TINT = { 1: TINT.fish, 2: TINT.social } as const

export function NeighborsBody({ play, sheet, neighbors, disabled }: { play: PlayApi; sheet: Sheet; neighbors: FarmNeighbors; disabled?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {(['left', 'right'] as const).map((side, i) => {
          const id = neighbors.hand[i]
          const card = id ? NEIGHBOR_CARD_BY_ID[id] : null
          const name = side === 'left' ? 'Left' : 'Right'
          if (!card) {
            return (
              <div key={side} style={{ minHeight: 170, borderRadius: 12, border: `2px dashed rgba(35,32,47,.4)`, display: 'grid', placeItems: 'center', padding: 10, textAlign: 'center', fontSize: 13, fontWeight: 700, color: SHEET_SOFT }}>
                {name}: given away. A new card comes next round.
              </div>
            )
          }
          const crosses = giftNeighbor(sheet, side, card.bonus).goods
          const track = side === 'left' ? LEFT_NEIGHBOR_TRACK : RIGHT_NEIGHBOR_TRACK
          return (
            <div key={side} style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
              <div style={{ flex: '1 0 auto', minHeight: 170, borderRadius: 12, background: '#fff', border: `1.5px solid ${VR.ink}`, boxShadow: `0 4px 0 ${VR.ink}`, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ ...small, color: VR.ink, height: 24, display: 'grid', placeItems: 'center', background: PAPER }}>{name} neighbor</div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, padding: '6px 4px', textAlign: 'center', fontWeight: 700, fontSize: 12, lineHeight: 1.1 }}>
                  {card.items.map((it, k) => (
                    <span key={it} style={{ display: 'contents' }}>
                      {k > 0 && <span style={{ fontWeight: 800, color: SHEET_SOFT, margin: '2px 0' }}>or</span>}
                      <GoodIcon id={it} size={36} label="" />
                      <span>{goodName(it)}</span>
                    </span>
                  ))}
                </div>
                <div style={{ height: 30, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13, background: BONUS_TINT[card.bonus], borderTop: `1.5px solid ${VR.ink}` }}>Neighbor bonus {card.bonus}</div>
              </div>
              <button type="button" data-tend={`give:${side}`} disabled={disabled || !crosses.length} onClick={() => play.giveCard(side)} style={{ ...act('dark', !!disabled || !crosses.length), width: '100%' }}>Give to {side}</button>
              <div style={{ fontSize: 12, fontWeight: 700, textAlign: 'center', lineHeight: 1.2 }}>
                {crosses.length
                  ? <>crosses {crosses.length} box{crosses.length === 1 ? '' : 'es'}: {crosses.map(goodName).join(', ')}</>
                  : `Your ${side} track is full (${track.length} of ${track.length}).`}
              </div>
            </div>
          )
        })}
      </div>
      <div style={{ fontSize: 12, fontWeight: 600, color: SHEET_SOFT, lineHeight: 1.3 }}>Gained a good a card shows? Give the card to that neighbor instead: it crosses its bonus in boxes on your own track and you gain the goods there. They collect their good next round.</div>
    </div>
  )
}

// ================================================================= A good in hand

const OPTION: Record<GoodOption['key'], { name: string; icon: string }> = {
  fence: { name: 'Fence', icon: 'fence' }, till: { name: 'Till', icon: 'hoe' }, geode: { name: 'Open geode', icon: 'geode' },
  sell: { name: 'Sell', icon: 'coin' }, cargo: { name: 'Place in cargo', icon: 'crate' }, drop: { name: 'Drop', icon: 'cross' },
}
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

function optionNote(o: GoodOption): string {
  switch (o.key) {
    case 'fence': return plural(o.n, 'square')
    case 'till': return o.n ? plural(o.n, 'square') : 'coins only'
    case 'geode': return 'roll the Geode card'
    case 'sell': return plural(o.n, 'coin')
    case 'cargo': return `${plural(o.n, 'box', 'boxes')} · goes to the Depot`
    case 'drop': return 'lost for good'
  }
}

const FARM_IDS = new Set(FARM_AREAS.map((a) => a.id))

export function GoodBody({ play, sheet, disabled, go, toShop }: { play: PlayApi; sheet: Sheet; disabled?: boolean; go: (to: GoodGo) => void; toShop: () => void }) {
  const good = play.menuGood
  if (!good) return null
  const opts = goodOptions(play, disabled, go)
  const shopLines = good === 'geode' ? 0 : openSlots(sheet, good).filter((s) => FARM_IDS.has(s.areaId)).length
  const row = (key: string, icon: string, name: string, note: string, off: boolean, run: () => void, bad = false) => (
    <button key={key} type="button" data-tend={`opt:${key}`} disabled={off} onClick={run} style={{
      appearance: 'none', minHeight: 50, borderRadius: 12, background: '#fff', border: `1.5px solid ${bad ? FAMILY.social : VR.ink}`, display: 'flex', alignItems: 'center', gap: 10,
      padding: '0 12px', cursor: off ? 'default' : 'pointer', opacity: off ? 0.42 : 1, fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 15, color: bad ? RED_TEXT : VR.ink, textAlign: 'left',
    }}>
      {!bad && <GoodIcon id={icon} size={24} label="" />}
      <span style={{ flex: 1 }}>{name}</span>
      <small style={{ fontWeight: 500, fontSize: 12, color: bad ? RED_TEXT : SHEET_SOFT, textAlign: 'right' }}>{note}</small>
    </button>
  )
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {opts.filter((o) => o.key === 'fence').map((o) => row(o.key, OPTION[o.key].icon, OPTION[o.key].name, optionNote(o), o.off, o.run))}
      {opts.filter((o) => o.key === 'till').map((o) => row(o.key, OPTION[o.key].icon, OPTION[o.key].name, optionNote(o), o.off, o.run))}
      {shopLines > 0 && row('shop', 'awning', 'Pay a box at the Shop', `${plural(shopLines, 'line')} take${shopLines === 1 ? 's' : ''} it`, !!disabled, toShop)}
      {opts.filter((o) => o.key !== 'fence' && o.key !== 'till').map((o) => row(o.key, OPTION[o.key].icon, OPTION[o.key].name, optionNote(o), o.off, o.run, o.key === 'drop'))}
    </div>
  )
}

// ================================================================= Place which good? (Edit only)

const PICK_GROUPS: Array<{ fam: Family; name: string }> = [
  { fam: 'farm', name: 'Farm' }, { fam: 'mining', name: 'Mining' }, { fam: 'fish', name: 'Fish' }, { fam: 'social', name: 'Social' }, { fam: 'badge', name: 'Badge' },
]

/** A good's shape in little ink squares. */
function Shape({ shape }: { shape: number[][] }) {
  const s = 5, g = 1
  const w = Math.max(...shape.map((r) => r.length))
  return (
    <svg width={w * (s + g) - g} height={shape.length * (s + g) - g} aria-hidden style={{ display: 'block' }}>
      {shape.flatMap((r, y) => r.map((v, x) => (v ? <rect key={`${y}_${x}`} x={x * (s + g)} y={y * (s + g)} width={s} height={s} rx={1} fill={VR.ink} /> : null)))}
    </svg>
  )
}

export function PickerBody({ play }: { play: PlayApi }) {
  const { setPlace, setPicker } = play
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {PICK_GROUPS.map(({ fam, name }) => {
        const items = TEND_ITEMS.filter((i) => i.shape && i.family === fam)
        if (!items.length) return null
        return (
          <div key={fam}>
            <div style={{ ...small, color: VR.ink, marginBottom: 6 }}>{name}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(50px, 1fr))', gap: 6 }}>
              {items.map((i) => {
                const n = i.shape!.flat().filter(Boolean).length
                return (
                  <button key={i.id} type="button" aria-label={`${i.name}, ${plural(n, 'box', 'boxes')}`} onClick={() => { setPlace({ itemId: i.id, from: -1 }); setPicker(false) }} style={{
                    appearance: 'none', height: 58, borderRadius: 10, border: 0, background: TINT[fam], cursor: 'pointer', padding: '4px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4,
                  }}>
                    <GoodIcon id={i.id} size={28} label="" />
                    <Shape shape={i.shape!} />
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
