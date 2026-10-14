// Harmonies: the lobby, "the open box" (final_A/harmonies/HANDOFF_HARMONIES.md §4).
// The game's box lies open on the table (lobby2 style: an object in its own colours). Inside, on the card insert:
// the room code printed on the rules sheet, the cloth bag, and the player boards in their slots — the seats.
//   a player's board: their disc on it, their name (YOU: the Highlighter "You" plate, as on every paper surface)
//   a bot's board: the bot's face, its name and its level (1–3 leaves + the word); the host taps it to change or remove
//   an empty slot: dashed; the host's says "Add a bot"
//   an away player: dimmed, "Away"; the host taps it to put a bot in their seat
// Players join by code; seats fill in join order. Nothing here scrolls: four seats sit two by two, and six (#127)
// sit three by two at a smaller size.

import type { CSSProperties, ReactNode } from 'react'
import { T, inkA } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'
import { Icon } from '../../design/icons'
import { CodeBlock, JoinedRow } from '../../design/components'
import type { BoardSide } from '../../types/harmonies'
import { BOT_LEVELS } from './art'
import { boardLayout, hexPath } from './hexGrid'
import { PlayerAvatar } from './Table'
import type { SeatView } from './Table'

/** The box and its insert. Text on the insert is ink (13.0 : 1) or inkSoft (6.1 : 1). */
export const BOX = {
  wall: '#56632A',        // the box's printed wall (moss; the meadow back is printed on it)
  wallEdge: '#323B14',    // its top edge and thickness
  insert: '#E7DEC6',      // the card insert. ink 13.0 · inkSoft 6.1
  insertShade: '#D3C8AA', // the slots pressed into it
  ink: '#1F1A15',
  inkSoft: '#544A38',
  slot: '#C9BD9C',        // an empty board slot's floor (non-text)
  board: '#1A1D10',       // a player board in its slot (= BOARD.frame)
  boardSocket: '#2C3218',
} as const

export interface LobbySeat extends SeatView {
  /** empty slot */
  empty?: boolean
}

function LevelLeaves({ n, colour = BOX.ink }: { n: number; colour?: string }) {
  return (
    <span aria-hidden style={{ display: 'flex', gap: 1 }}>
      {[1, 2, 3].map(k => (
        <svg key={k} width="10" height="10" viewBox="0 0 24 24" style={{ display: 'block' }}>
          <path d="M5 19C5 10.5 10.5 5 19 5c0 8.5-5.5 14-14 14z" fill={k <= n ? colour : 'none'} stroke={colour} strokeWidth={2.4} strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  )
}

/** A small empty board of the chosen side, as the seat's ground. */
function SlotBoard({ side, w }: { side: BoardSide; w: number }) {
  // fit the slot: at most w wide and 70 tall (side A ends up hex 8, side B hex 10)
  const s = Math.min(w / (side === 'A' ? 8 : 11), 70 / (Math.sqrt(3) * (side === 'A' ? 5 : 4)))
  const L = boardLayout(side, s)
  return (
    <svg width={L.width + 8} height={L.height + 8} viewBox={`-4 -4 ${L.width + 8} ${L.height + 8}`} aria-hidden style={{ display: 'block' }}>
      <rect x={-4} y={-4} width={L.width + 8} height={L.height + 8} rx={5} fill={BOX.board} />
      {L.spaces.map(sp => <path key={sp.i} d={hexPath(s, 0.7)} transform={`translate(${sp.x} ${sp.y})`} fill={BOX.boardSocket} />)}
    </svg>
  )
}

export function seatSummary(s: LobbySeat): string {
  if (s.empty) return 'Empty seat'
  if (s.bot) return `${s.name}, ${BOT_LEVELS[s.bot].label.toLowerCase()} bot`
  return `${s.name}${s.you ? ', you' : ''}${s.away ? ', away' : ''}`
}

/** One seat: a board in its slot with the player on it. */
export function SeatSlot({ seat, side, isHost, onTap, fresh, compact }: { seat: LobbySeat; side: BoardSide; isHost: boolean; onTap?: () => void; fresh?: boolean; compact?: boolean }) {
  const { lamp } = useGameTheme()
  const tappable = !!onTap && (seat.empty ? isHost : isHost && (!!seat.bot || !!seat.away))
  const body: ReactNode = (
    <>
      <span style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: compact ? 62 : 84,
        borderRadius: 8, background: BOX.insertShade, boxShadow: `inset 0 2px 0 ${inkA(0.18)}` }}>
        {!seat.empty && <span style={{ opacity: seat.away ? 0.5 : 1 }}><SlotBoard side={side} w={compact ? 76 : 104} /></span>}
        {seat.empty
          ? <span style={{ position: 'absolute', inset: 6, borderRadius: 6, border: `1.5px dashed ${BOX.inkSoft}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, ...T.label, color: BOX.inkSoft }}>
              {isHost ? <><Icon name="plus" size={18} color={BOX.ink} /><span style={{ color: BOX.ink }}>{compact ? 'Bot' : 'Add a bot'}</span></> : 'Open'}
            </span>
          : <span className={fresh ? 'pg-seat-drop' : undefined} style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}>
              <PlayerAvatar seat={{ ...seat, mark: undefined, playing: false }} size={compact ? 32 : 40} behind={BOX.board} />
            </span>}
      </span>
      {!seat.empty && (
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 7, height: 18 }}>
          {seat.you
            ? <span style={{ height: 16, padding: '0 8px', borderRadius: 999, background: lamp.you, color: lamp.onYou, fontSize: 12, lineHeight: '16px', fontWeight: 720 }}>You</span>
            : <span style={{ ...T.label, fontWeight: 620, color: BOX.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: compact ? 64 : 110 }}>{seat.name}</span>}
          {seat.bot && !compact && <span style={{ display: 'flex', alignItems: 'center', gap: 4, ...T.small, color: BOX.inkSoft }}><LevelLeaves n={BOT_LEVELS[seat.bot].leaves} />{BOT_LEVELS[seat.bot].label}</span>}
          {seat.away && <span style={{ ...T.small, color: BOX.inkSoft }}>Away</span>}
          {tappable && <Icon name="chevron" size={14} color={BOX.inkSoft} />}
        </span>
      )}
    </>
  )
  const style: CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'stretch', minWidth: 0, background: 'transparent', padding: 0, textAlign: 'center' }
  const label = seat.empty ? (isHost ? 'Empty seat. Add a bot' : 'Empty seat')
    : seat.bot && isHost ? `${seatSummary(seat)}. Change or remove` : seat.away && isHost ? `${seatSummary(seat)}. Replace with a bot` : seatSummary(seat)
  return tappable
    ? <button type="button" className="pg-focus pg-press" onClick={onTap} aria-label={label} style={{ ...style, touchAction: 'manipulation' }}>{body}</button>
    : <div role="img" aria-label={label} style={style}>{body}</div>
}

/** The whole scene: goes in LobbyLayout's `scene`. */
export function HarmoniesLobbyScene({ code, joined, note, seats, side, isHost, onSeat, bagCount = 120 }: {
  code: string; joined: number; note?: string
  /** one per seat (four, or six): filled seats first, then empty slots */
  seats: LobbySeat[]; side: BoardSide; isHost: boolean
  onSeat?: (index: number) => void
  bagCount?: number
}) {
  return (
    <div data-part="object" style={{ flex: 1, minHeight: 0, margin: '10px 12px 0', display: 'flex', flexDirection: 'column' }}>
      {/* the box: printed moss walls round a card insert */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0, borderRadius: 10, background: BOX.wall, padding: 9, boxShadow: `0 4px 0 ${BOX.wallEdge}, inset 0 0 0 2px ${BOX.wallEdge}`, display: 'flex', flexDirection: 'column' }}>
        <svg aria-hidden width="100%" height="100%" style={{ position: 'absolute', inset: 0, borderRadius: 10, opacity: 0.28 }}>
          <defs><pattern id="hm-box-leaves" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M2 7c0-3.2 2-5.2 5.2-5.2 0 3.2-2 5.2-5.2 5.2zM14 15c0-3.2-2-5.2-5.2-5.2 0 3.2 2 5.2 5.2 5.2z" fill="#B7C86B" /></pattern></defs>
          <rect width="100%" height="100%" fill="url(#hm-box-leaves)" />
        </svg>
        <div style={{ position: 'relative', flex: 1, minHeight: 0, borderRadius: 5, background: BOX.insert, padding: '12px 12px 10px', display: 'flex', flexDirection: 'column', boxShadow: `inset 0 0 0 1px ${inkA(0.12)}` }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0 }}><CodeBlock code={code} rangeText="1 to 6 players" tone="ink" ink={BOX.ink} labelColor={BOX.inkSoft} /></div>
            <BagOnInsert count={bagCount} />
          </div>
          <JoinedRow joined={joined} note={note} strong={BOX.ink} color={BOX.inkSoft} style={{ marginTop: 10 }} />
          <div data-part="seats" style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: seats.length > 4 ? '1fr 1fr 1fr' : '1fr 1fr', gridAutoRows: 'min-content', alignContent: 'center', gap: '12px 10px', paddingTop: 10 }}>
            {seats.map((s, i) => <SeatSlot key={s.id} seat={s} side={side} isHost={isHost} compact={seats.length > 4} onTap={onSeat ? () => onSeat(i) : undefined} />)}
          </div>
        </div>
      </div>
    </div>
  )
}

function BagOnInsert({ count }: { count: number }) {
  return (
    <div role="img" aria-label={`The bag: ${count} tokens`} style={{ width: 56, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <svg width="46" height="50" viewBox="0 0 30 32" aria-hidden style={{ display: 'block' }}>
        <path d="M9 9C3 14 2 22 4 27c1.5 3 6 4 11 4s9.5-1 11-4c2-5 1-13-5-18z" fill="#6E5A3E" stroke="rgba(0,0,0,.45)" strokeWidth="1" />
        <path d="M9 9c3 1.5 9 1.5 12 0M10.5 9.5L8 3.5M19.5 9.5L22 3.5M8 3.5c3 1.4 11 1.4 14 0" fill="none" stroke="#D8C59E" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="11" cy="20" r="2.4" fill="#58A4E2" /><circle cx="16" cy="22.5" r="2.4" fill="#62BC63" /><circle cx="20.5" cy="19" r="2.4" fill="#E0AE45" />
      </svg>
      <span style={{ ...T.small, fontSize: 12, lineHeight: '14px', color: BOX.inkSoft }}>{count} tokens</span>
    </div>
  )
}
