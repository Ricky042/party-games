// Duel for Middle-earth, round 2: the other player's move told in a popup (PP1, M38) and catching up after being away
// (CU1, M41), final_A/lotr/v2/frames-table.js. Both say what a move did from the engine's events.
import { useEffect, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import type { LotrEvent, LotrState, Region } from '../../types/lotr'
import { CARDS, LANDMARKS, REGION_NAMES } from '../../data/lotrCards'
import { CardFace, EMB, INK, MUT, Tok } from './Card'
import { Mark, REGION_MARK } from './Parts'
import { LandmarkScene } from './art'
import { Cap } from './ChoicesV2'
import { Foot, Head, Lead, Panel } from './Sheet'
import { Icon } from './icons'
import { an } from './motion'
import type { Box } from './motion'
import { RACE_NAME, cardTitle } from './view'
import type { Frame } from './frame'

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export interface MoveSummary {
  by: string
  card?: string
  landmark?: string
  /** "2 Units to Mordor" */
  title: string
  /** "Priya paid 1 coin. Mordor now holds 6 of Priya's Units." */
  line: string
  /** the Region it acted on, and whose it is now */
  region?: { r: Region; whose: string }
}

/** What one move did, from its events (`evs`: the take or Landmark and everything after it, up to the next move). */
export function summarize(evs: LotrEvent[], post: LotrState, me: string): MoveSummary | null {
  const head = evs.find(e => e.kind === 'take' || e.kind === 'landmark') as Extract<LotrEvent, { kind: 'take' | 'landmark' }> | undefined
  if (!head) return null
  const by = head.by
  const p = post.players[by]
  const name = p?.name ?? ''
  const paid = head.paid
  const paidLine = paid ? `${name} paid ${plural(paid, 'coin')}.` : ''
  const units = evs.filter(e => e.kind === 'units' && e.by === by) as Extract<LotrEvent, { kind: 'units' }>[]
  const quest = evs.filter(e => e.kind === 'quest' && e.by === by) as Extract<LotrEvent, { kind: 'quest' }>[]
  const coins = evs.filter(e => e.kind === 'coins' && e.by === by).reduce((n, e) => n + (e as Extract<LotrEvent, { kind: 'coins' }>).amount, 0)
  const map = evs.filter(e => ['units', 'move', 'removeUnit', 'removeFortress', 'fortress', 'landmark'].includes(e.kind)).length
  const whose = (r: Region) => {
    const u = post.units[r] ?? {}
    const holders = post.seatOrder.filter(id => (u[id] ?? 0) > 0 || post.fortresses[r].includes(id))
    return holders.length ? holders.map(id => (id === me ? 'yours' : `${post.players[id]?.name}'s`)).join(' and ') : 'empty'
  }
  const holds = (r: Region) => post.units[r]?.[by] ?? 0
  if (head.kind === 'landmark') {
    const lm = LANDMARKS[head.id]
    return { by, landmark: head.id, title: `${name} built ${lm.name}`, line: `${paidLine} A fortress in ${REGION_NAMES[lm.region]}.`.trim(), region: { r: lm.region, whose: whose(lm.region) } }
  }
  const c = CARDS[head.cardId]
  if (head.what === 'discard') return { by, card: c.id, title: `${name} discarded a card`, line: `+${plural(coins, 'coin')}.` }
  switch (c.colour) {
    case 'red': {
      const u = units[0]
      // the Region isn't chosen yet: the popup waits for nobody, and the map sheet tells where it went
      if (!u) return { by, card: c.id, title: cardTitle(c), line: `${paidLine} Choosing ${(c.regions ?? []).map(r => REGION_NAMES[r]).join(' or ')}.`.trim() }
      const fought = units.reduce((n, e) => n + e.fought, 0)
      return { by, card: c.id, title: `${plural(u.amount, 'Unit')} to ${REGION_NAMES[u.region]}`,
        line: `${paidLine} ${fought ? `They fought ${fought} of yours. ` : ''}${REGION_NAMES[u.region]} now holds ${holds(u.region)} of ${name}'s Unit${holds(u.region) === 1 ? '' : 's'}.`.trim(),
        region: { r: u.region, whose: whose(u.region) } }
    }
    case 'blue': {
      const steps = quest.reduce((n, e) => n + e.to - e.from, 0)
      const sauron = p?.side === 'sauron'
      const fel = post.seatOrder.find(id => post.players[id]?.side === 'fellowship')
      const sau = post.seatOrder.find(id => post.players[id]?.side === 'sauron')
      const gap = 14 - (sau ? post.players[sau].quest : 0)
      return { by, card: c.id, title: plural(c.rings ?? steps, 'ring'),
        line: `${paidLine} ${sauron ? `The Nazgûl close ${plural(steps, 'step')}: ${gap} apart.` : `Frodo and Sam walk ${plural(steps, 'step')}: ${14 - (fel ? post.players[fel].quest : 0)} to Mount Doom.`}`.trim() }
    }
    case 'green': return { by, card: c.id, title: RACE_NAME[c.race ?? 'elves'], line: `${paidLine} A ${RACE_NAME[c.race ?? 'elves']} symbol.`.trim() }
    case 'yellow': return { by, card: c.id, title: plural(coins || (c.gain ?? 0), 'coin'), line: paidLine || 'Free.' }
    case 'grey': return { by, card: c.id, title: cardTitle(c), line: `${paidLine} A new skill every turn.`.trim() }
    case 'purple': return { by, card: c.id, title: '3 maneuvers', line: `${paidLine} ${map ? 'Played out on the map.' : ''}`.trim() || 'Three maneuvers.' }
  }
  return { by, card: c.id, title: cardTitle(c), line: paidLine }
}

/**
 * PP1 (M38): the move over the dimmed table; its timer bar empties (2600 linear at 300); a tap closes it. The card flies
 * up out of its slot into the window (`from`, as a read's does) and leaves it for where it goes (BeatsV2's take):
 * while `closing` the window fades without it.
 */
export function PopupV2({ F, st, s, ms, from, closing, onClose }: { F: Frame; st: LotrState; s: MoveSummary; ms: number; from?: Box | null; closing?: boolean; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), dim = useRef<HTMLDivElement>(null)
  const W = F.W, cw = F.c ? 96 : F.big ? 132 : 120, chh = Math.round(cw * 1.42), pw = W - 32, ph = chh + (F.c ? 96 : 112), py = Math.round(F.H * (F.c ? 0.2 : 0.24))
  const p = st.players[s.by]
  const cx = 16 + 16, cy = py + 60
  useLayoutEffect(() => {
    an(dim.current, [{ opacity: 0 }, { opacity: 1 }], 200, 0, 'linear')
    an(box.current, [{ transform: 'scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260, 0, 'settle')
    an(card.current, from
      ? [{ transform: `translate(${from.x - cx}px,${from.y - cy}px) scale(${from.w / cw},${from.h / chh})` }, { transform: 'none' }]
      : [{ transform: 'translateX(-40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], from ? 420 : 320, from ? 0 : 80, 'settle')
    an(bar.current, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], ms - 300, 300, 'linear')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!closing) return
    an(dim.current, [{ opacity: 1 }, { opacity: 0 }], 200, 0, 'linear')
    an(box.current, [{ opacity: 1 }, { opacity: 0 }], 200, 0, 'linear')
  }, [closing])
  const c = s.card ? CARDS[s.card] : null
  return (
    <div className="abs" style={{ inset: 0, zIndex: 35, pointerEvents: closing ? 'none' : undefined }} onClick={onClose} role="status" aria-label={`${p?.name} played. ${s.title}. ${s.line}`}>
      <div ref={dim} className="abs" style={{ inset: 0, background: 'rgba(8,9,15,.55)' }} />
      <div ref={box} className="abs" style={{ left: 16, top: py, width: pw, height: ph, borderRadius: 14, background: '#1A1A1E', boxShadow: `0 0 0 1.5px ${EMB},0 20px 60px rgba(0,0,0,.6)` }}>
        <div className="abs" style={{ left: 16, top: 16, width: pw - 32, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Tok side={p?.side ?? 'sauron'} s={28} /><span style={{ font: "700 16px 'Work Sans'" }}>{p?.name} {s.landmark ? 'built' : s.title.endsWith('discarded a card') ? 'discarded' : 'played'}</span>
          <span style={{ marginLeft: 'auto', font: "500 13px 'Work Sans'", color: MUT }}>Tap to close</span>
        </div>
        <div className="abs" style={{ left: 16 + cw + 16, top: 64, width: pw - cw - 48, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="disp" style={{ fontSize: F.c ? 22 : 26, lineHeight: 1.1 }}>{s.landmark ? LANDMARKS[s.landmark].name : s.title}</div>
          <div style={{ font: "500 14px/20px 'Work Sans'", color: MUT }}>{s.line}</div>
          {s.region && <div style={{ display: 'flex', alignItems: 'center', gap: 6, font: "600 13px 'Work Sans'", color: INK }}><Mark name={REGION_MARK[s.region.r]} size={16} color={EMB} />{REGION_NAMES[s.region.r]} · {s.region.whose[0].toUpperCase() + s.region.whose.slice(1)}</div>}
        </div>
        <div className="abs" style={{ left: 0, top: ph - 6, width: pw, height: 4, borderRadius: 2, background: 'rgba(243,238,228,.12)', overflow: 'hidden' }}>
          <div ref={bar} style={{ width: '100%', height: 4, borderRadius: 2, background: EMB, transformOrigin: '0 50%' }} />
        </div>
      </div>
      <div ref={card} data-popup-card className="abs" style={{ left: cx, top: cy, width: cw, height: chh, transformOrigin: '0 0', visibility: closing ? 'hidden' : undefined }}>
        {c ? <CardFace c={c} x={0} y={0} w={cw} h={chh} wh="auto" ph={Math.round(Math.min(cw * 0.26, 28))} />
          : s.landmark ? <div className="tile" style={{ left: 0, top: 0, width: cw, height: chh * 0.72 }}><div className="tw"><LandmarkScene id={s.landmark} /></div><div className="tn"><Mark name="parts/landmark" size={14} />{LANDMARKS[s.landmark].name}</div></div> : null}
      </div>
    </div>
  )
}

/** CU1 (M41): the moves made while you were away, then Watch (replayed at 2.5×) or Show the table. */
export function CatchUpV2({ F, st, them, rows, watchMs, onWatch, onShow }: {
  F: Frame; st: LotrState; them: string; rows: MoveSummary[]; watchMs: number | null; onWatch: () => void; onShow: () => void
}) {
  const top = F.c ? 150 : Math.round(F.H * 0.3)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    [...(list.current?.children ?? [])].forEach((el, i) => an(el, [{ transform: 'translateY(6px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220, 160 + i * 70, 'settle'))
  }, [])
  const shown = rows.slice(0, F.c ? 4 : 5)
  const name = st.players[them]?.name ?? ''
  const icon = (s: MoveSummary): ReactNode => s.card ? <Cap id={s.card} /> : <span style={{ color: INK, display: 'flex' }}><Icon name="lm" /></span>
  return (
    <>
      <Panel F={F} top={top} style={{ animation: 'lotr-rise 320ms cubic-bezier(.2,.8,.2,1) both' }}>
        <div style={{ position: 'absolute', left: 16, right: 16, top: 24 }}>
          <Head F={F} lead={<Lead><Tok side={st.players[them]?.side ?? 'sauron'} s={26} /></Lead>} title="While you were away"
            sub={`${plural(rows.length, `move by ${name}`, `moves by ${name}`)} · now ${st.turn === them ? `${name}'s turn` : 'your turn'}`} />
        </div>
        <div ref={list} style={{ position: 'absolute', left: 16, right: 16, top: 84 }}>
          {shown.map((s, i) => (
            <div key={i} className="rowx" style={{ gridTemplateColumns: '36px minmax(0,1fr)', alignItems: 'center' }}>
              <span>{icon(s)}</span><span><b style={{ color: INK }}>{s.title}</b>{s.line ? ` · ${s.line}` : ''}</span>
            </div>
          ))}
          {rows.length > shown.length && <div style={{ font: "500 13px/18px 'Work Sans'", color: MUT, paddingTop: 6 }}>and {rows.length - shown.length} more</div>}
        </div>
      </Panel>
      <Foot F={F}>
        {watchMs != null && <button className="bt s" onClick={onWatch}><Icon name="turn" />Watch · {Math.max(1, Math.round(watchMs / 1000))} s</button>}
        <button className="bt p" onClick={onShow}>Show the table</button>
      </Foot>
    </>
  )
}
