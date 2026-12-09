// The base game's lobby, players first (final_A/dc-pass, Round B 10a–10b2; Round W W9a–b): one big seat for each
// player and the open seat dashed, the room code beside the title, and every setting folded into one ink card, THE
// GAME, a tag per choice and CHANGE › for the host (guests read it). CHANGE › opens the setup sheet: the game, the
// cards (Blackest Night with its BASE SET CARDS under it, War of Light, coming soon), and the table's switches.
import type React from 'react'
import type { DcPlayer } from '../../types/dc'
import { color, font, onGround } from './tokens'
import { viewH, viewW } from '../../design/simulate'
import { LanternRingMark, RevisedMark } from './bnMarks'
import { BatteryMark, WolSetMark } from './wlMarks'
import { SaltSetMark } from './srMarks'
import { SALT_NIGHT } from './wlLook'

/** Seat colours, in seat order (design's four; the fifth ours). */
const SEAT_COLOURS = ['#3b8fd0', '#8c3287', '#d9a521', '#2f8a55', '#c8141e']

export interface LobbySeat { id: string; name: string; you: boolean; host: boolean; via: boolean; away: boolean; /** a bot's level */ bot?: DcPlayer['bot'] }

/** What the host can do with the bots at the table (the user, 2026-11-13). */
export interface BotControls { onAdd: () => void; onLevel: (id: string) => void; onRemove: (id: string) => void }

const LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert', master: 'Master', champion: 'Champion' } as const

/** A small ink-edged button on a seat. */
function SeatButton({ children, onPress, label, gold }: { children: React.ReactNode; onPress: () => void; label: string; gold?: boolean }) {
  return (
    <button type="button" data-sfx={gold ? 'press' : 'leave'} aria-label={label} onClick={onPress} style={{ flex: 'none', minHeight: 36, minWidth: 36, padding: '0 10px', cursor: 'pointer', fontFamily: font.body, fontWeight: 800, fontSize: 12, letterSpacing: '.04em',
      background: gold ? color.gold : color.white, color: color.ink, border: '2px solid ' + color.ink, borderRadius: 4, boxShadow: '2px 2px 0 ' + color.ink }}>{children}</button>
  )
}

/** A seat's sizes by the phone's height: its disc, name, status line and how tall it may grow. */
const seatSize = () => {
  const h = viewH()
  return h < 700 ? { disc: 40, name: 24, line: 12.5, max: 86 } : h < 800 ? { disc: 48, name: 30, line: 12.5, max: 86 } : { disc: 58, name: 36, line: 14, max: 124 }
}

/** One player's seat (58 and up, as the phone allows): their disc, name and status, YOU on yours. */
function Seat({ s, i, bots }: { s: LobbySeat; i: number; bots?: BotControls }) {
  const status = s.bot ? `Bot · ${LEVEL_NAME[s.bot]}` : s.away ? 'Away' : s.host ? (s.you ? 'Host · you' : 'Host') : s.you ? 'You' : s.via ? 'Joined from Open Rooms' : 'Ready'
  const z = seatSize()
  return (
    <div style={{ flex: '1 1 0', minHeight: 58, maxHeight: z.max, display: 'flex', alignItems: 'center', gap: 12, padding: '0 12px 0 10px', minWidth: 0, boxSizing: 'border-box',
      background: color.card, color: color.ink, border: (s.you ? 3 : 2) + 'px ' + (s.away ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 6, boxShadow: s.away ? 'none' : '3px 3px 0 ' + color.ink }}>
      <span style={{ width: z.disc, height: z.disc, borderRadius: '50%', flex: 'none', background: SEAT_COLOURS[i % SEAT_COLOURS.length], border: '2.5px solid ' + color.ink, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: z.disc / 2, color: color.white, WebkitTextStroke: '1px ' + color.ink,
        boxShadow: s.you ? '0 0 0 3px ' + color.gold + ', 0 0 0 5px ' + color.ink : '0 2px 0 ' + color.ink }}>{(s.name.trim()[0] ?? '?').toUpperCase()}</span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontFamily: font.display, fontSize: z.name, lineHeight: 0.95, letterSpacing: '.03em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.you ? 'YOU' : s.name.toUpperCase()}</div>
        <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: z.line, color: color.muted, marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{status}</div>
      </div>
      {s.bot && bots ? (
        <span style={{ flex: 'none', marginLeft: 'auto', display: 'flex', gap: 6 }}>
          <SeatButton label={`${s.name}: change level, now ${LEVEL_NAME[s.bot]}`} onPress={() => bots.onLevel(s.id)} gold>{LEVEL_NAME[s.bot].toUpperCase()} ›</SeatButton>
          <SeatButton label={`Remove ${s.name}`} onPress={() => bots.onRemove(s.id)}>✕</SeatButton>
        </span>
      ) : s.bot ? <span style={{ flex: 'none', marginLeft: 'auto', fontFamily: font.body, fontWeight: 700, fontSize: 10.5, border: '1.5px solid ' + color.ink, borderRadius: 3, padding: '1px 5px', background: color.card }}>BOT</span> : null}
      {s.you ? <span style={{ flex: 'none', marginLeft: 'auto', fontFamily: font.body, fontWeight: 700, fontSize: 10.5, border: '1.5px solid ' + color.ink, borderRadius: 3, padding: '1px 5px', background: color.gold }}>YOU</span> : null}
    </div>
  )
}

/** The open seat: dashed, a dashed disc with +, how to join. */
function OpenSeat({ n, code, onAddBot }: { n: number; code: string; onAddBot?: () => void }) {
  const z = seatSize()
  // beside + ADD BOT the column is narrow: the title takes what fits it, and the two ways in get a line each
  const title = !onAddBot ? z.name : viewW() < 380 ? 22 : Math.min(z.name, viewW() < 400 ? 30 : 36)
  return (
    <div style={{ flex: '1 1 0', minHeight: 58, maxHeight: z.max, display: 'flex', alignItems: 'center', gap: 12, padding: '0 12px 0 10px', minWidth: 0, boxSizing: 'border-box',
      border: '2px dashed ' + color.ink, borderRadius: 6, color: color.ink }}>
      <span style={{ width: z.disc, height: z.disc, borderRadius: '50%', flex: 'none', border: '2.5px dashed ' + color.ink, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 22 }}>+</span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontFamily: font.display, fontSize: title, lineHeight: 0.95, letterSpacing: '.03em', color: color.muted }}>SEAT {n} IS OPEN</div>
        <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: onAddBot && viewW() < 400 ? 12 : z.line, lineHeight: 1.2, color: color.muted, marginTop: 1 }}>Join with {code}{onAddBot ? <br /> : ' · '}or from Open Rooms</div>
      </div>
      {onAddBot ? <span style={{ flex: 'none', marginLeft: 'auto' }}><SeatButton label="Add a bot to this seat" onPress={onAddBot} gold>+ ADD BOT</SeatButton></span> : null}
    </div>
  )
}

/** A tag on THE GAME card. */
function Tag({ children, look = 'plain' }: { children: React.ReactNode; look?: 'plain' | 'bn' | 'rv' | 'wl' }) {
  const s: Record<string, React.CSSProperties> = {
    plain: { borderColor: color.mutedOnInk, color: color.card },
    bn: { background: color.lanternLight, color: color.ink, borderColor: color.lanternLight },
    rv: { borderColor: color.lanternLight, color: '#e6deff' },
    wl: { background: color.card, color: color.ink, borderColor: color.card },
  }
  return <span style={{ height: 24, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0 8px', boxSizing: 'border-box', border: '1.5px solid', borderRadius: 12, fontFamily: font.body, fontWeight: 700, fontSize: 11.5, letterSpacing: '.04em', whiteSpace: 'nowrap', ...s[look] }}>{children}</span>
}

export interface GameChoices { bn: boolean; wol: boolean; printed: boolean; draft: boolean; listed: boolean
  /** War of Light or the plain base set (not with Blackest Night): every seat sees its set's Champion bot's advice
   *  (decision 484) */
  hints: boolean
  /** War of Light or the plain base set: each seat's moves are marked, chess-style, on their own phone (Move grades) */
  grades?: boolean
  /** War of Light only: Lantern Ages, drafted from three Ages' structures (docs/games/wol-ages.md) */
  ages?: boolean
  /** Saltroad: our own world on the War of Light engine (docs/games/dc-saltroad.md), a prototype */
  salt?: boolean
  /** War of Light Balanced: War of Light's cards with the balance suite's proven changes (docs/games/dc-wol-balanced.md) */
  balanced?: boolean
  /** War of Light only: Lantern Forge, its cards as an engine builder with a Battery (docs/games/dc-war-of-light-forge.md), a prototype */
  forge?: boolean }

/** THE GAME: one ink card, a tag per choice, CHANGE › for the host, "The host sets this" for a guest. */
function GameCard({ g, host, onChange }: { g: GameChoices; host: boolean; onChange: () => void }) {
  return (
    // Saltroad: THE GAME card is night indigo, its ink
    <div style={{ flex: 'none', background: g.salt ? SALT_NIGHT : color.ink, color: color.card, borderRadius: 6, boxShadow: '3px 3px 0 #000', padding: '8px 10px 10px', display: 'flex', flexDirection: 'column', gap: 7 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 36 }}>
        <span style={{ fontFamily: font.display, fontSize: 20, letterSpacing: '.04em' }}>THE GAME</span>
        {host
          ? <button type="button" data-sfx="sheetOpen" onClick={onChange} style={{ height: 36, padding: '0 11px', border: '2px solid ' + color.ink, borderRadius: 20, background: color.card, color: color.ink, fontFamily: font.display, fontSize: 17, letterSpacing: '.03em', boxShadow: '2px 2px 0 #000', cursor: 'pointer' }}>CHANGE ›</button>
          : <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.mutedOnInk }}>The host sets this</span>}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {g.salt ? <Tag look="wl"><SaltSetMark size={13} />SALTROAD · PROTOTYPE</Tag> : g.wol ? <Tag look="wl"><WolSetMark size={13} />{g.balanced ? 'EMERALD DAWN' : 'WAR OF LIGHT'}</Tag> : <Tag>BASE GAME</Tag>}
        {g.bn ? <Tag look="bn"><LanternRingMark size={13} />+ BLACKEST NIGHT</Tag> : null}
        {g.bn ? (g.printed ? <Tag>PRINTED CARDS</Tag> : <Tag look="rv"><RevisedMark size={13} />REVISED CARDS</Tag>) : null}
        {g.wol && g.ages ? <Tag look="wl">LANTERN AGES</Tag> : null}
        {g.wol && g.forge ? <Tag look="wl"><BatteryMark size={12} />LANTERN FORGE · PROTOTYPE</Tag> : null}
        {g.draft ? <Tag>{g.salt ? 'MASTER DRAFT' : g.wol ? 'COMMANDER DRAFT' : 'HERO DRAFT'}</Tag> : null}
        {!g.bn && !g.ages && !g.salt && !g.balanced && !g.forge && g.hints ? <Tag>CHAMPION HINTS</Tag> : null}
        {!g.bn && !g.ages && !g.salt && !g.balanced && !g.forge && g.grades ? <Tag>MOVE GRADES</Tag> : null}
        {g.listed ? <Tag><i style={{ width: 7, height: 7, borderRadius: '50%', background: color.gold, display: 'block' }} />OPEN ROOM</Tag> : null}
      </div>
    </div>
  )
}

/** The lobby, players first: the title and the room code, AT THE TABLE, the seats, (SOLO CHALLENGES for a host alone),
 *  THE GAME. */
export function PlayersFirstLobby({ code, seats, max, g, host, listed, onChange, bots, challenge }: {
  code: string; seats: LobbySeat[]; max: number; g: GameChoices; host: boolean; listed: boolean; onChange: () => void; bots?: BotControls
  /** the SOLO CHALLENGES card (ChallengeViews.tsx), drawn between the seats and THE GAME */
  challenge?: React.ReactNode
}) {
  const tight = viewH() < 700
  const open = seats.length < max
  const who = g.salt ? 'Masters' : g.wol ? 'Commanders' : 'Heroes'
  return (
    <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: tight ? 8 : 12 }}>
      <div style={{ flex: 'none', height: tight ? 40 : 48, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ flex: 1, fontFamily: font.display, fontSize: tight ? 24 : 28, lineHeight: 0.9, letterSpacing: '.03em', color: color.ink }}>DC DECK-<br />BUILDING</div>
        <div style={{ height: tight ? 40 : 48, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: color.white, color: color.ink, border: '2.5px solid ' + color.ink, boxShadow: '3px 3px 0 ' + color.ink,
          transform: 'rotate(-2deg)', padding: '0 12px', lineHeight: 1, boxSizing: 'border-box' }}>
          <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.08em', color: color.muted }}>{listed ? 'ROOM · LISTED' : 'ROOM'}</span>
          <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: tight ? 24 : 30, letterSpacing: '.12em' }}>{code}</b>
        </div>
      </div>
      <div style={{ flex: 'none', height: 22, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, color: color.ink }}>
        <span style={{ fontFamily: font.display, fontSize: 22, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>AT THE TABLE · {seats.length} OF {max}</span>
        <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: onGround.muted, whiteSpace: 'nowrap' }}>{g.wol && g.balanced ? 'Commanders are open to everyone' : `${who} are ${g.draft ? 'drafted' : 'dealt'} at Start`}</span>
      </div>
      <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: tight ? 6 : 8, overflowY: 'auto', padding: '0 3px 3px 0' }}>
        {seats.map((s, i) => <Seat key={s.id} s={s} i={i} {...(bots && host ? { bots } : {})} />)}
        {open ? <OpenSeat n={seats.length + 1} code={code} {...(bots && host ? { onAddBot: bots.onAdd } : {})} /> : null}
      </div>
      {challenge}
      <GameCard g={g} host={host} onChange={onChange} />
    </div>
  )
}

/** A row of the setup sheet's list: its name (and mark), a line under it, its control on the right. */
export function Row({ name, line, right, sub, soon, off, onPress, sfx }: {
  name: React.ReactNode; line?: string; right: React.ReactNode; sub?: boolean; soon?: boolean; off?: boolean; onPress?: () => void; sfx?: string
}) {
  return (
    <div role={onPress ? 'button' : undefined} {...(onPress && !off ? { 'data-sfx': sfx ?? 'toggle' } : {})} onClick={off ? undefined : onPress} style={{ minHeight: soon ? 40 : 54, display: 'flex', alignItems: 'center', gap: 10, padding: sub ? '6px 10px 6px 28px' : '6px 10px',
      borderTop: '1.5px solid rgba(43,33,25,.18)', opacity: off ? 0.55 : 1, cursor: onPress && !off ? 'pointer' : 'default',
      ...(sub ? { background: 'linear-gradient(90deg, ' + color.lanternLight + ' 0 4px, transparent 4px)' } : {}) }}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontFamily: font.display, fontSize: soon ? 14 : 18, letterSpacing: '.03em', lineHeight: 1, display: 'flex', alignItems: 'center', gap: 5, ...(soon ? { color: color.muted } : {}) }}>{name}</div>
        {line ? <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted, marginTop: 3 }}>{line}</div> : null}
      </div>
      {right}
    </div>
  )
}

const Check = ({ on }: { on: boolean }) => (
  <span aria-hidden style={{ width: 30, height: 30, boxSizing: 'border-box', border: '2.5px solid ' + color.ink, borderRadius: 6, background: on ? color.gold : color.white, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 17, flex: 'none' }}>{on ? '✓' : ''}</span>
)
const Switch = ({ on }: { on: boolean }) => (
  <span aria-hidden style={{ position: 'relative', width: 46, height: 28, flex: 'none', marginLeft: 'auto', borderRadius: 14, border: '2px solid ' + color.ink, background: on ? color.gold : color.white, boxSizing: 'border-box' }}>
    {on ? <span style={{ position: 'absolute', left: 5, top: 6, fontFamily: font.body, fontWeight: 700, fontSize: 10.5, lineHeight: 1 }}>ON</span> : null}
    <span style={{ position: 'absolute', top: 2, left: on ? 20 : 2, width: 20, height: 20, borderRadius: '50%', background: on ? color.ink : color.card, border: '2px solid ' + color.ink, boxSizing: 'border-box' }} />
  </span>
)
export const Header = ({ children }: { children: React.ReactNode }) => (
  <div style={{ padding: '8px 10px 4px', background: color.card, fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.08em', color: color.muted }}>{children}</div>
)

/** The setup sheet (10a2, W9b): every switch as a settings list, DONE in the tray (the screen's). */
export function SetupSheet({ g, jld, revisedCount, wlStats, openLine, onClose, onGame, onBn, onWol, onPrinted, onDraft, onHints, onGrades, onAges, onSalt, onBalanced, onForge, onListed }: {
  g: GameChoices; jld: boolean; revisedCount: number; wlStats: string; openLine: string; onClose: () => void
  onGame: (jld: boolean) => void; onBn: () => void; onWol: () => void; onPrinted: (printed: boolean) => void; onDraft: () => void; onHints: () => void; onGrades?: () => void
  /** War of Light's LANTERN AGES switch (docs/games/wol-ages.md) */
  onAges?: () => void
  /** the SALTROAD switch (docs/games/dc-saltroad.md), a prototype */
  onSalt?: () => void; onListed?: () => void
  /** the BALANCED switch under War of Light (docs/games/dc-wol-balanced.md) */
  onBalanced?: () => void
  /** War of Light's LANTERN FORGE switch (docs/games/dc-war-of-light-forge.md), a prototype */
  onForge?: () => void
}) {
  const tight = viewH() < 700
  const seg = (on: boolean): React.CSSProperties => ({ flex: 1, minWidth: 0, border: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 19, letterSpacing: '.04em',
    background: on ? color.ink : color.card, color: on ? color.card : color.ink, cursor: on ? 'default' : 'pointer', whiteSpace: 'nowrap' })
  const half = (on: boolean, printed: boolean): React.CSSProperties => ({ display: 'flex', alignItems: 'center', gap: 4, padding: '0 9px', border: 0, fontFamily: font.display, fontSize: 14, letterSpacing: '.03em',
    background: on ? (printed ? color.ink : color.lantern) : 'transparent', color: on ? color.white : color.muted, cursor: on ? 'default' : 'pointer' })
  return (
    <div style={{ position: 'fixed', left: 0, right: 0, top: 0, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 68px)', zIndex: 40 }}>
      {/* the dimming stops above the tray, where DONE stays live */}
      <div data-sfx="sheetClose" onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(43,33,25,.55)' }} />
      <div className="dc-anim dc-rise dc-ease-out" style={{ position: 'absolute', left: 0, right: 0, top: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + ' + (tight ? 40 : 96) + 'px)',
        bottom: 0, background: color.card, border: '2.5px solid ' + color.ink, borderBottom: 0, borderRadius: '12px 12px 0 0', boxShadow: '0 -3px 0 ' + color.ink,
        padding: '12px 12px 10px', display: 'flex', flexDirection: 'column', gap: tight ? 6 : 10, overflowY: 'auto', color: color.ink }}>
        <div style={{ flex: 'none', height: 30, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontFamily: font.display, fontSize: 24, letterSpacing: '.04em' }}>SET UP THE GAME</span>
          <button type="button" data-sfx="sheetClose" onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, margin: '-7px -6px -7px 0', border: 0, background: 'transparent', fontFamily: font.body, fontWeight: 700, fontSize: 22, color: color.ink, cursor: 'pointer' }}>×</button>
        </div>
        <div role="radiogroup" aria-label="The game" style={{ flex: 'none', height: 44, display: 'flex', border: '2.5px solid ' + color.ink, borderRadius: 6, overflow: 'hidden', boxShadow: '3px 3px 0 ' + color.ink }}>
          <button type="button" data-sfx="set:base" role="radio" aria-checked={!jld} onClick={jld ? () => onGame(false) : undefined} style={seg(!jld)}>{!jld ? '✓ ' : ''}BASE GAME</button>
          <button type="button" data-sfx="set:jld" role="radio" aria-checked={jld} onClick={jld ? undefined : () => onGame(true)} style={{ ...seg(jld), borderLeft: '2px solid ' + color.ink }}>{jld ? '✓ ' : ''}JUSTICE LEAGUE DARK</button>
        </div>
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', border: '2px solid ' + color.ink, borderRadius: 6, background: color.white, overflow: 'hidden' }}>
          <Header>THE CARDS</Header>
          <Row name={<><LanternRingMark size={15} />BLACKEST NIGHT</>} line={g.wol ? 'Can’t be played with War of Light' : 'The dead rise · 50 cards · 4 heroes'}
            right={<Check on={g.bn} />} off={g.wol} onPress={onBn} sfx={g.bn ? 'toggle' : 'set:bn'} />
          {g.bn ? (
            <Row sub name="BASE SET CARDS" line={`${revisedCount} base cards fixed for Blackest Night`} right={
              <div role="radiogroup" aria-label="Base set cards" style={{ display: 'flex', border: '2px solid ' + color.ink, borderRadius: 6, overflow: 'hidden', flex: 'none', height: 36 }}>
                <button type="button" data-sfx="toggle" role="radio" aria-checked={!g.printed} onClick={() => onPrinted(false)} style={half(!g.printed, false)}><RevisedMark size={12} />REVISED</button>
                <button type="button" data-sfx="toggle" role="radio" aria-checked={g.printed} onClick={() => onPrinted(true)} style={{ ...half(g.printed, true), borderLeft: '2px solid ' + color.ink }}>PRINTED</button>
              </div>} />
          ) : null}
          <Row name={<><WolSetMark size={15} />WAR OF LIGHT</>} line={g.bn ? 'Can’t be played with Blackest Night' : 'Every Corps at war. Played on its own · ' + wlStats}
            right={<Check on={g.wol && !g.salt && !g.balanced && !g.forge} />} off={g.bn} onPress={onWol} sfx={g.wol ? 'toggle' : 'set:wol'} />
          {onBalanced ? <Row name={<><WolSetMark size={15} />EMERALD DAWN</>} line={g.bn ? 'Can’t be played with Blackest Night' : 'The war after: Batteries, Will and Super-Villains of its own. Played on its own'}
            right={<Check on={g.wol && !!g.balanced} />} off={g.bn} onPress={onBalanced} sfx={g.balanced ? 'toggle' : 'set:wol'} /> : null}
          {g.wol && !g.salt && !g.balanced && onAges ? <Row sub name="LANTERN AGES" line="Prototype · drafted from a pyramid in three Ages: take 2 a turn, or burn one for +2 Power" right={<Switch on={!!g.ages} />} onPress={onAges} /> : null}
          {g.wol && !g.salt && !g.balanced && onForge ? <Row sub name={<><BatteryMark size={15} />LANTERN FORGE</>} line="Prototype · an engine builder: charge cards into your Power Battery, and your keywords run it every turn" right={<Switch on={!!g.forge} />} onPress={onForge} /> : null}
          {onSalt ? <Row name={<><SaltSetMark size={15} />SALTROAD</>} line={g.bn ? 'Can’t be played with Blackest Night' : 'Prototype · our own world: desert caravans, Omens and Legend, on the War of Light engine'}
            right={<Check on={!!g.salt} />} off={g.bn} onPress={onSalt} sfx={g.salt ? 'toggle' : 'set:wol'} /> : null}
          <Header>THE TABLE</Header>
          {g.wol && g.balanced ? null : <Row name={g.salt ? 'MASTER DRAFT' : g.wol ? 'COMMANDER DRAFT' : 'HERO DRAFT'} line={g.salt ? 'Players + 1 Caravan Masters, pick in turn' : g.wol ? 'Players + 1 commanders, pick in turn' : 'Players + 1 heroes, pick in turn'} right={<Switch on={g.draft} />} onPress={onDraft} />}
          {/* War of Light or the plain base set: the sets with a Champion net, each room's advice from its own set's */}
          {!jld && !g.bn && !g.ages && !g.salt && !g.balanced && !g.forge ? <Row name="CHAMPION HINTS" line="Everyone sees the Champion bot’s top 3 moves (tap one for why), and a bar of everyone’s chance to win" right={<Switch on={g.hints} />} onPress={onHints} /> : null}
          {!jld && !g.bn && !g.ages && !g.salt && !g.balanced && !g.forge && onGrades ? <Row name="MOVE GRADES" line="After each move you make, a mark like a chess bot’s: Best, Good, Mistake, Blunder…, and your 3 biggest mistakes when the game ends" right={<Switch on={!!g.grades} />} onPress={onGrades} /> : null}
          <Row name="OPEN ROOM" line={openLine} right={<Switch on={g.listed} />} {...(onListed ? { onPress: onListed } : {})} />
        </div>
      </div>
    </div>
  )
}
