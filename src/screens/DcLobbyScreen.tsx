import { useLayoutEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { DcFrame, Label } from '../components/dc/Frame'
import { BottomBar, PrimaryButton, SecondaryButton, WaitingButton } from '../components/dc/BottomBar'
import { color, font, night, onGround, shadow } from '../components/dc/tokens'
import { DcNight } from '../components/dc/night'
import type { DcLength, DcSet } from '../types/dc'
import { DC_MIN_PLAYERS, dcMaxPlayers, dcPatch, nemesisCounts, setDcBaseOptions, setDcOptions, startDc } from '../utils/dcLogic'
import { RwTheme } from '../components/dc/rework/theme'
import { RwLobbyView } from '../components/dc/rework/RwLobby'
import { useIsAway } from '../design/roomCodeContext'
import { ListedChip, ListingRow } from '../components/openRooms/Listing'
import type { ListingSkin } from '../components/openRooms/Listing'

type GameHook = ReturnType<typeof useGame>

/** Open rooms in the comic's paper and ink (the chip on white; the row on the page, or on the night edition's ground). */
const DC_LISTING: ListingSkin = { font: font.body, surface: color.white, under: color.ink, ink: color.ink, accent: color.ink }
const DC_LISTING_NIGHT: ListingSkin = { font: font.body, surface: color.white, under: '#000', ink: color.card, accent: night.mystic }

/**
 * The DC Deck-Building Game's lobby (HANDOFF_DC.md S1): the masthead, the room code to read out, the seats, and Start
 * for the host once two to five are here. Heroes are dealt at Start (the reveal is the game screen's, 1c). The host
 * picks the set, Base set or Justice League Dark, and for Justice League Dark the length (final_A/dc-jld/README.md
 * 01); choosing Justice League Dark turns the lobby to the night edition at once. Guests see the choice, read-only.
 */
export function DcLobbyScreen({ game }: { game: GameHook }) {
  const { dcGameState: gs, dcAmHost, myPlayerId, updateRoomPaths, leaveGame, closeRoom } = game
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [error, setError] = useState<string | undefined>()
  const isAway = useIsAway()
  if (!gs) return null
  const seats = gs.seatOrder.filter(id => gs.players[id])
  const jld = gs.set === 'jld'
  const rework = gs.set === 'rework'
  // the Rework seats six; the base set and Justice League Dark five
  const max = dcMaxPlayers(gs.set)
  const open = Math.max(0, max - seats.length)

  async function choose(set: DcSet, length?: DcLength) {
    if (!gs || !dcAmHost) return
    const next = setDcOptions(gs, set, length)
    if (next) await updateRoomPaths(dcPatch(gs, next))
  }
  // the base set's: Blackest Night shuffled in (always drafted), and the hero draft
  async function chooseBase(o: { bn?: boolean; draft?: boolean }) {
    if (!gs || !dcAmHost) return
    const next = setDcBaseOptions(gs, o)
    if (next) await updateRoomPaths(dcPatch(gs, next))
  }
  const drafting = !!(gs.bn || gs.draft)
  const lengths: [DcLength, string, string][] = (() => {
    const total = (l: DcLength) => nemesisCounts(l, Math.max(2, seats.length)).reduce((a, b) => a + b, 0)
    const five = seats.length >= 5 ? ' · one fewer L3' : ''
    return [
      ['standard', 'STANDARD', total('standard') + ' villains · L1–4' + five],
      ['short', 'SHORT', total('short') + ' · no Level 4'],
      ['extended', 'EXTENDED', total('extended') + ' · +1 L2, +1 L3'],
    ]
  })()

  async function start() {
    if (!gs) return
    const next = startDc(gs)
    if (!next) { setError(`Two to ${max} players are needed to start${seats.length > max ? ' this set' : ''}.`); return }
    setError(undefined)
    // a new game starts with an empty CHAT (the last game's messages were kept for it)
    void game.dcTalk?.clearChat().catch(() => {})
    try { await updateRoomPaths(dcPatch(gs, next)) } catch { setError('Couldn’t start the game. Check your connection and try again.') }
  }

  // the Rework: its own lobby in Direct Edition (design_handoff_rework 01–02)
  if (rework) {
    const hostId = seats.find(id => gs.players[id].isHost) ?? seats[0]
    return (
      <RwTheme>
        <RwLobbyView code={gs.roomCode} max={max} host={dcAmHost} hostName={gs.players[hostId]?.name ?? 'the host'} error={error}
          seats={seats.map(id => ({ id, name: gs.players[id].name, you: id === myPlayerId, host: !!gs.players[id].isHost, away: isAway(id) }))}
          onLeave={() => setConfirming(dcAmHost ? 'close' : 'leave')} onStart={start} />
        {confirming && (
          <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
            onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
        )}
      </RwTheme>
    )
  }

  return (
    <DcNight.Provider value={jld}>
    <DcFrame>
      {/* Masthead: the price box and the title */}
      {/* the night edition: a full-bleed band from the top of the screen, with a mystic rule under it (README 01) */}
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, height: 43,
        ...(jld ? { margin: 'calc(-5px - var(--pg-safe-top, env(safe-area-inset-top, 0px))) -12px 0', padding: 'calc(5px + var(--pg-safe-top, env(safe-area-inset-top, 0px))) 12px 8px',
          background: night.band, borderBottom: '2px solid ' + night.mystic, color: color.card } : {}) }}>
        <div style={{ color: color.ink, flex: 'none', background: color.white, border: '2px solid ' + color.ink, padding: '3px 6px', textAlign: 'center', lineHeight: 1 }}>
          <div style={{ fontFamily: font.display, fontSize: 18 }}>2–{max}</div>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em' }}>{rework ? 'PLAYERS' : 'HEROES'}</div>
        </div>
        <div style={{ fontFamily: font.display, fontSize: 30, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{rework ? 'THE REWORK' : 'DC DECK-BUILDING'}</div>
        {/* Open rooms: the Listed chip after the lobby's name */}
        <ListedChip skin={DC_LISTING} />
      </div>

      {/* The room code */}
      <div style={{ color: color.ink, flex: 'none', margin: '0 -1px', background: color.white, border: '2.5px solid ' + color.ink, boxShadow: '4px 4px 0 ' + color.ink,
        transform: 'rotate(-1deg)', padding: '10px 12px 12px', textAlign: 'center' }}>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, letterSpacing: '.12em' }}>ROOM CODE</div>
        <FitCode code={gs.roomCode} />
      </div>

      <Label note={jld ? 'Each is dealt 2 characters at Start' : rework ? 'Each drafts 2 Backstories at Start' : drafting ? 'Heroes are drafted at Start' : 'Heroes are dealt at Start'}>AT THE TABLE · {seats.length} OF {max}</Label>

      {/* Seats (flex) */}
      <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto' }}>
        {seats.map(id => {
          const p = gs.players[id]
          const you = id === myPlayerId
          const away = p.connected === false
          return (
            <div key={id} style={{ flex: '1 1 0', minHeight: 44, maxHeight: 62, display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px',
              background: color.card, color: color.ink, border: '2px ' + (away ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 5, boxShadow: away ? 'none' : shadow.tile }}>
              <div style={{ width: 34, height: 34, flex: 'none', borderRadius: '50%', background: you ? color.gold : color.ink, color: you ? color.ink : color.card,
                border: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 19 }}>
                {(p.name.trim()[0] ?? '?').toUpperCase()}
              </div>
              <div style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 21, letterSpacing: '.03em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {p.name.toUpperCase()}
              </div>
              {you || p.isHost ? (
                <div style={{ flex: 'none', background: color.ink, color: color.card, fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.06em', padding: '3px 6px' }}>
                  {[you ? 'YOU' : '', p.isHost ? 'HOST' : ''].filter(Boolean).join(' · ')}
                </div>
              ) : null}
              <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 12.5, color: away ? color.ink : color.muted }}>
                {away ? 'AWAY' : '✓ Here'}
              </div>
            </div>
          )
        })}
        {Array.from({ length: open }, (_, i) => (
          <div key={'open' + i} style={{ flex: '1 1 0', minHeight: 44, maxHeight: 62, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '0 12px',
            border: '2px dashed ' + onGround.dash, borderRadius: 5, color: onGround.muted }}>
            <div style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.04em' }}>SEAT OPEN</div>
            {i === 0 ? <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5 }}>Share the code to fill it</div> : null}
          </div>
        ))}
      </div>

      {/* Open rooms: the listing switch (host) or the read-only listed row, first above the settings */}
      <ListingRow skin={jld ? DC_LISTING_NIGHT : DC_LISTING} style={{ flex: 'none', minHeight: 56 }} />
      {/* The set, and Justice League Dark's length: the host's to choose */}
      {/* the Rework is a game of its own (gameType 'dcRework'): no set to choose */}
      {rework ? null : <Segments label="Choose the set" readOnly={!dcAmHost} height={44} night={jld}
        items={[{ id: 'base', label: 'BASE SET', on: !jld }, { id: 'jld', label: 'JUSTICE LEAGUE DARK', on: jld }]}
        onPick={id => void choose(id as DcSet)} />}
      {jld ? (
        <Segments label="Game length" readOnly={!dcAmHost} height={52} night
          items={lengths.map(([id, label, sub]) => ({ id, label, sub, on: (gs.length ?? 'standard') === id }))}
          onPick={id => void choose('jld', id as DcLength)} />
      ) : null}
      {/* the base set: Blackest Night, and how heroes are given out (the expansion always drafts) */}
      {!jld && !rework ? <>
        <Segments label="Expansion" readOnly={!dcAmHost} height={44} night={false}
          items={[{ id: 'off', label: 'NO EXPANSION', on: !gs.bn }, { id: 'bn', label: 'BLACKEST NIGHT', sub: '+46 cards · 2 heroes', on: !!gs.bn }]}
          onPick={id => void chooseBase({ bn: id === 'bn' })} />
        <Segments label="Heroes" readOnly={!dcAmHost || !!gs.bn} height={44} night={false}
          items={[{ id: 'dealt', label: 'HEROES DEALT', on: !drafting }, { id: 'draft', label: 'HERO DRAFT', sub: 'first pick plays last', on: drafting }]}
          onPick={id => void chooseBase({ draft: id === 'draft' })} />
      </> : null}
      {!dcAmHost && !rework ? <div style={{ flex: 'none', marginTop: -4, fontFamily: font.body, fontWeight: 600, fontSize: 12, color: onGround.muted }}>The host picks the set</div> : null}

      {error ? <div role="alert" style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.stamp }}>{error}</div> : null}

      <BottomBar>
        <SecondaryButton onPress={() => setConfirming(dcAmHost ? 'close' : 'leave')}>Leave</SecondaryButton>
        {dcAmHost
          ? (seats.length >= DC_MIN_PLAYERS
              ? <PrimaryButton onPress={start}>START · {seats.length} PLAYERS</PrimaryButton>
              : <WaitingButton>WAITING FOR PLAYERS</WaitingButton>)
          : <WaitingButton>THE HOST STARTS</WaitingButton>}
      </BottomBar>

      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </DcFrame>
    </DcNight.Provider>
  )
}

/** A segmented control: one bordered strip, the chosen segment filled (gold for the base set, mystic for the night
 *  edition). Read-only for guests. */
function Segments({ label, items, onPick, readOnly, height, night: dark }: {
  label: string; items: { id: string; label: string; sub?: string; on: boolean }[]; onPick: (id: string) => void; readOnly: boolean; height: number; night: boolean
}) {
  return (
    <div role="radiogroup" aria-label={label} style={{ flex: 'none', display: 'flex', height, border: '2.5px solid ' + color.ink, borderRadius: 6, boxShadow: '3px 3px 0 ' + (dark ? '#000' : color.ink), overflow: 'hidden',
      background: dark ? night.band : color.card }}>
      {items.map((it, i) => (
        <button key={it.id} role="radio" aria-checked={it.on} disabled={readOnly} onClick={readOnly || it.on ? undefined : () => onPick(it.id)}
          style={{ flex: 1, minWidth: 0, padding: '0 4px', borderLeft: i ? '2px solid ' + color.ink : 0, border: 0, ...(i ? { borderLeft: '2px solid ' + color.ink } : {}),
            background: it.on ? (dark ? night.mysticDeep : color.gold) : 'transparent', color: it.on ? (dark ? color.white : color.ink) : dark ? color.mutedOnInk : color.ink,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: readOnly ? 'default' : 'pointer', opacity: readOnly && !it.on ? 0.7 : 1 }}>
          <span style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{it.label}</span>
          {it.sub ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 10.5, lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{it.sub}</span> : null}
        </button>
      ))}
    </div>
  )
}

/** The room code as big as design drew it (96), smaller when it doesn't fit the box: a wide code (W, M) ran off a
 *  375-wide phone. Measured again on a resize and once the fonts load. */
function FitCode({ code }: { code: string }) {
  const box = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const [size, setSize] = useState(96)
  useLayoutEffect(() => {
    const fit = () => {
      const b = box.current, t = text.current
      if (!b || !t) return
      // the text's width at 96, from its width at the size it has now
      const at96 = t.getBoundingClientRect().width * 96 / parseFloat(getComputedStyle(t).fontSize)
      setSize(Math.min(96, Math.floor(96 * b.clientWidth / at96)))
    }
    fit()
    void document.fonts?.ready.then(fit)
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [code])
  return (
    <div ref={box} style={{ fontFamily: font.display, fontSize: size, lineHeight: 0.95, letterSpacing: '.14em', whiteSpace: 'nowrap', minHeight: 96 * 0.95,
      display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span ref={text} style={{ paddingLeft: '.14em' }}>{code}</span>
    </div>
  )
}
