// The Champion hint (decision 484): a strip on the bottom bar with the Power the champion bot expects you to make this turn, your VP,
// and its top three choices, each with the Power it leads to, like a chess engine's lines. It never presses anything; the first choice is ringed on screen
// (hintAnchors.ts). Tap the Power block or the chevron to fold it to one line. Tap a choice for "Why?": the rows give way
// to that choice set against another (hintWhy.ts) and what it leads to (why.ts); a tap on it, or a new moment, goes back.
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Advice, AdviceRow } from '../../utils/dc/ml/advice'
import { viewH } from '../../design/simulate'
import { hintAnchors, hintRing, type HintPage } from './hintAnchors'
import { color, font } from './tokens'
import type { HintState } from './useChampionHints'
import { whyOf } from './hintWhy'

/** What a turn's choices lead to, a line per row (null: not to be had), asked of the worker for the moment `key`. */
export type WhyLines = (string[] | null)[]
export type WhyAsk = (advice: Advice, key: string, reply: (lines: WhyLines | null) => void) => void

const OPEN_KEY = 'pg-dc-hints-open'

/** Folded or open, shared by every screen's strip. */
let picked: boolean | null = null
const watchers = new Set<() => void>()
const watch = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f) } }

function readOpen(): boolean {
  if (picked !== null) return picked
  try {
    const v = localStorage.getItem(OPEN_KEY)
    if (v !== null) return v === '1'
  } catch { /* private window */ }
  // a short phone starts folded: the cards need the room
  return viewH() >= 740
}

function setOpen(open: boolean) {
  picked = open
  try { localStorage.setItem(OPEN_KEY, open ? '1' : '0') } catch { /* private window */ }
  watchers.forEach(f => f())
}

/** Power as one decimal: it is an average over guessed worlds. */
export const powerText = (n: number) => (Math.round(n * 10) / 10).toFixed(1)

export const percent = (p: number) => (p > 0 && p < 0.01 ? '<1%' : Math.round(p * 100) + '%')

/** A move's win change (decision 657): its chance of winning once the turn is played out from it, against the first
 *  choice's, in whole points with an arrow (▲ up, ▼ down, ± under half a point). Against the first choice and not "now":
 *  in the middle of a turn the net rates unspent Power low, so against now nearly every move reads as a big gain. */
export const winChange = (d: number) => {
  const n = Math.round(d * 100)
  return n > 0 ? '▲' + n + '%' : n < 0 ? '▼' + -n + '%' : '±0%'
}

const rowText = (r: AdviceRow) => r.label + (r.then?.length ? ', then ' + r.then.join(', ') : '')

/** What there is to say instead of choices. */
function saying(s: HintState): string | null {
  if (s.status === 'failed') return 'Hints unavailable right now'
  if (s.status === 'loading') return s.advice ? null : 'Champion warming up…'
  if (s.status === 'idle') return 'Waiting for the others…'
  if (!s.advice) return s.status === 'wait' ? 'Thinking…' : 'No advice for this one'
  return null
}

/** A choice's place, 1 to 3; the first in the colour that rings it on screen. */
function Place({ n }: { n: number }) {
  const first = n === 1
  return (
    <span aria-hidden style={{ flex: 'none', width: 15, height: 15, boxSizing: 'border-box', borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 10, lineHeight: 1,
      background: first ? color.hint : 'transparent', color: first ? color.ink : color.mutedOnInk, border: first ? 0 : '1px solid rgba(246,238,219,.35)' }}>{n}</span>
  )
}

/** The ring on where the first choice is made, on this page; nothing until the advice is this moment's. */
export function HintRing({ state, page }: { state: HintState; page: HintPage }) {
  const first = state.status === 'ready' ? state.advice?.rows[0] : undefined
  const css = first ? hintRing([...new Set(first.spots.flatMap(s => hintAnchors(s, page)))], color.hint) : ''
  return css ? <style>{css}</style> : null
}

/** `why`: asks what a turn's choices lead to (the game screen's, built on the room). `whyFixed`: the lab's, a row
 *  already open with its lines given. */
export function ChampionHint({ state, why, whyFixed }: { state: HintState; why?: WhyAsk; whyFixed?: { row: number; lines: WhyLines } }) {
  const open = useSyncExternalStore(watch, readOpen)
  const toggle = () => setOpen(!open)
  // the row asked about, for the moment it was asked in; and the lines that came for that moment
  const [asked, setAsked] = useState<{ row: number; key: string | undefined } | null>(whyFixed ? { row: whyFixed.row, key: state.key } : null)
  const [lines, setLines] = useState<{ key: string; lines: WhyLines } | null>(null)
  // a new moment: back to the rows
  useEffect(() => { if (!whyFixed) setAsked(x => (x && x.key !== state.key ? null : x)) }, [state.key, whyFixed])
  const a = state.advice
  const say = saying(state)
  const stale = state.status !== 'ready'
  const rows = a?.rows ?? []
  const first = rows[0]
  const tag = a?.forced ? 'ONLY MOVE' : null
  // after trying the turn out it prefers another than its first look did: that look's percentages would argue with it
  const best = a?.thought === 'switched' || !!a?.ruled
  // a turn's choices are shown with the Power each leads to; a question's with the net's percent
  const turn = rows.some(r => r.move.kind === 'move')
  const predicted = a?.power !== undefined
  const powerNum = predicted ? powerText(a!.power!) : a?.made !== undefined ? String(a.made) : '–'
  const vpNum = a?.vp !== undefined ? String(a.vp) : '–'
  // the first choice's chance of winning once its turn is played out, and each other choice's change against it
  const lead = turn ? rows[0]?.win : undefined
  const change = (r: AdviceRow) => (lead !== undefined && r.win !== undefined ? r.win - lead : null)
  const winSay = (r: AdviceRow, i: number) => (i === 0 ? (lead !== undefined ? `, ${percent(lead)} to win after this turn` : '')
    : change(r) === null ? '' : Math.round(change(r)! * 100) === 0 ? ', as likely to win as the first'
    : `, ${Math.abs(Math.round(change(r)! * 100))} points ${change(r)! < 0 ? 'less' : 'more'} likely to win than the first`)
  const valueOf = (r: AdviceRow) => (turn ? (r.power !== undefined ? powerText(r.power) : '–') : percent(r.p))
  const label = `Champion hint. ${a ? `${predicted ? 'Power expected this turn' : 'Power so far'} ${powerNum}, ${vpNum} VP. ` : ''}${say ?? rows.map((r, i) => `${i + 1}: ${rowText(r)}, ${turn ? `the Champion picks it ${percent(r.p)}${r.power !== undefined ? `, ${powerText(r.power)} Power` : ''}${winSay(r, i)}` : percent(r.p)}${best && !i ? (a?.ruled ? ', best' : ', best after looking ahead') : ''}`).join('. ')}`

  const whyRow = asked && asked.key === state.key && !stale ? asked.row : null
  const w = whyRow !== null ? whyOf(a, whyRow) : null
  const ask = (i: number) => {
    if (!a || !whyOf(a, i)) return
    setAsked({ row: i, key: state.key })
    if (turn && why && state.key && lines?.key !== state.key) {
      const key = state.key
      why(a, key, got => { if (got) setLines({ key, lines: got }) })
    }
  }
  // what a row leads to: the worker's for a turn, the net's own next picks for a question's first row
  const then = (i: number): string[] | null | undefined => {
    if (whyFixed) return whyFixed.lines[i] ?? null
    if (!turn) return rows[i]?.then ?? null
    return lines && lines.key === state.key ? lines.lines[i] : undefined
  }
  const thenText = (i: number): string | null => {
    const t = then(i)
    if (t === undefined) return '…'
    if (t === null) return null
    const r = rows[i]?.move
    if (!t.length) return r?.kind === 'move' && r.move.kind === 'end' ? 'and the turn ends' : null
    return 'then ' + t.join(', ')
  }

  const line = (r: AdviceRow, i: number, h: number) => (
    <span key={i + r.label} style={{ display: 'flex', alignItems: 'center', gap: 6, height: h, minWidth: 0, color: i ? color.mutedOnInk : color.card }}>
      <Place n={i + 1} />
      <span style={{ flex: '1 1 0', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: font.body, fontWeight: i ? 600 : 700, fontSize: i ? 12 : 13.5 }}>{rowText(r)}</span>
      {!i && tag ? <span style={{ flex: 'none', border: '1px solid ' + color.hint, color: color.hint, borderRadius: 3, padding: '0 4px', fontFamily: font.body, fontWeight: 700, fontSize: 8.5, letterSpacing: '.06em', lineHeight: '13px' }}>{tag}</span> : null}
      {/* the play-order search hasn't had its say yet */}
      {!i && a?.thought === 'pending' ? <span aria-hidden style={{ flex: 'none', color: color.hint, fontFamily: font.body, fontWeight: 700, fontSize: 13, letterSpacing: '.08em' }}>···</span> : null}
      {best && !i ? <span style={{ flex: 'none', border: '1px solid ' + color.hint, color: color.hint, borderRadius: 3, padding: '0 4px', fontFamily: font.body, fontWeight: 700, fontSize: 8.5, letterSpacing: '.06em', lineHeight: '13px' }}>BEST</span> : null}
      {/* a turn's choices: how often the Champion would make it (its pick odds), beside the Power it leads to */}
      {turn && !a?.forced ? <span style={{ flex: 'none', minWidth: 28, textAlign: 'right', color: i ? color.mutedOnInk : color.hint, fontFamily: font.body, fontWeight: 700, fontSize: i ? 10.5 : 11.5 }}>{percent(r.p)}</span> : null}
      {/* the win chance it sees: the first choice's after the turn, then each other's change against it, up in the hint's
          blue, down muted (decision 657) */}
      {lead !== undefined && !a?.forced ? <span title={i ? 'Win chance against the first choice' : 'Win chance after this turn'} style={{ flex: 'none', minWidth: 38, textAlign: 'right', whiteSpace: 'nowrap', color: i ? (change(r) !== null && change(r)! >= 0.005 ? color.hint : color.mutedOnInk) : color.hint, fontFamily: font.body, fontWeight: 700, fontSize: i ? 10 : 11, letterSpacing: '-.01em' }}>
        {i ? (change(r) !== null ? winChange(change(r)!) : '–') : <><span style={{ fontSize: 8, letterSpacing: '.06em', opacity: 0.85 }}>WIN </span>{percent(lead)}</>}
      </span> : null}
      {a?.forced && !turn ? null : <span style={{ flex: 'none', minWidth: 32, textAlign: 'right', fontFamily: font.display, fontSize: i ? 13 : 15, letterSpacing: '.03em' }}>{valueOf(r)}</span>}
    </span>
  )

  const strip: React.CSSProperties = { width: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 10, padding: '0 8px 0 12px', background: color.ink, color: color.card,
    border: 0, borderTop: '2.5px solid ' + color.hint, borderRadius: 0, textAlign: 'left', overflow: 'hidden' }
  const bare: React.CSSProperties = { background: 'transparent', border: 0, padding: 0, margin: 0, color: 'inherit', textAlign: 'left', cursor: 'pointer', font: 'inherit' }
  const cut: React.CSSProperties = { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }

  if (open) {
    const t = whyRow !== null ? thenText(whyRow) : null
    return (
      <div data-hint="champion" role="group" aria-label={label} style={{ ...strip, height: 66 }}>
        <button type="button" onClick={toggle} aria-expanded aria-label="Fold the Champion hint" style={{ ...bare, flex: 'none', width: 78, alignSelf: 'stretch', display: 'flex', alignItems: 'center' }}>
          <span style={{ flex: 'none', width: 78, display: 'flex', flexDirection: 'column', gap: 3 }}>
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9, letterSpacing: '.08em', color: color.mutedOnInk, whiteSpace: 'nowrap' }}>{predicted || !a ? 'POWER' : 'POWER NOW'}</span>
            <span style={{ fontFamily: font.display, fontSize: 28, letterSpacing: '.03em', lineHeight: 0.95 }}>{powerNum}</span>
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.06em', color: color.mutedOnInk, whiteSpace: 'nowrap' }}>{vpNum} VP</span>
          </span>
        </button>
        {w && whyRow !== null ? (
          // "Why?": the choice against another, then what it leads to; a tap goes back to the choices
          <button type="button" data-hint-why={whyRow} onClick={() => setAsked(null)}
            aria-label={`Why ${w.lead.label}: ${w.lead.value}, against ${w.vs.first ? 'the first choice, ' : ''}${w.vs.label} ${w.vs.value}, ${w.gap}${t && t !== '…' ? '. ' + t : ''}. Tap for the choices`}
            style={{ ...bare, flex: '1 1 0', minWidth: 0, alignSelf: 'stretch', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 1 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, height: 19, minWidth: 0 }}>
              <Place n={whyRow + 1} />
              <span style={{ ...cut, flex: '0 1 auto', fontFamily: font.body, fontWeight: 700, fontSize: 13.5 }}>{w.lead.label}</span>
              <span style={{ flex: 'none', fontFamily: font.display, fontSize: 15, letterSpacing: '.03em' }}>· {w.lead.value}</span>
            </span>
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 5, height: 17, minWidth: 0, color: color.mutedOnInk, fontFamily: font.body, fontWeight: 600, fontSize: 12 }}>
              <span style={{ ...cut, flex: '0 1 auto' }}>vs {w.vs.first ? 'first choice, ' : ''}{w.vs.label} {w.vs.value}</span>
              <span style={{ flex: 'none', fontWeight: 700, color: color.card }}>· {w.gap}</span>
            </span>
            {t ? <span style={{ ...cut, display: 'block', height: 17, color: color.hint, fontFamily: font.body, fontWeight: 700, fontSize: 12 }}>{t}</span> : null}
          </button>
        ) : (
          <span style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', opacity: stale && !say ? 0.45 : 1 }}>
            {say ? <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.mutedOnInk }}>{say}</span> : rows.map((r, i) => {
              const can = !stale && !!whyOf(a, i)
              return (
                <button key={i + r.label} type="button" data-hint-row={i} disabled={!can} onClick={() => ask(i)} aria-label={`${i + 1}: ${rowText(r)}${can ? '. Tap for why' : ''}`}
                  style={{ ...bare, display: 'block', width: '100%', cursor: can ? 'pointer' : 'default' }}>{line(r, i, 19)}</button>
              )
            })}
          </span>
        )}
        <button type="button" tabIndex={-1} aria-hidden onClick={toggle} style={{ ...bare, flex: 'none', width: 22, alignSelf: 'stretch', marginRight: -8, textAlign: 'center', fontSize: 11, color: color.mutedOnInk }}>▾</button>
      </div>
    )
  }

  return (
    <button type="button" data-hint="champion" onClick={toggle} aria-expanded={false} aria-label={label} style={{ ...strip, height: 34, cursor: 'pointer' }}>
      <span style={{ flex: 'none', fontFamily: font.display, fontSize: 18, letterSpacing: '.03em', lineHeight: 1 }}>{powerNum}</span>
      <span aria-hidden style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.06em', color: color.mutedOnInk, whiteSpace: 'nowrap' }}>PWR · {vpNum} VP</span>
      <span style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', opacity: stale && !say ? 0.45 : 1 }}>
        {say || !first ? <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, color: color.mutedOnInk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{say}</span> : line(first, 0, 22)}
      </span>
      <span aria-hidden style={{ flex: 'none', width: 14, textAlign: 'center', fontSize: 11, color: color.mutedOnInk }}>▴</span>
    </button>
  )
}
