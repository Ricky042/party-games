// Duel for Middle-earth, round 2: the reads (R1 a card, R2 a Landmark, R3 an Alliance token) and the menu (MN1),
// final_A/lotr/v2/frames-other.js and frames-table.js.
import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { EASE, an } from './motion'
import type { Box } from './motion'
import type { ReadPhase } from './Sheet'
import type { Card, LotrState } from '../../types/lotr'
import { cardPrice, discardValue } from '../../utils/lotrLogic'
import { AMB, CardFace, INK, MUT, Tok, chainMark } from './Card'
import { Coin, Mark, SKILL_MARK } from './Parts'
import { CHAIN_NAME, cardEffect, cardKind, cardTitle, costSentence } from './view'
import { Head, Panel, ReadSheet, Rows } from './Sheet'
import { tuckPath } from './TableV2'
import type { Cover } from './TableV2'
import type { Frame } from './frame'
import { Icon } from './icons'
import { useWatch } from '../../design/roomCodeContext'
import { watchLabel } from '../WatchChip'
import { SoundSettingsRows } from '../SoundSettingsRows'
import type { MixRow, SoundSkin } from '../SoundSettingsRows'

/** R1: the card, as large as the space over its rules allows; Play and Discard when it can be taken. */
export function CardReadV2({ F, st, me, c, canTake, reveals, sending, onPlay, onDiscard, onClose, onClosed, from, phase = 'open', small, covers }: {
  F: Frame; st: LotrState; me: string; c: Card; canTake: boolean; reveals: number; sending?: boolean
  onPlay?: () => void; onDiscard?: () => void; onClose: () => void
  /** its flight back has finished (the table's card takes over then, not on a timer: a phone may start it late) */
  onClosed?: () => void
  /** the card's slot on the table: it lifts out of it (M23) and flies back on close (M24) */
  from?: Box | null; phase?: ReadPhase
  /** the card as the table draws it, at the slot's size: on the way back the read's face gives way to it */
  small?: ReactNode
  /** a card going back under others in the tree: the minis over its slot */
  covers?: Cover[]
}) {
  const card = useRef<HTMLDivElement | null>(null)
  const smallEl = useRef<HTMLDivElement | null>(null)
  const smallWindow = useRef<HTMLDivElement | null>(null)
  const placed = useRef<Box | null>(null)
  const toSlot = (to: Box, k = 1) => (from ? `translate(${from.x - to.x}px,${from.y - to.y}px) scale(${(from.w / to.w) * k},${(from.h / to.h) * k})` : 'none')
  // M23: the card travels from its slot to the read position and grows (420 settle), as soon as it is placed
  const mountCard = (el: HTMLDivElement | null) => {
    card.current = el
    const to = placed.current
    if (!el || !to || !from || el.dataset.entered) return
    el.dataset.entered = '1'
    an(el, [{ transform: toSlot(to), transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], 420, 0, 'settle')
  }
  // M24: it travels back to its slot and shrinks to its size (540 settle at 60), coming to rest exactly on it: no
  // 1.03 landing (the user's call, 2026-10-28: grown from its top left corner it showed a strip on the right, then
  // snapped). On the way the read's face crossfades into the table's (laid out differently), which travels with it.
  // Played or discarded, it stays where it is until the beat's flight takes its place.
  useLayoutEffect(() => {
    const el = card.current, to = placed.current
    if (!el || !to) return
    const flights: (Animation | null)[] = []
    if (phase === 'closing' && from && small && covers?.length) {
      // Back into the tree (the user's call): the whole card flies up, shrinking to its mini (420), to rest clear above
      // the minis over it, so it doesn't slow down in front of them. It falls (70) until it touches their top edge, then
      // slides in (200). While it's clear above them, the window it travels in closes to their top edge and stays still,
      // so it can't show over them: a cut animated beside the transform runs on another thread, and on a phone lags it
      const se = smallEl.current
      const lift = Math.max(0, from.h - Math.min(...covers.map(c => c.y)))
      const CLEAR = 20, TOTAL = 690
      const at = 420 / TOTAL, touch = 490 / TOTAL
      const origin = { transformOrigin: '0 0' }
      const above = (up: number) => `translate(${from.x - to.x}px,${from.y - up - to.y}px) scale(${from.w / to.w},${from.h / to.h})`
      const big = `translate(${to.x - from.x}px,${to.y - from.y}px) scale(${to.w / from.w},${to.h / from.h})`
      flights.push(an(el, [{ transform: 'none', easing: EASE.slide, ...origin }, { transform: above(lift + CLEAR), easing: EASE.in, offset: at, ...origin },
        { transform: above(lift), easing: EASE.settle, offset: touch, ...origin }, { transform: toSlot(to), ...origin }], TOTAL, 60, 'linear'))
      flights.push(an(el, [{ opacity: 1 }, { opacity: 1, offset: at * 0.55 }, { opacity: 0, offset: at * 0.85 }, { opacity: 0 }], TOTAL, 60, 'linear'))
      if (se) {
        flights.push(an(se, [{ transform: big, easing: EASE.slide, ...origin }, { transform: `translateY(${-lift - CLEAR}px)`, easing: EASE.in, offset: at, ...origin },
          { transform: `translateY(${-lift}px)`, easing: EASE.settle, offset: touch, ...origin }, { transform: 'none', ...origin }], TOTAL, 60, 'linear'))
        flights.push(an(se, [{ opacity: 0 }, { opacity: 0, offset: at * 0.5 }, { opacity: 1, offset: at * 0.8 }, { opacity: 1 }], TOTAL, 60, 'linear'))
        const shut = (at + touch) / 2, cut = tuckPath(covers, from.w, from.h, lift + CLEAR)
        flights.push(an(smallWindow.current, [{ clipPath: 'none' }, { clipPath: 'none', offset: shut }, { clipPath: cut, offset: shut }, { clipPath: cut }], TOTAL, 60, 'linear'))
      }
    } else if (phase === 'closing' && from) {
      flights.push(an(el, [{ transform: 'none', transformOrigin: '0 0' }, { transform: toSlot(to), transformOrigin: '0 0' }], 540, 60, 'settle'))
      const se = smallEl.current
      if (se) {
        const big = `translate(${to.x - from.x}px,${to.y - from.y}px) scale(${to.w / from.w},${to.h / from.h})`
        flights.push(an(se, [{ transform: big, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], 540, 60, 'settle'))
        flights.push(an(se, [{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 1, offset: 0.55 }, { opacity: 1 }], 540, 60, 'linear'))
        flights.push(an(el, [{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0, offset: 0.6 }, { opacity: 0 }], 540, 60, 'linear'))
      }
    } else if (phase === 'closing') flights.push(an(el, [{ opacity: 1 }, { opacity: 0 }], 200, 0, 'linear'))
    if (phase === 'closing') {
      let done = false
      Promise.all(flights.map(a => a?.finished.catch(() => null))).then(() => { if (!done) { done = true; onClosed?.() } })
    }
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps
  const fellowship = st.players[me].side === 'fellowship'
  const price = cardPrice(st, me, c)
  const short = Math.max(0, price.total - st.players[me].coins)
  const cs = costSentence(st, me, c)
  const rows: [ReactNode, ReactNode][] = [
    [c.colour === 'blue' ? <Tok side={st.players[me].side ?? 'fellowship'} s={20} /> : <span className={`t-${c.colour}`} style={{ width: 16, height: 22, borderRadius: 2, background: 'var(--tc)', border: '1px solid #08090F', display: 'inline-block' }} />,
      cardEffect(c, fellowship)],
    [<Mark name={c.skills?.[0] ? SKILL_MARK[c.skills[0]] : 'parts/coin'} size={18} />,
      <>{cs.text} {cs.good && <b style={short ? { color: '#E5664A' } : undefined}>{short ? `You're ${short} coin${short === 1 ? '' : 's'} short.` : cs.good}</b>}</>],
  ]
  if (!F.c && c.chainTo) rows.push([<Mark name={chainMark(c.chainTo)} size={18} />, <>Gives you the <b>{CHAIN_NAME[c.chainTo]}</b>. A later card showing it costs nothing.</>])
  // kept from round 1 (the brief's "what must stay"): how many face-down cards taking it turns over; asked of design
  if (canTake && reveals > 0) rows.push([<i className="bk" style={{ width: 12, height: 16, color: '#F3EEE4' }} />, <>Taking it turns over <b>{reveals} face-down card{reveals === 1 ? '' : 's'}</b> above it.</>])
  const kind = F.c ? null : cardKind(c)
  return (
    <ReadSheet F={F} onClose={onClose} phase={phase}
      head={<Head F={F} title={cardTitle(c)} sub={kind} onClose={onClose} />}
      body={<Rows rows={rows} enter />}
      foot={canTake ? <>
        <button className="bt s" style={{ flex: '0 0 140px' }} disabled={sending} onClick={onDiscard}>Discard <Coin n={`+${discardValue(st, me)}`} size={22} /></button>
        <button className="bt p" data-play disabled={sending || short > 0} onClick={onPlay}>
          {short > 0 ? `Short by ${short}` : price.total === 0 ? 'Play · free' : `Play · ${price.total} coin${price.total === 1 ? '' : 's'}`}
        </button>
      </> : undefined}
      above={(y0, avail) => {
        // once it's closing or leaving, the card holds still where it is (the sheet under it changes as it goes)
        const held = phase !== 'open' ? placed.current : null
        const cw = held ? held.w : Math.min(F.W - 80, Math.round(avail / 1.45))
        const chh = Math.round(cw * 1.45)
        const x = held ? held.x : (F.W - cw) / 2, y = held ? held.y : y0 + (avail - chh) / 2
        placed.current = { x, y, w: cw, h: chh, cx: x + cw / 2, cy: y + chh / 2 }
        return <>
          <div ref={mountCard} data-read-card={phase === 'open' ? true : undefined} className="abs" style={{ left: x, top: y, width: cw, height: chh, ...(from ? {} : { animation: 'lotr-rise 260ms cubic-bezier(.2,.8,.2,1) both' }) }}>
            <CardFace c={c} x={0} y={0} w={cw} h={chh} wh="fit" />
          </div>
          {phase === 'closing' && from && small && (
            <div ref={smallWindow} className="abs" style={{ left: from.x, top: from.y, width: from.w, height: from.h }}>
              <div ref={smallEl} className="abs" style={{ left: 0, top: 0, width: from.w, height: from.h, opacity: 0 }}>{small}</div>
            </div>
          )}
        </>
      }} />
  )
}

/** MN1: the menu over the table: back to the game, leave the room (and How to play, kept from round 1). */
export function MenuV2({ F, isHost, onRules, onSound, onLeave, onClose }: { F: Frame; isHost: boolean; onRules: () => void; onSound: () => void; onLeave: () => void; onClose: () => void }) {
  // MN1 (v3, item 12b): How to play stays, between Back to the game and Leave, which is set apart at the bottom
  const watch = useWatch()
  // Sound is a row; Watch another when it shows (each 52 + the 8 gap)
  const extra = 60 + (watch?.show ? 60 : 0)
  const top = F.H - F.sb - 12 - 52 - (F.c ? 214 : 234) - extra
  return (
    <>
      <Panel F={F} top={top} onDim={onClose}>
        <div style={{ position: 'absolute', left: 16, right: 16, top: 24 }}>
          <Head F={F} title="Menu" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: F.c ? 24 : 19 }}>
            <button className="opt" onClick={onClose}><span style={{ width: 28, display: 'flex', justifyContent: 'center' }}><Icon name="table" /></span><div>Back to the game</div></button>
            <button className="opt" onClick={onRules}><span style={{ width: 28, display: 'flex', justifyContent: 'center' }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden><path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z" /><path d="M12 6v14" /></svg></span><div>How to play</div></button>
            <button className="opt" onClick={onSound}><span style={{ width: 28, display: 'flex', justifyContent: 'center' }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></svg></span><div>Sound</div></button>
            {watch?.show && <button className="opt" onClick={() => { onClose(); watch.open() }}><span style={{ width: 28, display: 'flex', justifyContent: 'center' }}><Icon name="table" /></span><div>{watchLabel(watch)}</div></button>}
            <span style={{ height: 6 }} />
            <button className="opt" style={{ borderColor: '#E5664A' }} onClick={onLeave}>
              <span style={{ width: 28, display: 'flex', justifyContent: 'center' }}><Icon name="x" size={18} color="#E5664A" /></span>
              <div style={{ color: '#E5664A' }}>{isHost ? 'Close the room' : 'Leave the room'}</div>
            </button>
          </div>
        </div>
      </Panel>
    </>
  )
}

const LOTR_MIX: MixRow[] = [
  { id: 'ui', title: 'Buttons', note: 'Taps and sheets' },
  { id: 'play', title: 'The table', note: 'Cards, the Quest, the map and the turns' },
  { id: 'score', title: 'Moments', note: 'The start, the chapters and the end' },
]
const LOTR_SKIN: SoundSkin = {
  text: INK, muted: MUT, line: 'rgba(243,238,228,.1)', on: AMB, track: 'rgba(243,238,228,.2)', knob: '#1A1A1E',
  label: { font: "600 16px/22px 'Work Sans'" }, body: { font: "400 15px/21px 'Work Sans'" }, small: { font: "500 13px/18px 'Work Sans'" },
}

/** The menu's Sound: the app's sound rows in the game's sheet, its ember for the switches. */
export function SoundSheetV2({ F, onClose }: { F: Frame; onClose: () => void }) {
  const top = Math.max(F.st + 40, F.H - F.sb - 560)
  return (
    <Panel F={F} top={top} onDim={onClose}>
      {/* the head stays put; only the rows scroll, with room under the last one */}
      <div style={{ position: 'absolute', left: 16, right: 16, top: 24, bottom: 0, display: 'flex', flexDirection: 'column' }}>
        <Head F={F} title="Sound" onClose={onClose} />
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', marginTop: 12, paddingBottom: F.sb + 24, overscrollBehavior: 'contain' }}>
          <SoundSettingsRows game="lotr" skin={LOTR_SKIN} mix={LOTR_MIX} ambienceNote="The hearth: a low drone, far voices, a harp now and then" />
        </div>
      </div>
    </Panel>
  )
}
