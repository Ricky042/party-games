// 7 Wonders Duel, round 2: the draft, the endings, the lobby, the rules and the panels a turn can open
// (HANDOFF_SEVENWONDERS.md §7). All in the Horizon skin; all presentational.

import type { CSSProperties, ReactNode } from 'react'
import { SoundSettingsRows } from '../SoundSettingsRows'
import type { MixRow, SoundSkin } from '../SoundSettingsRows'
import type { Age, Card, ProgressToken, Science, Wonder } from '../../types/duel'
import { SCIENCE_ORDER } from './art'
import { ScienceGlyph, ColourMark, Coin, Shield, Glyph, Effects, LABEL_FONT } from './glyphs'
import { Backdrop, Bar, Btn, Panel, SceneRoot, SideMark2, useSkin, ICON, IconButton2 } from './Scene'
import { WonderPlaque } from './Lift'
import { FrontCard } from './Faces'
import { FrontLine, Skyline } from './Pieces'
import { ProgressBadge } from './CityView'
import { TYPE } from './skin'
import { ListedChip } from '../openRooms/Listing'
import { useWatch } from '../../design/roomCodeContext'
import { watchLabel } from '../WatchChip'

const T = (size: number, extra: CSSProperties = {}): CSSProperties => ({ ...LABEL_FONT, fontSize: size, lineHeight: `${Math.round(size * 1.3)}px`, ...extra })

// ── the draft: Wonders rise on the horizon ────────────────────────────────────────────────────────
export function DraftView({ round, pick, offer, taken = [], picked = [], yours, theirs, theirName, yourPick, picks, code, onPick, onTake, onMenu, onRead, theirAway, children, flying, heading, landed, onGo, listRef }: {
  round: 1 | 2; pick: number; offer: Wonder[]; taken?: string[]; picked?: string[]
  yours: Wonder[]; theirs: Wonder[]; theirName: string; yourPick: boolean; picks: 1 | 2; code: string
  onPick?: (id: string) => void; onTake?: () => void; onMenu?: () => void; children?: ReactNode
  /** read a Wonder in full: one on offer, or one already taken (yours or theirs) */
  onRead?: (id: string) => void
  /** the other player's phone is away: the waiting line says so */
  theirAway?: boolean
  /** the Wonder in the air: its place in the offer stands empty; nothing can be chosen meanwhile */
  flying?: string
  /** what a Wonder in the air says in place of the prompt */
  heading?: string
  /** the Wonder that just reached its slot */
  landed?: string
  /** all eight taken: both sets are shown, and this goes on to Age I */
  onGo?: () => void
  /** the offer's list, for the screen to move what's left when a Wonder goes */
  listRef?: React.Ref<HTMLDivElement>
}) {
  const skin = useSkin()
  const horizon = 132
  const left = offer.filter(w => !taken.includes(w.id))
  return (
    <SceneRoot>
      <div style={{ position: 'absolute', inset: 0, top: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))', bottom: 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))' }}>
        <Backdrop age={1} horizon={horizon} />
        <Bar age={1} code={code} title="The Wonders" onMenu={onMenu} />
        <div style={{ position: 'absolute', left: 16, right: 16, top: 56, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={T(TYPE.small, { color: skin.inkSoft })}>{theirName} · {theirs.length} of 4</span>
          <div style={{ display: 'flex', gap: 6 }}>{Array.from({ length: 4 }, (_, i) => <Slot key={i} w={theirs[i]} side="them" at={i} landed={landed} onRead={onRead} />)}</div>
        </div>
        <div style={{ position: 'absolute', left: 16, right: 16, top: horizon + 8, bottom: 160, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ ...skin.display, fontSize: 32, lineHeight: '36px', color: skin.ink }}>{onGo ? 'All eight are taken' : heading ?? (yourPick ? (picks === 2 ? 'Choose two' : left.length === 1 ? 'The last one is yours' : 'Choose one') : `${theirName} is choosing`)}</div>
          <div style={T(TYPE.body, { color: skin.inkSoft })}>{onGo ? 'Tap any Wonder to read it.' : <>Round {round} · pick {pick + 1} of 8 · {yourPick ? (picks === 2 ? `then ${theirName} takes the last.` : left.length === 1 ? (round === 1 ? 'then four more.' : 'then Age I.') : `then ${theirName} takes two.`) : 'You can read them while you wait.'}</>}</div>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 4, flex: 1, minHeight: 0, overflowY: 'auto', padding: 4, marginLeft: -4, marginRight: -4 }}>
            {onGo
              ? <div style={{ display: 'flex', flexDirection: 'column', gap: 6, margin: 'auto 0' }}>
                  <span style={T(TYPE.small, { color: skin.inkSoft })}>{theirName}’s</span>
                  {theirs.map(w => <WonderPlaque key={w.id} wonder={w} width="100%" compact onRead={onRead && (() => onRead(w.id))} />)}
                  <span style={T(TYPE.small, { color: skin.inkSoft, marginTop: 6 })}>Yours</span>
                  {yours.map(w => <WonderPlaque key={w.id} wonder={w} width="100%" compact onRead={onRead && (() => onRead(w.id))} />)}
                </div>
              : <div key={round} ref={listRef} className="pg-7w-panel" style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: 'auto 0' }}>
                  {offer.map(w => taken.includes(w.id) ? null : <div key={w.id} data-offer={w.id} style={{ visibility: flying === w.id ? 'hidden' : undefined }}><WonderPlaque wonder={w} selected={picked.includes(w.id)} onClick={yourPick && !heading ? () => onPick?.(w.id) : undefined} onRead={onRead && (() => onRead(w.id))} width="100%" /></div>)}
                </div>}
          </div>
        </div>
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={T(TYPE.small, { color: skin.inkSoft })}>You · {yours.length} of 4</span>
          <div style={{ display: 'flex', gap: 6 }}>{Array.from({ length: 4 }, (_, i) => <Slot key={i} w={yours[i]} side="you" at={i} landed={landed} onRead={onRead} />)}</div>
          {onGo ? <Btn kind="primary" label="On to Age I" onClick={onGo} />
            : yourPick
            ? <Btn kind="primary" label={picked.length ? `Take ${picked.map(id => offer.find(w => w.id === id)?.name.replace(/^The /, '')).join(' and ')}` : picks === 2 ? 'Choose two' : 'Choose one'} disabled={!!heading || picked.length !== Math.min(picks, left.length)} onClick={onTake} />
            : <WaitLine away={theirAway} text={theirAway ? `${theirName} is away · waiting for them` : `${theirName} is choosing ${picks === 2 ? 'two' : 'one'}…`} />}
        </div>
        {children}
      </div>
    </SceneRoot>
  )
}
function Slot({ w, side, at, landed, onRead }: { w?: Wonder; side: 'you' | 'them'; at: number; landed?: string; onRead?: (id: string) => void }) {
  const skin = useSkin()
  const style: CSSProperties = { position: 'relative', flex: 1, minWidth: 0, height: 52, borderRadius: 12, border: 'none', background: w ? skin.plate : 'transparent', boxShadow: w ? `inset 0 0 0 1px ${skin.plateEdge}` : `inset 0 0 0 1.5px ${skin.inkSoft}55`, display: 'flex', alignItems: 'center', padding: '0 5px', overflow: 'hidden' }
  // the name on two lines, whole; its side's mark in the corner
  const inner = w && <><SideMark2 side={side} size={8} style={{ position: 'absolute', top: 5, right: 5 }} /><span style={T(TYPE.small, { lineHeight: '17px', color: skin.plateInk, textAlign: 'left' })}>{w.name.replace(/^The /, '')}</span></>
  // a taken Wonder: tap it to read it
  return w && onRead
    ? <button type="button" data-wslot={`${side}-${at}`} className={`pg-focus ${landed === w.id ? 'pg-7w-bump' : ''}`} aria-label={`Read ${w.name}`} onClick={() => onRead(w.id)} style={{ ...style, cursor: 'pointer', touchAction: 'manipulation' }}>{inner}</button>
    : <span data-wslot={`${side}-${at}`} style={style}>{inner}</span>
}

/** The waiting line (it's someone else's move). */
export function WaitLine({ text, away }: { text: string; away?: boolean }) {
  const skin = useSkin()
  return (
    <div role="status" style={{ minHeight: 52, borderRadius: 14, boxShadow: `inset 0 0 0 1.5px ${away ? skin.danger : skin.inkSoft}66`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '0 14px', ...T(TYPE.body, { color: skin.ink, fontWeight: 600 }) }}>
      <SideMark2 side="them" size={12} />{text}
    </div>
  )
}

// ── panels a turn can open ────────────────────────────────────────────────────────────────────────
/** A token as a row of a panel: its badge, its name, what it does. */
function TokenRow({ token }: { token: ProgressToken }) {
  const skin = useSkin()
  const text = token.effects.find(e => e.kind === 'text')
  return <>
    <ProgressBadge token={token} size={48} />
    <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span style={{ ...skin.display, fontSize: 22, lineHeight: '24px' }}>{token.name}</span>
      <span style={T(TYPE.body)}>{text && text.kind === 'text' ? text.text : token.short}</span>
    </span>
  </>
}
const tokenBox = (skin: ReturnType<typeof useSkin>, on: boolean): CSSProperties => ({ display: 'flex', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, border: 'none', textAlign: 'left', color: skin.plateInk,
  background: on ? '#3A2E26' : '#2A211F', boxShadow: on ? `0 0 0 2.5px ${skin.you.colour}` : `inset 0 0 0 1px ${skin.plateEdge}` })

/** Every progress token still in play, read together; the one you tapped is ringed. */
export function TokensPanel({ tokens, tapped, onClose }: { tokens: ProgressToken[]; tapped?: string; onClose?: () => void }) {
  const skin = useSkin()
  return (
    <Panel title="Progress tokens" onClose={onClose}>
      <p style={T(TYPE.body, { margin: '0 0 10px', color: skin.plateInkSoft })}>Still in play. Two of the same science symbol takes one.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '3px 3px 24px' }}>
        {tokens.map(t => (
          <div key={t.id} ref={t.id === tapped ? el => el?.scrollIntoView({ block: 'nearest' }) : undefined} style={tokenBox(skin, t.id === tapped)}><TokenRow token={t} /></div>
        ))}
      </div>
    </Panel>
  )
}

export function ProgressPanel({ title, line, tokens, picked, onPick, onTake }: { title: string; line: string; tokens: ProgressToken[]; picked?: string; onPick?: (id: string) => void; onTake?: () => void }) {
  const skin = useSkin()
  const sel = tokens.find(t => t.id === picked)
  return (
    <Panel title={title} footer={<Btn kind="primary" label={sel ? `Take ${sel.name}` : 'Choose one'} disabled={!sel} onClick={onTake} />}>
      <p style={T(TYPE.body, { margin: '0 0 10px', color: skin.plateInkSoft })}>{line}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {tokens.map(t => {
          const on = picked === t.id
          return (
            <button key={t.id} type="button" className="pg-focus" aria-pressed={on} onClick={() => onPick?.(t.id)} style={{ ...tokenBox(skin, on), cursor: 'pointer' }}>
              <TokenRow token={t} />
            </button>
          )
        })}
      </div>
    </Panel>
  )
}

export function CardPickPanel({ title, line, cards, picked, onPick, action, onAct }: { title: string; line: string; cards: Card[]; picked?: string; onPick?: (id: string) => void; action: (c: Card) => string; onAct?: () => void }) {
  const skin = useSkin()
  const sel = cards.find(c => c.id === picked)
  return (
    <Panel title={title} footer={<Btn kind="primary" label={sel ? action(sel) : 'Choose a card'} disabled={!sel} onClick={onAct} />}>
      <p style={T(TYPE.body, { margin: '0 0 12px', color: skin.plateInkSoft })}>{line}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
        {cards.map(c => (
          <div key={c.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <FrontCard card={c} width={96} selected={picked === c.id} onClick={() => onPick?.(c.id)} />
            <span style={T(TYPE.small, { color: skin.plateInk })}>{c.name}</span>
          </div>
        ))}
      </div>
    </Panel>
  )
}

export function StarterPanel({ age, reason, theirName, onYou, onThem }: { age: Age; reason: string; theirName: string; onYou?: () => void; onThem?: () => void }) {
  const skin = useSkin()
  return (
    <Panel title={`Who starts Age ${['', 'I', 'II', 'III'][age]}?`}>
      <p style={T(TYPE.body, { margin: '0 0 12px', color: skin.plateInk })}>{reason}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Btn label="I’ll start" onClick={onYou} />
        <Btn label={`${theirName} starts`} onClick={onThem} />
      </div>
    </Panel>
  )
}

export function MenuPanel({ code, onRules, onSound, onLeave, onClose }: { code: string; onRules?: () => void; onSound?: () => void; onLeave?: () => void; onClose?: () => void }) {
  const skin = useSkin()
  const watch = useWatch()
  return (
    <Panel title="Menu" onClose={onClose} closeSfx="menuClose">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Btn label={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Glyph d={ICON.rules} size={20} sw={2} />How to play</span>} onClick={onRules} />
        <Btn label={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Glyph d={ICON.rules} size={20} sw={2} />Sound</span>} onClick={onSound} sfx="sheetOpen" />
        {watch?.show && <Btn label={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Glyph d={ICON.rules} size={20} sw={2} />{watchLabel(watch)}</span>} onClick={() => { onClose?.(); watch.open() }} />}
        <p style={T(TYPE.small, { margin: '6px 2px', color: skin.plateInkSoft })}>Room {code}. Leaving keeps your seat: open the app again and you’re back at the table.</p>
        <Btn label={<span style={{ display: 'flex', alignItems: 'center', gap: 8, color: skin.danger }}><Glyph d={ICON.leave} size={20} sw={2} />Leave the room</span>} onClick={onLeave} sfx="leave" />
      </div>
    </Panel>
  )
}

/** Sound settings, in the Nile's own look: the sound volume, ambience, and each part of the mix (interface, the game's sounds, the music of the scenes). */
export const DUEL_MIX: MixRow[] = [
  { id: 'ui', title: 'Interface', note: 'Taps, tabs, sheets and cards lifting' },
  { id: 'play', title: 'Game sounds', note: 'Cards taken, coins, the war track, science' },
  { id: 'score', title: 'Music', note: 'The Wonders and the big moments' },
]
export function SoundPanel({ onClose }: { onClose?: () => void }) {
  const skin = useSkin()
  const soundSkin: SoundSkin = {
    text: skin.plateInk, muted: skin.plateInkSoft, line: skin.plateEdge, on: skin.you.colour, track: skin.plateEdge,
    label: T(TYPE.small), body: T(TYPE.body), small: T(TYPE.small),
  }
  return (
    <Panel title="Sound" onClose={onClose} closeSfx="sheetClose">
      <SoundSettingsRows skin={soundSkin} game="duel" mix={DUEL_MIX} />
    </Panel>
  )
}

/** How to play, as a panel of short steps (base game only for now). */
export const RULES: { title: string; text: string }[] = [
  { title: 'Take one card', text: 'On your turn take one of the cards in the front row (the ones nothing covers). Build it, discard it for coins, or tuck it under one of your Wonders.' },
  { title: 'Pay with your city', text: 'Your brown and grey cards make resources. Anything you don’t make you buy: 2 coins, plus 1 for each your opponent makes. The badge on each card shows your total.' },
  { title: 'Chains', text: 'Some cards give a symbol. A later card that shows it is free for you.' },
  { title: 'Wonders', text: 'You each draft four. Build one by paying its cost with any card tucked under it. Only seven get built.' },
  { title: 'Science', text: 'Two of the same symbol: take a progress token. Six different: you win at once.' },
  { title: 'The front', text: 'Shields push the front towards their capital. Cross a token and they lose coins; reach their capital and you win at once.' },
  { title: 'Three Ages', text: 'When the front row empties, the next Age is laid out; whoever is behind at the front chooses who starts. After Age III the most points wins.' },
]
export function RulesPanel({ onClose }: { onClose?: () => void }) {
  const skin = useSkin()
  return (
    <Panel title="How to play" onClose={onClose}>
      <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {RULES.map((r, i) => (
          <li key={r.title} style={{ display: 'flex', gap: 12 }}>
            <span style={{ ...skin.display, fontSize: 26, lineHeight: '28px', color: skin.you.colour, width: 26, flex: 'none' }}>{['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][i]}</span>
            <span><span style={{ ...skin.display, fontSize: 20, lineHeight: '24px', display: 'block' }}>{r.title}</span><span style={T(TYPE.body)}>{r.text}</span></span>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

// ── the endings ───────────────────────────────────────────────────────────────────────────────────
export interface CountRow { key: string; label: string; you: number; them: number; mark: ReactNode }
export const countMark = {
  blue: <ColourMark colour="blue" size={22} />, green: <ColourMark colour="green" size={22} />, yellow: <ColourMark colour="yellow" size={22} />, purple: <ColourMark colour="purple" size={22} />,
  military: <Shield size={22} />, coins: <Coin size={22} />,
}

export function EndView({ age, title, line, rows, shown, youName = 'You', themName, youCards, themCards, children, isHost, hostName, code, rowClass, heroClass, onSkip, onPlayAgain, onCities, onLeave, onMenu }: {
  age: Age; title: string; line: ReactNode; rows?: CountRow[]; shown?: number; youName?: string; themName: string; youCards: Card[]; themCards: Card[]
  children?: ReactNode; isHost: boolean; hostName: string; code: string
  rowClass?: (i: number) => string | undefined; heroClass?: string
  onSkip?: () => void; onPlayAgain?: () => void; onCities?: () => void; onLeave?: () => void; onMenu?: () => void
}) {
  const skin = useSkin()
  const n = shown ?? rows?.length ?? 0
  const tot = (k: 'you' | 'them') => (rows ?? []).slice(0, n).reduce((a, r) => a + r[k], 0)
  return (
    <SceneRoot>
      <div style={{ position: 'absolute', inset: 0, top: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))', bottom: 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))' }}>
        <Backdrop age={age} horizon={100} />
        <Bar age={age} code={code} title="The end" onMenu={onMenu} />
        <div style={{ position: 'absolute', left: 16, right: 16, top: 62 }}><Skyline cards={themCards} width={343} height={36} age={age} /></div>
        <div className={heroClass} style={{ position: 'absolute', left: 16, right: 16, top: 106, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ ...skin.display, fontSize: 40, lineHeight: '44px', color: skin.ink }}>{title}</span>
          <span style={T(TYPE.body, { color: skin.ink })}>{line}</span>
        </div>
        <div style={{ position: 'absolute', left: 16, right: 16, top: 178, bottom: rows ? 178 : undefined, maxHeight: rows ? undefined : 'calc(100% - 356px)', overflowY: 'auto', borderRadius: 18, background: skin.plate, boxShadow: `inset 0 0 0 1px ${skin.plateEdge}`, padding: '4px 12px 0', color: skin.plateInk }}>
          {rows ? (
            <div role="table" aria-label="The count">
              <div role="row" style={{ display: 'flex', alignItems: 'center', height: 28, ...T(TYPE.small, { color: skin.plateInkSoft }) }}>
                <span style={{ flex: 1 }} /><span style={{ width: 58, textAlign: 'right', display: 'flex', justifyContent: 'flex-end', gap: 4, alignItems: 'center' }}><SideMark2 side="you" size={10} />{youName}</span>
                <span style={{ width: 58, textAlign: 'right', display: 'flex', justifyContent: 'flex-end', gap: 4, alignItems: 'center' }}><SideMark2 side="them" size={10} />{themName}</span>
              </div>
              {rows.map((r, i) => (
                <div key={r.key} role="row" className={i < n ? rowClass?.(i) : undefined} style={{ display: 'flex', alignItems: 'center', height: 32, opacity: i < n ? 1 : 0.3, ...T(TYPE.body) }}>
                  <span style={{ width: 30 }}>{r.mark}</span><span style={{ flex: 1 }}>{r.label}</span>
                  <span style={{ width: 58, textAlign: 'right', fontWeight: 750 }}>{i < n ? r.you : '·'}</span><span style={{ width: 58, textAlign: 'right', fontWeight: 750 }}>{i < n ? r.them : '·'}</span>
                </div>
              ))}
              <div role="row" style={{ display: 'flex', alignItems: 'center', height: 44, position: 'sticky', bottom: 0, background: skin.plate, borderTop: `1px solid ${skin.plateEdge}`, ...T(20, { fontWeight: 800 }) }}>
                <span style={{ flex: 1, ...skin.display, fontWeight: 400, fontSize: 22 }}>Total</span><span style={{ width: 58, textAlign: 'right' }}>{tot('you')}</span><span style={{ width: 58, textAlign: 'right' }}>{tot('them')}</span>
              </div>
            </div>
          ) : children}
        </div>
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 132 }}><Skyline cards={youCards} width={343} height={40} near age={age} /></div>
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rows && n < rows.length
            ? <Btn kind="quiet" label="Tap to skip the count" onClick={onSkip} />
            : <>
              {isHost ? <Btn kind="primary" label="Play again" onClick={onPlayAgain} /> : <WaitLine text={`Waiting for ${hostName} to play again`} />}
              <div style={{ display: 'flex', gap: 8 }}><Btn label="Both cities" onClick={onCities} /><Btn label="Leave" onClick={onLeave} /></div>
            </>}
        </div>
      </div>
    </SceneRoot>
  )
}
export function ScienceWin({ science }: { science: Science[] }) {
  return <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, padding: '18px 0' }}>{SCIENCE_ORDER.map(s => <ScienceGlyph key={s} s={s} size={60} dim={!science.includes(s)} />)}</div>
}
export function MilitaryWin({ pawn, theirName }: { pawn: number; theirName: string }) {
  const skin = useSkin()
  return (
    <div style={{ padding: '24px 0', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <FrontLine pawn={pawn} tokens={[]} width={319} theirName={theirName} />
      <p style={T(TYPE.body, { margin: 0, color: skin.plateInkSoft })}>A military victory ends the game at once. Points are not counted.</p>
    </div>
  )
}

// ── the lobby: two cities on one horizon ──────────────────────────────────────────────────────────
export function LobbyView({ code, host, guest, isHost, away, error, onStart, onRules, onLeave }: {
  code: string; host: string; guest?: string; isHost: boolean; away?: boolean; error?: string
  onStart?: () => void; onRules?: () => void; onLeave?: () => void
}) {
  const skin = useSkin()
  const me = isHost ? host : guest ?? ''
  const other = isHost ? guest : host
  const listingSkin = { font: LABEL_FONT.fontFamily, surface: skin.plate, under: skin.plateEdge, ink: skin.plateInk }
  return (
    <SceneRoot>
      <div style={{ position: 'absolute', inset: 0, top: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))', bottom: 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))' }}>
        <Backdrop age={1} horizon={300} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 48, display: 'flex', alignItems: 'center', gap: 8, padding: '0 6px 0 16px' }}>
          <span style={{ ...skin.display, fontSize: 24, color: skin.ink, flex: 'none' }}>7 Wonders Duel</span>
          <ListedChip skin={listingSkin} />
          <span style={{ flex: 1 }} />
          <IconButton2 d={ICON.rules} label="How to play" onClick={onRules} />
          <IconButton2 d={ICON.leave} label={isHost ? 'Close the room' : 'Leave the room'} onClick={onLeave} />
        </div>
        <div style={{ position: 'absolute', left: 16, right: 16, top: 54, textAlign: 'center' }}>
          <div style={T(TYPE.body, { color: skin.inkSoft })}>Room code</div>
          <div aria-label={'Room code ' + code.split('').join(' ')} style={{ ...skin.display, fontSize: 64, lineHeight: '70px', letterSpacing: '0.12em', color: skin.ink }}>{code}</div>
          <div style={T(TYPE.body, { color: skin.ink })}>{other ? 'Two cities. Ready.' : 'Read the code to the other player.'}</div>
        </div>
        {/* their city on the far horizon (an empty site until they join) */}
        <div style={{ position: 'absolute', left: 16, right: 16, top: 206, height: 92, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
          {other ? <span className={undefined} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 12px', borderRadius: 999, background: skin.plate, ...T(TYPE.body, { color: skin.plateInk, fontWeight: 700 }) }}><SideMark2 side="them" size={12} />{other}{away && <span style={{ color: skin.danger }}> · Away</span>}</span>
            : <span style={{ padding: '4px 12px', borderRadius: 999, background: skin.plate, ...T(TYPE.body, { color: skin.plateInk, fontStyle: 'italic' }) }}>An empty site on the horizon…</span>}
          <Skyline cards={other ? DEMO_CITY : []} width={200} height={34} age={1} />
        </div>
        {/* yours in the foreground */}
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 150, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <Skyline cards={DEMO_CITY} width={260} height={56} near age={1} />
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 12px', borderRadius: 999, background: skin.plate, ...T(TYPE.body, { color: skin.plateInk, fontWeight: 700 }) }}><SideMark2 side="you" size={12} />{me} (you){isHost ? ' · host' : ''}</span>
        </div>
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {error && <div role="alert" style={T(TYPE.body, { color: skin.danger, textAlign: 'center' })}>{error}</div>}
          {isHost ? <Btn kind="primary" label={other ? 'Raise the Wonders' : 'Waiting for a player'} sub={other ? 'Start the draft' : undefined} disabled={!other} onClick={onStart} /> : <WaitLine text={`Waiting for ${host} to start`} />}
        </div>
      </div>
    </SceneRoot>
  )
}
const DEMO_CITY: Card[] = (['brown', 'grey', 'blue', 'green', 'red', 'yellow'] as const).map((colour, i) => ({ id: 'demo' + i, name: '', age: 1, colour, cost: {}, effects: [] }))

// ── small things other screens use ────────────────────────────────────────────────────────────────
export function CardLine({ card }: { card: Card }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><ColourMark colour={card.colour} size={20} /><b>{card.name}</b><Effects effects={card.effects} size={18} compact /></span>
}
