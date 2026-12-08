// The DC Deck-Building Game, from the side of the table (docs/spectate-leaderboards-plan.md, step 6): the game's own
// presentational components (the Line-Up, the stacks, the seats, the card and hero covers) drawn from the public view's
// board. A watcher follows whoever is playing (their hero, Locations, the cards played this turn) and can tap any seat
// to look at another; "Follow turn" goes back. Hands, decks and discards are counts only, as at a real table.
// Nothing here writes anything.
import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { DcWatch as DcWatchTable } from '../../utils/spectate/boards/dc'
import { dcCard } from '../../data/dcCards'
import { setRevisedView } from '../../data/dcBnRevised'
import { DcNight } from '../../components/dc/night'
import { DcFrame, Pill } from '../../components/dc/Frame'
import { PlayerStrip } from '../../components/dc/PlayerStrip'
import type { Seat } from '../../components/dc/PlayerStrip'
import { LineUp, LineUpGrid } from '../../components/dc/LineUp'
import type { LineUpProps, LineUpSlot } from '../../components/dc/LineUp'
import { LocationChips } from '../../components/dc/LocationChips'
import { StacksRow } from '../../components/dc/JldViews'
import { CardFace } from '../../components/dc/CardFace'
import { BottomBar, PrimaryButton, SecondaryButton, WaitingButton } from '../../components/dc/BottomBar'
import { PowerBurst } from '../../components/dc/marks'
import { CardView, HeroView } from '../../components/dc/Views'
import { faceOf, heroName, heroText, setWolView } from '../../components/dc/view'
import { WL_RULES } from '../../utils/dcLogic'
import type { HeroId } from '../../components/dc/types'
import { color, font, night, onGround, radius, shadow } from '../../components/dc/tokens'
import { watchLabel } from '../../components/WatchChip'
import { useFollow } from './follow'

type Sheet = { kind: 'card'; id: string; where: string } | { kind: 'hero'; id: string; frozen: boolean } | { kind: 'menu' }

const initialOf = (name: string) => (name.trim()[0] ?? '?').toUpperCase()
/** A name in the 58-wide played row: its longest word fits the ~50px of the strip (VULNERABILITY goes small, Punch stays 12.5) */
const miniName = (name: string) => Math.max(7.5, Math.min(12.5, Math.floor(50 / 0.55 / Math.max(1, ...name.split(/\s+/).map(x => x.length)) * 10) / 10))
const safe = <T,>(f: () => T, fallback: T): T => { try { return f() } catch { return fallback } }

/** The Line-Up as a watcher gets it: read-only, so no Power, no BUY. */
function lineUpOf(w: DcWatchTable): LineUpProps {
  const top = w.sv
  return {
    slots: w.lineUp.map((c): LineUpSlot => (c ? { kind: 'card', card: faceOf(c) } : { kind: 'gap', note: 'Refills at end of turn' })),
    readOnly: true,
    kick: { count: w.kicks, cost: 3 },
    superVillain: w.svLeft > 0 ? { count: w.svLeft, cost: top ? w.svCost ?? dcCard(top).cost : 0, faceDown: !top, ...(top ? { card: { ...faceOf(top), cost: w.svCost ?? dcCard(top).cost } } : {}),
      ...(top && w.wol ? { ...(w.balanced ? { ...(w.svMenace ? { menace: w.svMenace } : {}) } : { weaponVp: WL_RULES.weaponVp }), surcharge: w.svExtra,
        chips: [...(w.svMenace ? [{ text: `MENACE +${w.svMenace}` }] : []), ...(w.passive?.id === 'krona' ? [{ text: `CLOCK ${w.passive.clock ?? 0}/${WL_RULES.kronaClock}`, warn: (w.passive.clock ?? 0) >= WL_RULES.kronaClock - 1 }] : []), ...(w.passive?.possessed ? [{ text: 'POSSESSED' }] : []), ...(w.passive?.dark?.length ? [{ text: `DARK · ${w.passive.dark.map(c => c.toUpperCase()).join(' ')}`, warn: true }] : [])] } : {}) } : null,
    weaknessCount: w.weaknesses, mainDeckCount: w.mainDeck,
    ...(w.wol ? { kickCard: { id: 'wlVp', name: '1 VP', text: 'Not in deck', empty: 'No VP left to buy' } } : {}),
    ...(w.jld ? { kickCard: { id: 'mysticRitual', name: 'Mystic Ritual', text: '+2 Power · Surge', empty: 'No Mystic Rituals left' }, zone: { count: w.zone, onOpen: () => undefined } } : {}),
  }
}

export function DcWatch({ w, watchers, onLeave, onTable }: { w: DcWatchTable; code: string; watchers: number; onLeave: () => void; onTable: () => void }) {
  // the faces read the revised base set in a Blackest Night game, and War of Light's plain cards, before anything is drawn
  setRevisedView(w.bn && !w.printed)
  setWolView(w.wol, undefined, w.weapons)
  const { shown, following, onPick, follow } = useFollow(w.turn, w.order)
  const [sheet, setSheet] = useState<Sheet | null>(null)

  const seat = w.seats[shown]
  const turnSeat = w.seats[w.turn]
  if (!seat || !turnSeat) return null
  const onTurnSeat = shown === w.turn
  const dark = w.jld

  const seats: Seat[] = w.order.map(id => {
    const s = w.seats[id]
    return {
      id, name: s.name, initial: initialOf(s.name), isTurn: id === w.turn, away: s.away || s.out,
      ...(s.hero ? { hero: s.hero as HeroId, heroName: safe(() => heroName(s.hero!), '') } : {}),
      heroFaceDown: s.heroDown,
      ...(s.sealed !== undefined ? { sealed: s.sealed } : w.jld ? { sealed: 0 } : {}),
      ...((w.bn || w.wol) ? { crypt: s.crypt ?? 0 } : {}),
    }
  })

  const hero = seat.hero ? safe(() => heroName(seat.hero!), '') : ''
  const counts = `Hand ${seat.hand} · Deck ${seat.deck} · Discard ${seat.discard}` + (seat.sealed ? ` · Sealed ${seat.sealed}` : '') + (seat.crypt ? ` · Crypt ${seat.crypt}` : '')
  const line = [hero, counts].filter(Boolean).join(' · ')
  const lineUp = lineUpOf(w)
  lineUp.onOpen = target => {
    const id = target === 'kick' ? (w.jld ? 'mysticRitual' : w.wol ? 'wlVp' : 'kick') : target === 'superVillain' ? w.sv : w.lineUp[target]
    if (id) setSheet({ kind: 'card', id, where: target === 'kick' ? 'THE STACKS' : target === 'superVillain' ? 'THE SUPER-VILLAIN' : 'THE LINE-UP' })
  }
  const openLoc = (id: string) => setSheet({ kind: 'card', id, where: `${seat.name.toUpperCase()}’S LOCATIONS` })
  const locations = seat.locations.map(id => faceOf(id))

  const band: CSSProperties = { flex: 'none', margin: '0 -12px', height: 104, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', overflowX: 'auto',
    background: dark ? night.band : color.ink, borderTop: '2px solid ' + (dark ? night.mystic : color.gold), borderBottom: '2px solid ' + (dark ? night.mystic : color.gold) }
  const cardRead = sheet?.kind === 'card' ? safe(() => faceOf(sheet.id, false), null) : null

  return (
    <DcNight.Provider value={dark}>
      <DcFrame>
        <PlayerStrip seats={seats} onSeatPress={onPick} selected={shown} />
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, minHeight: 54 }}>
          <button onClick={() => seat.hero && setSheet({ kind: 'hero', id: seat.hero, frozen: seat.heroDown })} disabled={!seat.hero} aria-label={seat.hero ? `${seat.name}: read ${hero}` : seat.name}
            style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 0, background: 'transparent', border: 0, textAlign: 'left', color: 'inherit', cursor: seat.hero ? 'pointer' : 'default' }}>
            <span style={{ fontFamily: font.display, fontSize: 30, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {onTurnSeat ? '▶ ' : ''}{seat.name.toUpperCase()}{onTurnSeat ? '’S TURN' : ''}{seat.away ? ' · AWAY' : ''}
            </span>
            <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5, color: onGround.muted, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{line}</span>
          </button>
          {!following && <Pill onPress={follow}>Follow turn</Pill>}
        </div>
        <LocationChips locations={locations} onOpen={openLoc} label={['IN FRONT', 'OF THEM']} />
        {onTurnSeat ? (
          <div style={band} aria-label={`${seat.name} has played ${seat.played.length} this turn`}>
            {seat.played.length === 0
              ? <div style={{ fontFamily: font.display, fontSize: 20, letterSpacing: '.04em', color: color.mutedOnInk, whiteSpace: 'nowrap' }}>NOTHING PLAYED YET</div>
              : seat.played.map((id, i) => {
                  const face = safe(() => faceOf(id), null)
                  return face && (
                    <button key={id + i} onClick={() => setSheet({ kind: 'card', id, where: 'PLAYED THIS TURN' })} aria-label={`${face.name}, played`}
                      style={{ flex: 'none', padding: 0, border: 0, background: 'transparent', borderRadius: 4, boxShadow: '2px 2px 0 #000', cursor: 'pointer' }}>
                      <CardFace card={face} variant="mini" nameSize={miniName(face.name)} style={{ width: 58, height: 86 }} />
                    </button>
                  )
                })}
            <div style={{ flex: 1 }} />
            <PowerBurst value={w.power} size={72} />
          </div>
        ) : null}
        {w.jld ? (
          <>
            <LineUpGrid {...lineUp} />
            <StacksRow
              sv={w.svLeft > 0 ? { card: w.sv ? faceOf(w.sv) : undefined, faceDown: !w.sv, cost: w.sv ? dcCard(w.sv).cost : '?', count: w.svLeft, affordable: false } : null}
              ritual={w.kicks > 0 ? { face: faceOf('mysticRitual'), count: w.kicks, affordable: false } : null}
              zone={w.zone} power={w.power}
              onOpen={what => { if (what === 'kick') lineUp.onOpen?.('kick'); else if (what === 'superVillain') lineUp.onOpen?.('superVillain') }} />
          </>
        ) : <LineUp {...lineUp} />}
        <BottomBar>
          <SecondaryButton onPress={() => setSheet({ kind: 'menu' })}>☰ Menu</SecondaryButton>
          <WaitingButton>{turnSeat.name.toUpperCase()}’S TURN{onTurnSeat ? '' : ' · FOLLOW'}</WaitingButton>
        </BottomBar>
      </DcFrame>

      {sheet?.kind === 'card' && cardRead && <CardView card={cardRead} where={sheet.where} power={w.power} noTopBack onBack={() => setSheet(null)} />}
      {sheet?.kind === 'hero' && (
        <HeroView hero={sheet.id as HeroId} heroName={safe(() => heroName(sheet.id), '')} ability={safe(() => heroText(sheet.id), '')} frozen={sheet.frozen} noTopBack title="THEIR HERO" onBack={() => setSheet(null)} />
      )}
      {sheet?.kind === 'menu' && (
        <div role="dialog" aria-label="Watching" style={{ position: 'fixed', inset: 0, zIndex: 46 }}>
          <DcFrame>
            <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, height: 40 }}>
              <div style={{ flex: 1, fontFamily: font.display, fontSize: 26, letterSpacing: '.05em' }}>WATCHING</div>
            </div>
            <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 6 }}>
              <p style={{ margin: 0, fontFamily: font.body, fontWeight: 600, fontSize: 14, lineHeight: 1.3 }}>
                {watchLabel({ watchers: Math.max(1, watchers), off: false })}. You follow whoever is playing; tap a player to look at their table. Hands and decks stay hidden: only their sizes show.
              </p>
              {[
                { label: 'SCORES AND WHAT HAPPENED', note: 'The list of players and the log of plays.', go: () => { setSheet(null); onTable() }, danger: false },
                { label: 'STOP WATCHING', note: 'Back to the games.', go: onLeave, danger: true },
              ].map(it => (
                <button key={it.label} onClick={it.go} style={{ minHeight: 60, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 2, padding: '8px 14px', textAlign: 'left', cursor: 'pointer',
                  background: it.danger ? color.ink : color.card, color: it.danger ? color.card : color.ink, border: '2.5px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.major }}>
                  <span style={{ fontFamily: font.display, fontSize: 22, letterSpacing: '.04em', lineHeight: 1 }}>{it.label}</span>
                  <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.2, opacity: 0.85 }}>{it.note}</span>
                </button>
              ))}
            </div>
            <BottomBar><PrimaryButton onPress={() => setSheet(null)}>BACK TO THE GAME</PrimaryButton></BottomBar>
          </DcFrame>
        </div>
      )}
    </DcNight.Provider>
  )
}
