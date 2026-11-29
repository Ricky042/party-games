// The Champion hint (decision 484): a strip on the bottom bar with your win chance as the champion bot guesses it and
// its top three choices, like a chess engine's lines. It never presses anything; the first choice is ringed on screen
// (hintAnchors.ts). Tap it to fold it to one line.
import { useSyncExternalStore } from 'react'
import type { Advice, AdviceRow } from '../../utils/dc/ml/advice'
import { viewH } from '../../design/simulate'
import { hintAnchors, hintRing, type HintPage } from './hintAnchors'
import { color, font } from './tokens'
import type { HintState } from './useChampionHints'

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

export const percent = (p: number) => (p > 0 && p < 0.01 ? '<1%' : Math.round(p * 100) + '%')

const rowText = (r: AdviceRow) => r.label + (r.then?.length ? ', then ' + r.then.join(', ') : '')

/** What there is to say instead of choices. */
function saying(s: HintState): string | null {
  if (s.status === 'failed') return 'Hints unavailable right now'
  if (s.status === 'loading') return s.advice ? null : 'Champion warming up…'
  if (s.status === 'idle') return 'Waiting for the others…'
  if (!s.advice) return s.status === 'wait' ? 'Thinking…' : 'No advice for this one'
  return null
}

function WinBar({ advice, width }: { advice: Advice | null; width: number | string }) {
  return (
    <span aria-hidden style={{ position: 'relative', display: 'block', width, height: 7, borderRadius: 4, background: 'rgba(246,238,219,.2)', overflow: 'hidden' }}>
      {advice ? <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: Math.round(advice.win * 100) + '%', background: color.hint, transition: 'width .3s ease-out' }} /> : null}
      {/* an even share of this table */}
      {advice ? <span style={{ position: 'absolute', top: 0, bottom: 0, width: 2, left: `calc(${Math.round(advice.even * 100)}% - 1px)`, background: color.card }} /> : null}
    </span>
  )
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

export function ChampionHint({ state }: { state: HintState }) {
  const open = useSyncExternalStore(watch, readOpen)
  const toggle = () => setOpen(!open)
  const a = state.advice
  const say = saying(state)
  const stale = state.status !== 'ready'
  const rows = a?.rows ?? []
  const first = rows[0]
  const tag = a?.forced ? 'ONLY MOVE' : null
  // after trying the turn out it prefers another than its first look did: that look's percentages would argue with it
  const best = a?.thought === 'switched' || !!a?.ruled
  const chance = a ? percent(a.win) : '–'
  const label = `Champion hint. ${a ? `Win chance ${chance}. ` : ''}${say ?? rows.map((r, i) => `${i + 1}: ${rowText(r)}, ${best && !i ? (a?.ruled ? 'best' : 'best after looking ahead') : percent(r.p)}`).join('. ')}`

  const line = (r: AdviceRow, i: number, h: number) => (
    <span key={i + r.label} style={{ display: 'flex', alignItems: 'center', gap: 6, height: h, minWidth: 0, color: i ? color.mutedOnInk : color.card }}>
      <Place n={i + 1} />
      <span style={{ flex: '1 1 0', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: font.body, fontWeight: i ? 600 : 700, fontSize: i ? 12 : 13.5 }}>{rowText(r)}</span>
      {!i && tag ? <span style={{ flex: 'none', border: '1px solid ' + color.hint, color: color.hint, borderRadius: 3, padding: '0 4px', fontFamily: font.body, fontWeight: 700, fontSize: 8.5, letterSpacing: '.06em', lineHeight: '13px' }}>{tag}</span> : null}
      {/* the play-order search hasn't had its say yet */}
      {!i && a?.thought === 'pending' ? <span aria-hidden style={{ flex: 'none', color: color.hint, fontFamily: font.body, fontWeight: 700, fontSize: 13, letterSpacing: '.08em' }}>···</span> : null}
      {a?.forced ? null : <span style={{ flex: 'none', minWidth: 32, textAlign: 'right', fontFamily: font.display, fontSize: i ? 13 : 15, letterSpacing: '.03em', ...(best && !i ? { color: color.hint } : {}) }}>{best && !i ? 'BEST' : percent(r.p)}</span>}
    </span>
  )

  return (
    <button type="button" data-hint="champion" onClick={toggle} aria-expanded={open} aria-label={label}
      style={{ width: '100%', boxSizing: 'border-box', height: open ? 66 : 34, display: 'flex', alignItems: 'center', gap: 10, padding: '0 8px 0 12px', background: color.ink, color: color.card,
        border: 0, borderTop: '2.5px solid ' + color.hint, borderRadius: 0, textAlign: 'left', cursor: 'pointer', overflow: 'hidden' }}>
      {open ? (
        <>
          <span style={{ flex: 'none', width: 78, display: 'flex', flexDirection: 'column', gap: 3 }}>
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9, letterSpacing: '.08em', color: color.mutedOnInk, whiteSpace: 'nowrap' }}>WIN CHANCE</span>
            <span style={{ fontFamily: font.display, fontSize: 28, letterSpacing: '.03em', lineHeight: 0.95 }}>{chance}</span>
            <WinBar advice={a} width="100%" />
          </span>
          <span style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', opacity: stale && !say ? 0.45 : 1 }}>
            {say ? <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.mutedOnInk }}>{say}</span> : rows.map((r, i) => line(r, i, 19))}
          </span>
        </>
      ) : (
        <>
          <span style={{ flex: 'none', fontFamily: font.display, fontSize: 18, letterSpacing: '.03em', lineHeight: 1 }}>{chance}</span>
          <WinBar advice={a} width={44} />
          <span style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', opacity: stale && !say ? 0.45 : 1 }}>
            {say || !first ? <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, color: color.mutedOnInk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{say}</span> : line(first, 0, 22)}
          </span>
        </>
      )}
      <span aria-hidden style={{ flex: 'none', width: 14, textAlign: 'center', fontSize: 11, color: color.mutedOnInk }}>{open ? '▾' : '▴'}</span>
    </button>
  )
}
