// The final count, on every phone, before the end screen, in both sets: the table goes dark, each kind of card is
// counted in turn (a card at a time into each player's row, the totals rolling, the rows changing places as the lead
// changes), the Super-Villains last. Then the wait, and the winner. A tap skips it. Replaces design's 3.6 s count
// (round 3 §5) at the user's request, for more suspense; the pieces are design's. Each beat is at a time from the start, so a
// re-render never restarts anything.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { HeroId } from './types'
import type { VpGroup } from '../../utils/dcLogic'
import { baseId, cardOf } from '../../utils/dcLogic'
import { CardArt } from './CardArt'
import { HeroDisc } from './marks'
import { RaysLayer, Shout, mo } from './Frame'
import { fadeScene } from '../../audio/engine'
import { dcCue, sawPlay } from './sound'
import { LineBurst } from './motion/pieces'
import { color, dcWord, font, night, typeTint } from './tokens'
import { viewH } from '../../design/simulate'

export interface CountRow { id: string; name: string; hero?: string; groups: VpGroup[] }

const INTRO = 1700, GROUP = 1700, LAST_GROUP = 2600, WAIT = 2800, HOLD = 3200
/** added to a kind with a gold chip (a card that cashed in), so it can be read */
const PAID = 2200
const THUMBS = 9

export function FinalCount({ rows, winners, me, dark, tieBreak, room, onWinner, onDone }: { rows: CountRow[]; winners: string[]; me: string; dark: boolean
  /** the room: the count's sounds play only on a phone that watched this game being played */
  room?: string
  /** the count reached its winner (not skipped before it): the end screen then plays its epilogue */
  onWinner?: () => void
  /** the VP were tied at the top, and this settled it */
  tieBreak?: string
  onDone: () => void }) {
  // the kinds anyone has a card of, in the order the rows give them
  const steps = useMemo(() => {
    const ids = rows[0]?.groups.map(g => g.id) ?? []
    return ids.filter(id => rows.some(r => r.groups.find(g => g.id === id)?.cards.length))
      .map(id => ({ id, label: dcWord(rows[0].groups.find(g => g.id === id)!.label) }))
  }, [rows])
  // when each kind starts; the last, the Super-Villains, takes longest, and a kind with a card that cashed in (a gold
  // chip) stays up long enough to read it
  const times = useMemo(() => {
    let at = INTRO
    return steps.map((s, i) => {
      const from = at
      const paid = rows.some(r => r.groups.find(g => g.id === s.id)?.paid.length)
      // `beat`: the cards and the VP come in on the usual timing; the chip's extra time is a hold after them
      const beat = i === steps.length - 1 ? LAST_GROUP : GROUP
      const len = beat + (paid ? PAID : 0)
      at += len
      return { ...s, from, len, beat }
    })
  }, [steps, rows])
  const countEnd = times.length ? times[times.length - 1].from + times[times.length - 1].len : INTRO
  const winAt = countEnd + WAIT, endAt = winAt + HOLD

  const [at, setAt] = useState(0)
  const start = useRef(0)
  const done = useRef(false)
  useEffect(() => {
    start.current = Date.now()
    const iv = window.setInterval(() => setAt(Date.now() - start.current), 40)
    return () => clearInterval(iv)
  }, [])
  const sound = !!room && sawPlay(room)
  const finish = () => { if (!done.current) { done.current = true; if (sound) fadeScene(0.25); onDone() } }
  useEffect(() => { if (at >= endAt) finish() })

  // a sound for each kind counted (the Super-Villains last), a gold chip's bell, the lead changing hands, the drumroll of the
  // wait and the winner. The pack's haptics ride on these cues.
  const played = useRef(-1)
  const beat = times.filter(x => at >= x.from).length
  useEffect(() => {
    if (beat > played.current + 1) {
      played.current = beat - 1
      if (sound) dcCue(beat === times.length ? 'countVillains' : 'countGroup', { pitch: beat - 1 })
    }
  }, [beat]) // eslint-disable-line react-hooks/exhaustive-deps
  const isWin = at >= winAt
  const drummed = useRef(false)
  useEffect(() => {
    if (at >= countEnd && !isWin && !drummed.current) { drummed.current = true; if (sound) dcCue('drumroll') }
  }, [at >= countEnd && !isWin]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!isWin || !sound) return
    onWinner?.()
    fadeScene(0.15)
    dcCue(winners.includes(me) ? 'youWin' : 'theyWin')
  }, [isWin]) // eslint-disable-line react-hooks/exhaustive-deps

  const part = (from: number, len: number) => Math.max(0, Math.min(1, (at - from) / len))
  const totalOf = (r: CountRow) => times.reduce((n, x) => n + Math.round((r.groups.find(g => g.id === x.id)?.vp ?? 0) * part(x.from + x.beat * 0.45, x.beat * 0.35)), 0)
  // the running order changes only as a kind finishes counting, so rows don't jitter
  const settledOf = (r: CountRow) => times.filter(x => at >= x.from + x.beat * 0.84).reduce((n, x) => n + (r.groups.find(g => g.id === x.id)?.vp ?? 0), 0)
  const seat = useMemo(() => new Map(rows.map((r, i) => [r.id, i])), [rows])
  const order = [...rows].sort((a, b) => settledOf(b) - settledOf(a) || (isWin ? Number(winners.includes(b.id)) - Number(winners.includes(a.id)) : 0) || seat.get(a.id)! - seat.get(b.id)!)
  const topScore = Math.max(...rows.map(settledOf))
  const counted = times.some(x => at >= x.from + x.beat * 0.84)
  // a gold chip's bell as its VP arrive, and a sound when the lead changes hands
  const belled = useRef(new Set<string>())
  const leader = useRef<string | null>(null)
  const leadId = counted && !isWin && topScore > 0 ? order.filter(r => settledOf(r) === topScore).map(r => r.id).join(',') : null
  useEffect(() => {
    if (!sound) return
    for (const x of times) {
      if (at >= x.from + x.beat * 0.45 && rows.some(r => r.groups.find(g => g.id === x.id)?.paid.length) && !belled.current.has(x.id)) { belled.current.add(x.id); dcCue('countPaid') }
    }
  })
  useEffect(() => {
    if (leadId === null) return
    if (leader.current !== null && leader.current !== leadId && sound) dcCue('leadChange')
    leader.current = leadId
  }, [leadId]) // eslint-disable-line react-hooks/exhaustive-deps

  const current = [...times].reverse().find(x => at >= x.from && at < x.from + x.len)
  const waiting = at >= countEnd && !isWin
  const k = part(countEnd, WAIT)
  const n = rows.length
  // what's left of the screen after the title and the banner, shared out; a short phone or five players, thinner rows
  const H = Math.round(Math.max(52, Math.min(92, (viewH() - 236) / Math.max(1, n) - 8))), GAP = 8
  const ground = dark ? night.ground : '#1f1812'
  const edge = dark ? night.mystic : color.gold
  const winnersText = winners.length > 1 ? 'A TIE!' : winners[0] === me ? 'YOU WIN!' : `${(rows.find(r => r.id === winners[0])?.name ?? '').toUpperCase()} WINS!`

  return (
    <div role="dialog" aria-label="The final count" data-sfx="skip" onClick={finish} style={{ position: 'fixed', inset: 0, zIndex: 60, overflow: 'hidden', background: ground, color: color.card, cursor: 'pointer', boxSizing: 'border-box',
      padding: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 14px) 12px 0', display: 'flex', flexDirection: 'column' }}>
      <div aria-hidden className="dc-anim dc-fade-in" style={{ position: 'absolute', inset: 0, background: '#0b0806', opacity: 0.55, ...mo({ '--d': '500ms' }) }} />
      {isWin ? <div aria-hidden className="dc-anim dc-fade-in" style={{ position: 'absolute', inset: 0, opacity: 0.5, ...mo({ '--d': '260ms' }) }}><RaysLayer a={ground} b={edge} /></div> : null}

      {/* the title, then what's being counted, then the wait, then the winner */}
      <div style={{ position: 'relative', flex: 'none', height: 124, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, textAlign: 'center' }}>
        {isWin ? (
          <>
            <Shout key="win" size={winnersText.length > 12 ? 40 : 54} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '280ms', '--k': 3, '--ra': '-10deg', '--rb': '-3deg' })}>{winnersText}</Shout>
            {tieBreak ? <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.card }}>{tieBreak}</div> : null}
          </>
        ) : waiting ? (
          // the wait: the words grow, and the whole screen trembles harder until it breaks
          <Shout key="wait" size={34} style={{ transform: `scale(${1 + k * 0.28}) translate(${Math.sin(at / 34) * k * 3}px, ${Math.cos(at / 27) * k * 3}px)`, color: color.card }}>AND THE WINNER IS…</Shout>
        ) : current ? (
          <div key={current.id} className="dc-anim dc-slam dc-ease-snap" style={{ background: color.card, color: color.ink, border: '3px solid ' + color.ink, boxShadow: '4px 4px 0 #000', transform: 'rotate(-2deg)', padding: '4px 14px 2px', maxWidth: '100%',
            fontFamily: font.display, fontSize: current.label.length > 18 ? 24 : 32, letterSpacing: '.05em', lineHeight: 1.05, ...mo({ '--d': '200ms', '--k': 1.8 }) }}>{current.label.toUpperCase()}</div>
        ) : (
          <Shout key="title" size={40} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '240ms', '--t': '300ms', '--k': 2.2 })}>THE FINAL COUNT</Shout>
        )}
      </div>

      <div style={{ position: 'relative', flex: 'none', height: n * (H + GAP), filter: waiting ? `brightness(${1 - k * 0.3})` : undefined, transform: waiting ? `translate(${Math.sin(at / 41) * k * 2.5}px, ${Math.cos(at / 37) * k * 2.5}px)` : undefined }}>
        {rows.map((r, i) => {
          const pos = order.indexOf(r)
          const win = isWin && winners.includes(r.id)
          const total = totalOf(r)
          const lead = counted && !isWin && topScore > 0 && settledOf(r) === topScore
          const g = current ? r.groups.find(x => x.id === current.id) : undefined
          const cards = g?.cards ?? []
          const shown = cards.slice(0, THUMBS)
          // a card at a time into the row, over the first part of this kind's count
          const span = current ? current.beat * 0.42 : 1
          // (fewer cards drawn in a row that will have chips, so none go when the chips come)
          const thumbs = g?.paid.length ? shown.slice(0, Math.max(2, THUMBS - 4 * g.paid.length)) : shown
          const landed = current ? Math.ceil(part(current.from + 150, span) * thumbs.length) : 0
          const gain = g && current && at >= current.from + current.beat * 0.45 ? g.vp : null
          // the cards worth what the rest of the deck makes them, cashed in: a gold chip each, as the VP arrive
          const paid = gain !== null ? g?.paid ?? [] : []
          return (
            <div key={r.id} style={{ position: 'absolute', left: 0, right: 0, top: pos * (H + GAP), height: H, transition: 'top 420ms cubic-bezier(.65,0,.35,1)', zIndex: win ? 3 : 1 }}>
              <div className="dc-anim dc-rise dc-ease-out" style={{ height: '100%', ...mo({ '--d': '280ms', '--t': (500 + 90 * i) + 'ms', '--y': '30px' }) }}>
                <div style={{ position: 'relative', height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, padding: '4px 10px', borderRadius: 8, overflow: 'hidden',
                  border: '2px solid ' + (win ? color.gold : lead ? edge : 'rgba(246,238,219,.35)'), background: win ? '#3a2c15' : 'rgba(20,15,11,.72)',
                  boxShadow: win ? '0 0 0 2px ' + color.gold + ', 0 0 26px rgba(244,205,75,.55)' : 'none', opacity: isWin && !win ? 0.42 : 1, transform: win ? 'scale(1.03)' : 'none', transition: 'opacity .25s, transform .25s, box-shadow .25s, border-color .2s' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <HeroDisc hero={(r.hero || undefined) as HeroId | undefined} size={Math.min(30, H - 22)} />
                    <span style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 21, letterSpacing: '.03em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: win ? color.gold : color.card }}>
                      {lead ? '★ ' : ''}{r.id === me ? 'YOU' : r.name.toUpperCase()}
                    </span>
                    {/* no room for the cards on a short row: the chips' words go here */}
                    {H < 62 && !isWin ? paid.map(x => (
                      <span key={x.card} className="dc-anim dc-slam dc-ease-snap" style={{ flex: 'none', fontFamily: font.display, fontSize: 15, letterSpacing: '.03em', color: color.gold, ...mo({ '--d': '220ms', '--k': 2.2 }) }}>+{x.vp} {cardOf(x.card).name.toUpperCase()}</span>
                    )) : null}
                    {gain !== null && gain !== 0 ? (
                      <span key={current!.id} className="dc-anim dc-slam dc-ease-snap" style={{ flex: 'none', fontFamily: font.display, fontSize: 20, color: gain < 0 ? '#ff7a6b' : edge, ...mo({ '--d': '200ms', '--k': 2 }) }}>{gain > 0 ? '+' : '−'}{Math.abs(gain)}</span>
                    ) : null}
                    <span style={{ flex: 'none', minWidth: 42, textAlign: 'right', fontFamily: font.display, fontSize: 32, lineHeight: 1, color: color.gold }}>{total}</span>
                  </div>
                  {/* the cards being counted, one by one; room for them only if the row is tall enough */}
                  {H >= 62 && !isWin ? (
                    <div key={current?.id ?? 'none'} style={{ display: 'flex', alignItems: 'center', gap: 3, height: Math.min(26, H - 40), minWidth: 0 }}>
                      {thumbs.slice(0, landed).map(c => {
                        const face = cardOf(c)
                        return (
                          <span key={c} className="dc-anim dc-slam dc-ease-snap" style={{ flex: 'none', width: 22, height: '100%', position: 'relative', overflow: 'hidden', borderRadius: 3, border: '1px solid ' + color.card, background: typeTint[face.type], ...mo({ '--d': '140ms', '--k': 1.8, '--ra': '0deg' }) }}>
                            <CardArt cardId={baseId(c)} type={face.type} iconSize={14} fit style={{ position: 'absolute', inset: 0 }} />
                          </span>
                        )
                      })}
                      {cards.length > thumbs.length && landed >= thumbs.length ? <span style={{ flex: 'none', fontFamily: font.display, fontSize: 14, color: color.mutedOnInk }}>+{cards.length - thumbs.length}</span> : null}
                      {paid.map(x => {
                        const face = cardOf(x.card)
                        return (
                          <span key={x.card} className="dc-anim dc-slam dc-ease-snap" style={{ flex: '0 1 auto', minWidth: 0, height: '100%', display: 'flex', alignItems: 'center', gap: 4, padding: '0 6px 0 0', boxSizing: 'border-box', borderRadius: 4,
                            border: '1.5px solid ' + color.gold, background: '#3a2c15', boxShadow: '0 0 10px rgba(244,205,75,.45)', overflow: 'hidden', ...mo({ '--d': '220ms', '--k': 2.2, '--ra': '-4deg', '--rb': '0deg' }) }}>
                            <span style={{ flex: 'none', width: 22, height: '100%', position: 'relative', overflow: 'hidden', background: typeTint[face.type] }}>
                              <CardArt cardId={baseId(x.card)} type={face.type} iconSize={14} fit style={{ position: 'absolute', inset: 0 }} />
                            </span>
                            <span style={{ flex: 'none', fontFamily: font.display, fontSize: 15, letterSpacing: '.03em', lineHeight: 1, color: color.gold, whiteSpace: 'nowrap' }}>+{x.vp} {face.name.toUpperCase()}</span>
                            <span style={{ flex: '0 1 auto', minWidth: 0, fontFamily: font.body, fontWeight: 600, fontSize: 10.5, color: color.card, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.why}</span>
                          </span>
                        )
                      })}
                      {current && !cards.length ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.mutedOnInk }}>None</span> : null}
                    </div>
                  ) : null}
                </div>
              </div>
              {win ? <LineBurst at={{ x: 110, y: H / 2 }} n={14} r0={30} r1={120} /> : null}
            </div>
          )
        })}
      </div>

      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 14px)', textAlign: 'center', fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.mutedOnInk }}>
        {isWin ? 'Tap for the table' : 'Tap to skip'}
      </div>
    </div>
  )
}
