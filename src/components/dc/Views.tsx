// The DC screens, as plain views (HANDOFF_DC.md §3, §5): everything comes in as props, the game screen decides.
// S2 hand and rack, S3 watching, S4 attack, S5 choice, S6 card / piles / player, S7 Super-Villain revealed, 1c heroes
// dealt. Motion classes (motion-dc.css) are applied here on mount; the screen remounts a view (by key) to replay one.
import { wlPoolKey } from '../../utils/dc/wolPatch'
import type React from 'react'
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useWatch } from '../../design/roomCodeContext'
import { watchLabel } from '../WatchChip'
import { IN, OUT, play, speedAt } from './bnMotion'
import { measureEl } from './motion/anchors'
import type { CardFaceData, CardType, HeroId } from './types'
import type { Seat } from './PlayerStrip'
import type { HandCard } from './Hand'
import type { LineUpProps } from './LineUp'
import { CardFace } from './CardFace'
import { faceOf } from './view'
import { percent } from './ChampionHint'
import type { DraftAdvice } from '../../utils/dc/ml/draftAdvice'
import { CryptMark, LanternRingMark, MadnessMark } from './bnMarks'
import { MillMark } from './wlMarks'
import { WL_TAG } from './wlLook'
import { PILE_TYPES, Pips } from './BnViews'
import { CardArt, artImageUrl } from './CardArt'
import { Hand } from './Hand'
import { LineUp, LineUpGrid } from './LineUp'
import { LocationChips } from './LocationChips'
import { PlayerStrip } from './PlayerStrip'
import { TalkSetRow } from './emotes/ChatPane'
import { Tabs } from './Sheet'
import { PickMarks } from './PickMarks'
import { DropZone, PickGrid, TwoFaceCoins, madnessOf, zoneWords } from './ChoiceZone'
import { BottomBar, PrimaryButton, SecondaryButton, TakeItButton, WaitingButton } from './BottomBar'
import { HeroDisc, PowerBurst, TypeMark, VpMark } from './marks'
import { heroArt } from './art'
import { RulingsButton } from './Rulings'
import type { DcRulesSet } from '../../data/dcRulings'
import { color, dcSkin, dcWord, font, night, onGround, radius, shadow, typeLabel, typeTint } from './tokens'
import { DcHelperContext } from './helperContext'
import { Caption, DcFrame, Label, Pill, RaysLayer, Shout, mo } from './Frame'
import { ED_A, ED_B, EdDots, EdKicker, EdScene, edTheme, isEd } from './edGround'
import { viewH, viewW } from '../../design/simulate'
import { RollingNumber } from './motion/RollingNumber'
import { useShownPower } from './motion/powerGate'
import { CardBack, Pulse, Ring, Sfx, ShieldSplit, Stamp } from './motion/pieces'
import { CountedPile, HandRow, LineUpLine, Ribbon, RitualCircle, ScoreMedal, StacksRow, TinyPile } from './JldViews'
import type { MedalData } from './JldViews'
import { DcNight, useDcNight } from './night'
import { UnavoidableMark } from './jldMarks'

/**
 * How wide a full cover can be on this phone: as wide as the screen allows (12 px sides), and narrow enough that its
 * square picture, its header and its words (`words` px) fit in what the rest of the screen leaves (`reserved` px).
 * Never under 300, the drawn size (on a short phone the picture gives up height instead), never over 460.
 */
export function coverWidth(reserved: number, words = 170): number {
  return Math.round(Math.max(300, Math.min(460, viewW() - 30, viewH() - reserved - 46 - words)))
}

// ── Shared pieces ───────────────────────────────────────────────────────────────────────────────────────────────

export interface TableCard { key: string; card: CardFaceData; powerTag?: number; fresh?: boolean
  /** it left play: a dashed slot (Justice League Dark: Sealed, destroyed, on the circle; Blackest Night: to a Crypt) */
  gone?: boolean
  /** War of Light, Atrocitus: whose pile it was passed to, written in the slot */
  passedTo?: string }

/** How far each played card is turned and dropped, by its place on the table. */
const TOSS_ANGLE = [-7, 5, -3, 8, -6, 3, 9, -4, 6, -9, 2, -5]
const TOSS_Y = [2, -5, 4, -2, 6, -6, 1, 5, -4, 3, -1, 4]

/** The ink band with the cards played this turn and the Power burst (S2, S3). Justice League Dark draws the ritual
 *  circle instead (final_A/dc-jld/README.md §2), small when watching or on a short phone. */
function TableBand({ cards, power, compact, watching, note, bought, medal, mill }: {
  cards: TableCard[]; power: number; compact: boolean; watching?: boolean; note?: string; bought?: CardFaceData | null
  medal?: MedalData
  /** War of Light: Mill's count, only you, on your turn (README_ROUND_W.md W7); gold when a Mill in your hand is met */
  mill?: { n: number; on: boolean }
}) {
  const dark = useDcNight()
  if (dark) {
    return <RitualCircle cards={cards} power={<ShownPower value={power} />} powerN={power} small={!!watching || compact} note={note} medal={medal} bought={watching ? bought : undefined} />
  }
  const h = watching ? 136 : compact ? 118 : 150
  const w = watching ? 58 : compact ? 58 : 70
  const ch = watching ? 92 : compact ? 84 : 104
  const area = (watching ? viewW() - 24 - 90 - 84 : viewW() - 24 - 112) - w
  const step = cards.length > 1 ? Math.min(watching ? 40 : compact ? 38 : 46, area / (cards.length - 1)) : 0
  const burst = watching ? 78 : compact ? 84 : 98
  return (
    <div data-dc="table" style={{ flex: 'none', position: 'relative', height: h, margin: '0 -12px', background: color.ink, overflow: 'hidden',
      backgroundImage: 'radial-gradient(rgba(246,238,219,.07) 1.2px, transparent 1.5px)', backgroundSize: '5px 5px' }}>
      {cards.length === 0 ? (
        <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', maxWidth: 200, fontFamily: font.display, fontSize: 22, letterSpacing: '.04em', color: color.card, lineHeight: 1.05 }}>
          {watching ? 'NOTHING PLAYED YET' : 'TAP A CARD TO PLAY IT'}
        </div>
      ) : cards.map((c, i) => (
        // Tossed onto the table: each card at its own angle and height (by its place, so it never changes). The motion
        // layer flies it in (data-dc table:<key>) and squashes the inner div when it lands.
        <div key={c.key} data-dc={'table:' + c.key}
          style={{ position: 'absolute', left: 12 + i * step, top: (h - ch) / 2 - (note ? 8 : 0) + TOSS_Y[i % TOSS_Y.length], zIndex: i,
            transform: `rotate(${TOSS_ANGLE[i % TOSS_ANGLE.length]}deg)` }}>
          {c.gone
            // it left the table (Blackest Night: to a Crypt): a dashed place, as on Justice League Dark's circle
            ? <div aria-label={c.card.name + (c.passedTo ? ', passed to ' + c.passedTo : ', gone to the Crypt')} style={{ width: w, height: ch, boxSizing: 'border-box', border: '2px dashed rgba(246,238,219,.45)', borderRadius: 4,
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', textAlign: 'center', fontFamily: font.display, fontSize: 13, letterSpacing: '.04em', lineHeight: 1.15, color: color.mutedOnInk }}>{c.passedTo ? <><span>TO</span><span style={{ maxWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.passedTo.toUpperCase()}</span></> : null}</div>
            : <div>
              <CardFace card={c.card} variant="mini" powerTag={c.powerTag} style={{ width: w, height: ch }} />
            </div>}
        </div>
      ))}
      {watching && bought ? (
        <div style={{ position: 'absolute', right: 96, top: 10, width: 76, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em', color: color.mutedOnInk }}>JUST BOUGHT</div>
          <CardFace card={bought} variant="mini" anchor="justBought" style={{ width: 58, height: 92 }} />
        </div>
      ) : null}
      {/* with Mill's chip under it (War of Light, W7) the burst sits higher, so the chip clears its POWER tag */}
      <div data-dc="burst" style={{ position: 'absolute', right: 14, top: watching ? 29 : compact ? (mill ? 6 : 17) : mill ? 12 : 26 }}>
        <ShownPowerBurst value={power} size={burst} />
      </div>
      {note ? (
        <div style={{ position: 'absolute', left: 12, right: mill ? 132 : 12, bottom: 5, fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.mutedOnInk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{note}</div>
      ) : null}
      {mill ? <MillChip n={mill.n} on={mill.on} /> : null}
    </div>
  )
}

/** Mill's chip under the Power burst (W7): two waves, the count, INTO YOUR PILE / THIS TURN; mill blue, gold when met. */
function MillChip({ n, on }: { n: number; on: boolean }) {
  return (
    <div key={n + (on ? 'on' : '')} className={n ? 'dc-anim dc-pop dc-ease-snap' : undefined} data-dc="mill" aria-label={`${n} into your pile this turn`} style={{ ['--d' as string]: '200ms', position: 'absolute', right: 10, bottom: 8, height: 26, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0 7px 0 5px', boxSizing: 'border-box',
      background: on ? color.gold : WL_TAG.mill, color: on ? color.ink : color.white, border: '2px solid #000', borderRadius: 13, zIndex: 3 }}>
      <MillMark size={14} color={on ? color.ink : color.white} />
      <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 18, lineHeight: 1 }}>{n}</b>
      <small style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, lineHeight: 1, letterSpacing: '.02em' }}>INTO YOUR PILE<br />THIS TURN</small>
    </div>
  )
}

/** Captain Cold's frost strip (Addendum A2). */
function FrostStrip() {
  return (
    <div data-dc="frost" style={{ flex: 'none', background: color.ink, color: color.card, margin: '-4px -12px 0', padding: '6px 12px', fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.2 }}>
      Captain Cold froze every hero. No hero abilities until he’s defeated.
    </div>
  )
}

/** The Super-Villain-defeated banner for everyone else (§6): villain colour, under the strip, 1.6 s. */
export function DefeatedBanner({ text }: { text: string }) {
  return (
    <div className="dc-anim dc-rise dc-ease-out" style={{ position: 'absolute', left: 0, right: 0, top: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 53px)', zIndex: 30,
      background: color.villainBanner, color: color.white, borderTop: '2.5px solid ' + color.ink, borderBottom: '2.5px solid ' + color.ink, padding: '8px 12px',
      fontFamily: font.display, fontSize: 22, letterSpacing: '.04em', textAlign: 'center', ...mo({ '--d': '240ms', '--y': '-30px' }) }}>{text}</div>
  )
}

/** YOUR TURN! (§6): slams, holds, sinks. */
export function YourTurnBanner() {
  return (
    <div aria-live="polite" style={{ position: 'absolute', inset: 0, zIndex: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
      <div className="dc-anim dc-sink dc-ease-in dc-fwd" style={mo({ '--d': '200ms', '--t': '1100ms', '--y': '40px' })}>
        {/* TODO(DC Q15): the motion spec says Bangers 40; the drawn motion uses 54. Using the drawing. */}
        <Shout size={54} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '240ms', '--k': 1.8, '--ra': '-8deg', '--rb': '-4deg' })}>YOUR TURN!</Shout>
      </div>
    </div>
  )
}

// The Power count on the table and on the button: it rolls when a +N POWER tag lands on it, not before (powerGate),
// straight to the new number, so the two land together with the tag.
function ShownPowerBurst({ value, size }: { value: number; size: number }) {
  return <PowerBurst value={useShownPower(value)} size={size} once />
}
function ShownPower({ value }: { value: number }) {
  return <RollingNumber value={useShownPower(value)} once />
}

/** Atrocitus took these from your hand: a line of chips (tap to read) until he's defeated and they go back on top of
 *  your deck. Nothing when there are none. */
function UnderHero({ cards, onOpen }: { cards: HandCard[]; onOpen: (key: string) => void }) {
  if (!cards.length) return null
  return (
    <div data-dc="underHero" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, minHeight: 32, overflowX: 'auto', whiteSpace: 'nowrap' }}>
      <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.06em', color: onGround.muted, lineHeight: 1.1 }}>UNDER YOUR HERO<br />until Atrocitus falls</div>
      {cards.map(c => (
        <button key={c.key} data-sfx="cardOpen" onClick={() => onOpen(c.key)} aria-label={'Read ' + c.card.name + ', under your hero'}
          style={{ flex: 'none', minHeight: 30, padding: '3px 10px 1px', background: color.card, color: color.ink, border: '2px dashed ' + color.ink, borderRadius: 999,
            fontFamily: font.display, fontSize: 15, letterSpacing: '.03em', cursor: 'pointer' }}>{c.card.name.toUpperCase()}</button>
      ))}
    </div>
  )
}

// ── S2 · Your turn: the hand ────────────────────────────────────────────────────────────────────────────────────

export function HandView(p: {
  seats: Seat[]; onSeat: (id: string) => void; played: TableCard[]; power: number; note?: string; compact: boolean
  /** War of Light, the passive draft: the banner under the strip (PassiveViews.tsx) */
  passive?: React.ReactNode
  /** War of Light: Mill's chip on the table (W7) */
  mill?: { n: number; on: boolean }
  hand: HandCard[]; onCard: (key: string) => void; deck: number; discard: number; onRack: () => void
  locations: CardFaceData[]; onLocation: (id: string) => void; frozen: boolean; banner?: React.ReactNode; onHero: () => void
  /** take back your last move (only when it can be) */
  onUndo?: () => void
  /** Round A 8: the card Undo takes back (named under ↶) */
  undoName?: string
  /** Round A 9a: your Attack being answered, over a short hand */
  answers?: React.ReactNode
  /** Play several (the user, 2026-12-03): the button that starts picking the order; `playingAll` while the picked
   *  cards are being played (the button stops it) */
  onPlayAll?: () => void; playingAll?: boolean
  /** Play several's pick mode: the cards tapped so far in order (1 plays first) and those that can't be played; the
   *  bar is Cancel and CONFIRM · N */
  pick?: { order: string[]; off: string[]; onCancel: () => void; onConfirm: () => void }
  /** the tutorial: the button is still PLAY ALL (its steps say so) */
  playAllOnly?: boolean
  /** no more cards can be played this turn (War of Light: Krona's clock struck): the line saying so; the hand is dimmed
   *  and Play all disabled */
  locked?: string
  onLog?: () => void
  /** cards under your hero (Atrocitus) */
  underHero: HandCard[]; onUnder: (key: string) => void
  /** Justice League Dark: the chip row (abilities, score pile, Ongoing cards) in place of the Locations */
  chipRow?: React.ReactNode
  /** Justice League Dark: a toast over the hand label (Sealed) */
  toast?: React.ReactNode
  /** Justice League Dark: your seal medal, on the ritual circle */
  medal?: MedalData
  /** Justice League Dark: a dashed gap where a card was just Sealed from the hand; a card just Transformed in, glowing */
  handGap?: boolean; handGlow?: string
  /** Justice League Dark: how far the hand row is swiped, kept while the row is off screen */
  handScroll?: React.MutableRefObject<number>
  /** Justice League Dark: the discard's top card (its picture on the tiny pile), and how many cards joined the rack
   *  while you were on your table (TO THE RACK's "+n LINE-UP" badge) */
  discardTop?: CardFaceData | null; rackNew?: number
  /** Blackest Night: the pile rail under the table (the discard gauge and the Crypt count); the label then counts the deck only */
  pileRail?: React.ReactNode
  /** The TAP and ON pill bars under the table (final_A/dc-pass, Round B 16), in place of the Location chips; War of
   *  Light's commander at their head (W3) */
  bars?: React.ReactNode
  /** A pill's note is open: the tray says what to do with it (USE …, CALL …) instead of Play All and the rack */
  tray?: React.ReactNode
}) {
  const dark = useDcNight()
  return (
    <DcFrame>
      <PlayerStrip seats={p.seats} onSeatPress={p.onSeat} onHeroPress={p.onHero} onLog={p.onLog} />
      {p.passive}
      {p.frozen ? <FrostStrip /> : null}
      {p.bars !== undefined ? null : p.chipRow ?? <LocationChips locations={p.locations} onOpen={p.onLocation} />}
      <UnderHero cards={p.underHero} onOpen={p.onUnder} />
      <TableBand cards={p.played} power={p.power} compact={p.compact} note={p.note} medal={p.medal} mill={p.mill} />
      {p.bars}
      {p.pileRail}
      {p.answers}
      {/* TODO(DC Q13): 5c reads "YOUR HAND · 7 CARDS", the spec "YOUR HAND · 7". Using the spec. */}
      {/* locked, the line takes the note's place (the hand keeps its height); it stays the deck's anchor */}
      <Label note={p.pick ? <span data-dc="deck">Tap in the order to play · 1 goes first</span> : p.locked ? <span data-dc="deck"><span role="status" data-dc="locked" style={{ display: 'inline-block', padding: '3px 7px 1px', background: color.alarm, color: color.white, border: '1.5px solid ' + color.ink, borderRadius: 4, fontFamily: font.display, fontWeight: 400, fontSize: 14, letterSpacing: '.03em', lineHeight: 1.1, whiteSpace: 'nowrap' }}>{p.locked}</span></span> : p.pileRail ? <span data-dc="deck">Deck <RollingNumber value={p.deck} flash /> · tap a card to play it</span> : dark
        // round 3 §1: tiny piles before the counts, a back and the discard's top picture; they are the deck and discard anchors
        ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>Swipe · <TinyPile anchor="deck" back />Deck <RollingNumber value={p.deck} flash /> · <TinyPile anchor="discard" face={p.discardTop ?? undefined} empty={!p.discard} />Discard <RollingNumber value={p.discard} flash /></span>
        : <><span data-dc="deck">Deck <RollingNumber value={p.deck} flash /></span> · <span data-dc="discard">Discard <RollingNumber value={p.discard} flash /></span></>}>
        YOUR HAND · <RollingNumber value={p.hand.length} />
      </Label>
      {p.hand.length ? (dark ? <HandRow cards={p.hand} onCard={p.onCard} short={p.compact || viewW() < 375} gap={p.handGap} glow={p.handGlow} scroll={p.handScroll} /> : <Hand fill cards={p.hand} onCardPress={p.onCard} {...(p.locked ? { style: { opacity: 0.5, filter: 'grayscale(.85)' } } : {})} />) : (
        <div style={{ flex: '1 1 0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 15, color: onGround.muted }}>Your hand is empty. Off to the rack.</div>
      )}
      {p.pick ? <PickMarks order={p.pick.order} off={p.pick.off} /> : null}
      {p.pick ? <BottomBar>
        <SecondaryButton sfx="back" onPress={p.pick.onCancel}>Cancel</SecondaryButton>
        {p.pick.order.length
          ? <PrimaryButton sfx="playAll" anchor="playConfirm" onPress={p.pick.onConfirm}>CONFIRM · {p.pick.order.length}</PrimaryButton>
          : <WaitingButton>CONFIRM · 0</WaitingButton>}
      </BottomBar> : p.tray ? <BottomBar>{p.tray}</BottomBar> : <BottomBar>
        {p.onUndo ? <SecondaryButton sfx="undo" tight={!!p.onPlayAll} onPress={p.onUndo}>{p.undoName ? <BarStack top={p.onPlayAll ? '↶' : '↶ UNDO'} sub={p.undoName} /> : p.onPlayAll ? '↶' : '↶ Undo'}</SecondaryButton> : null}
        {p.onPlayAll ? <SecondaryButton sfx={p.playingAll ? 'playAllStop' : 'toggle'} tight anchor="playAll" onPress={p.onPlayAll} disabled={!!p.locked}>{p.playingAll ? 'STOP' : p.playAllOnly ? 'PLAY ALL' : <BarStack top="PLAY SEVERAL" sub="pick the order" display />}</SecondaryButton> : null}
        <div data-dc="toRack" style={{ flex: 1, minWidth: 0, display: 'flex', position: 'relative' }}>
          {/* with Play All beside it there's room for the Power only */}
          <PrimaryButton sfx="page" onPress={p.onRack}>{p.onPlayAll || (p.onUndo && viewW() < 390) ? <>RACK · <ShownPower value={p.power} /> →</> : <>TO THE RACK · <ShownPower value={p.power} /> POWER →</>}</PrimaryButton>
          {/* round 3 §1: something joined the rack while you were here (a Surge); clears when you open the rack */}
          {p.rackNew ? (
            <span data-dc="rackBadge" style={{ position: 'absolute', right: -6, top: -10, zIndex: 2, background: night.mysticDeep, color: color.white, border: '1.5px solid ' + night.mystic, borderRadius: 4,
              padding: '2px 6px 1px', fontFamily: font.display, fontSize: 13, letterSpacing: '.04em', whiteSpace: 'nowrap', boxShadow: '2px 2px 0 #000', pointerEvents: 'none' }}>+{p.rackNew} LINE-UP</span>
          ) : null}
        </div>
      </BottomBar>}
      {p.toast}
      {p.banner}
    </DcFrame>
  )
}

/** A bar button's two lines (Round A 8): the word, and what it does under it. */
function BarStack({ top, sub, display }: { top: string; sub: string; display?: boolean }) {
  return (
    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1, gap: 3, maxWidth: 120 }}>
      <span style={{ fontFamily: display ? font.display : font.body, fontWeight: 700, fontSize: display ? 19 : 18, letterSpacing: display ? '.03em' : 0, whiteSpace: 'nowrap' }}>{top}</span>
      <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 10, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{sub}</span>
    </span>
  )
}

// ── S2 · Your turn: the rack ────────────────────────────────────────────────────────────────────────────────────

export function RackView(p: {
  seats: Seat[]; onSeat: (id: string) => void; handCount: number; power: number; onHand: () => void
  passive?: React.ReactNode
  lineUp: LineUpProps; bought: CardFaceData[]; onEndTurn: () => void; riddler?: { canPay: boolean; onPay: () => void }
  /** War of Light: once a turn, pay to send the whole Line-Up to the bottom of the main deck and refill it */
  cycle?: { canPay: boolean; used: boolean; cost: number; onPay: () => void }
  frozen: boolean; banner?: React.ReactNode; onHero: () => void
  /** take back your last move (only when it can be) */
  onUndo?: () => void
  /** an attack of yours is still being answered: End turn waits, saying for whom */
  endWait?: string
  /** Round A 9b: who has answered your Attack, a band under the seats */
  answerBand?: React.ReactNode
  onLog?: () => void
  /** Justice League Dark: the chip row (abilities, score pile), and a toast */
  chipRow?: React.ReactNode
  toast?: React.ReactNode
  /** Justice League Dark: the stacks row, and how many cards were Surged this turn */
  stacks?: React.ComponentProps<typeof StacksRow>; surged?: number
  /** Justice League Dark's Seal mode: the bar names the card and the limit (it replaces the usual bar) */
  sealBar?: React.ReactNode
  /** Justice League Dark: your score pile, as a pill on the LINE-UP line */
  medal?: MedalData
}) {
  if (p.stacks) {
    const n = p.lineUp.slots.filter(x => x.kind === 'card').length
    return (
      <DcFrame>
        <PlayerStrip seats={p.seats} onSeatPress={p.onSeat} onHeroPress={p.onHero} onLog={p.onLog} />
        {p.passive}
        <StacksRow {...p.stacks} />
        {/* round 3 §2: the LINE-UP line (the Weakness and main-deck piles, your score pile) and the Line-Up as a grid */}
        <LineUpLine count={n} surged={p.surged}>
          <CountedPile anchor="weakness" count={p.lineUp.weaknessCount} tone="#a9d49c" label="Weaknesses" />
          <CountedPile anchor="mainDeck" count={p.lineUp.mainDeckCount} back label="Main deck" />
          {p.medal ? <ScoreMedal count={p.medal.count} onOpen={p.medal.onOpen} /> : null}
        </LineUpLine>
        <LineUpGrid {...p.lineUp} />
        {p.sealBar ? <BottomBar>{p.sealBar}</BottomBar> : <BottomBar>
          <div data-dc="yourHand" style={{ display: 'flex' }}><SecondaryButton sfx="page" onPress={p.onHand}>← Hand</SecondaryButton></div>
          {p.onUndo ? <SecondaryButton sfx="undo" onPress={p.onUndo}>↶ Undo</SecondaryButton> : null}
          {p.endWait ? <WaitingButton><span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, letterSpacing: 0, lineHeight: 1.2, whiteSpace: 'normal', textTransform: 'none' }}>{p.endWait}</span></WaitingButton> : <PrimaryButton sfx="endTurn" anchor="endTurn" onPress={p.onEndTurn}>END TURN</PrimaryButton>}
        </BottomBar>}
        {p.toast}
        {p.banner}
      </DcFrame>
    )
  }
  return (
    <DcFrame>
      <PlayerStrip seats={p.seats} onSeatPress={p.onSeat} onHeroPress={p.onHero} onLog={p.onLog} />
      {p.passive}
      {p.answerBand}
      {p.frozen ? <FrostStrip /> : null}
      {p.chipRow}
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, height: 48 }}>
        <div data-dc="yourHand" style={{ display: 'flex' }}><Pill sfx="page" onPress={p.onHand}>← Hand {p.handCount}</Pill></div>
        <div style={{ flex: 1, fontFamily: font.display, fontSize: 26, letterSpacing: '.05em' }}>THE RACK</div>
        <div data-dc="burst"><PowerBurst value={p.power} label="TO SPEND" size={76} rollDelay={120} /></div>
      </div>
      {p.riddler ? (
        <button data-sfx="press" onClick={p.riddler.canPay ? p.riddler.onPay : undefined} disabled={!p.riddler.canPay}
          style={{ flex: 'none', minHeight: 44, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', background: p.riddler.canPay ? color.gold : 'transparent',
            border: '2px ' + (p.riddler.canPay ? 'solid' : 'dashed') + ' ' + color.ink, borderRadius: radius.tile, fontFamily: font.body, fontWeight: 700, fontSize: 13.5, color: color.ink, textAlign: 'left' }}>
          <TypeMark type="villain" size={16} />
          The Riddler: pay 3 Power for the top card of the main deck{p.riddler.canPay ? '' : ' (needs 3 Power)'}
        </button>
      ) : null}
      {p.cycle ? (
        <button data-sfx="press" onClick={p.cycle.canPay ? p.cycle.onPay : undefined} disabled={!p.cycle.canPay} data-dc="cycle"
          style={{ flex: 'none', minHeight: 44, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', background: p.cycle.canPay ? color.gold : 'transparent',
            border: '2px ' + (p.cycle.canPay ? 'solid' : 'dashed') + ' ' + color.ink, borderRadius: radius.tile, fontFamily: font.body, fontWeight: 700, fontSize: 13.5, color: color.ink, textAlign: 'left' }}>
          <span style={{ fontFamily: font.display, fontSize: 18, lineHeight: 1 }}>↻</span>
          {p.cycle.used ? `${dcWord('Line-Up')} cycled this turn ✓` : `Cycle the ${dcWord('Line-Up')}: pay ${p.cycle.cost} ${dcWord('Power')}, all five to the bottom of the ${dcWord('main deck')}, five new${p.cycle.canPay ? '' : ` (needs ${p.cycle.cost} ${dcWord('Power')})`}`}
        </button>
      ) : null}
      <LineUp {...p.lineUp} />
      <BottomBar>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: color.mutedOnInk }}>BOUGHT</div>
          <div style={{ display: 'flex', gap: 4, overflow: 'hidden' }}>
            {p.bought.length ? p.bought.map((c, i) => (
              <div key={c.id + i} data-dc={'bought:' + i} style={{ flex: 'none', background: color.card, color: color.ink, border: '1.5px solid ' + color.card, borderRadius: 3, padding: '2px 5px 1px',
                fontFamily: font.display, fontSize: 13, letterSpacing: '.03em', whiteSpace: 'nowrap' }}>{c.name.toUpperCase()}</div>
            )) : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5, color: color.mutedOnInk }}>Nothing yet</div>}
          </div>
        </div>
        {p.onUndo ? <SecondaryButton sfx="undo" onPress={p.onUndo}>↶ Undo</SecondaryButton> : null}
        {p.endWait ? <WaitingButton><span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, letterSpacing: 0, lineHeight: 1.2, whiteSpace: 'normal', textTransform: 'none' }}>{p.endWait}</span></WaitingButton> : <PrimaryButton sfx="endTurn" anchor="endTurn" onPress={p.onEndTurn} width={p.onUndo ? 128 : 150}>END TURN</PrimaryButton>}
      </BottomBar>
      {p.toast}
      {p.banner}
    </DcFrame>
  )
}

// ── S3 · Someone else's turn ────────────────────────────────────────────────────────────────────────────────────

export function WatchView(p: {
  seats: Seat[]; onSeat: (id: string) => void; note?: string; name: string; away: boolean
  passive?: React.ReactNode
  power: number; played: TableCard[]; bought: CardFaceData | null; live: string; lineUp: LineUpProps
  youHero: string; handCount: number; onHand: () => void; onSkip?: () => void; banner?: React.ReactNode; onHero: () => void
  /** cards under your hero (Atrocitus) */
  underHero: HandCard[]; onUnder: (key: string) => void
  /** Justice League Dark: their chip row (their Ongoing cards, borrowed Locations), a toast, and their seal medal */
  chipRow?: React.ReactNode
  toast?: React.ReactNode
  medal?: MedalData
  /** the ribbon opens the sheet of what they've played, and the log */
  onRibbon: () => void; latest?: CardFaceData
  onLog?: () => void
}) {
  // a short phone: the seats and the ribbon say whose turn it is, so the words give their height to the rack
  return (
    <DcFrame>
      <PlayerStrip seats={p.seats} note={p.note} onSeatPress={p.onSeat} onLog={p.onLog} />
      {p.passive}
      {p.chipRow}
      {/* their hero's (or commander's) text under the title went for room (the user, 2026-11-28): their seat opens it */}
      {p.away ? <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 13, color: onGround.muted, lineHeight: 1.2, minHeight: 20 }}>{p.name}’s phone is closed · away.</div> : null}
      <Ribbon name={p.name} power={p.power} played={p.played} live={p.live} latest={p.latest} onRibbon={p.onRibbon} bought={p.bought} />
      <UnderHero cards={p.underHero} onOpen={p.onUnder} />
      {/* TODO(DC Q12): S3 draws the three stacks as small tiles; 5c's rack has Kick and Super-Villain tiles and a
          Weakness count line. Both screens use the rack's row here. */}
      <LineUp {...p.lineUp} readOnly rowsOnly={!!p.medal} />
      {p.medal ? (
        <BottomBar>
          <div data-dc="yourHand" style={{ display: 'flex' }}><SecondaryButton sfx="page" onPress={p.onHand}>Your hand · <RollingNumber value={p.handCount} /></SecondaryButton></div>
          {p.onSkip ? <SecondaryButton sfx="skip" onPress={p.onSkip}>Skip</SecondaryButton> : null}
          <WaitingButton>{p.name.toUpperCase()}’S TURN · <ShownPower value={p.power} /> POWER</WaitingButton>
        </BottomBar>
      ) : <BottomBar>
        <button data-sfx="cardOpen" onClick={p.onHero} aria-label="Your hero: read its ability"
          style={{ flex: 1, minWidth: 0, minHeight: 44, padding: 0, background: 'transparent', border: 0, textAlign: 'left', cursor: 'pointer' }}>
          {/* the Rework has no heroes */}
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: color.mutedOnInk }}>{p.youHero ? 'TAP FOR YOUR ' + (dcSkin() === 'salt' ? 'MASTER' : 'HERO') : ''}</div>
          <div style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.04em', color: color.card }}>YOU{p.youHero ? ' · ' + p.youHero.toUpperCase() : ''}</div>
        </button>
        {p.onSkip ? <SecondaryButton sfx="skip" onPress={p.onSkip}>Skip {p.name} now</SecondaryButton> : null}
        <div data-dc="yourHand" style={{ display: 'flex' }}><SecondaryButton sfx="page" onPress={p.onHand}>Your hand · <RollingNumber value={p.handCount} /></SecondaryButton></div>
      </BottomBar>}
      {p.toast}
      {p.banner}
    </DcFrame>
  )
}

// ── S4 · An attack on you ───────────────────────────────────────────────────────────────────────────────────────

export interface DefenseRow { key: string; card: CardFaceData; line: string }

export function AttackView(p: {
  caption: string; attackCard: CardFaceData; attackText: string; defenses: DefenseRow[]; others: string
  takeIt: string; onBlock?: (key: string) => void; onTake: () => void; compact: boolean
  /** Leaving: BLOCKED (the chosen Defense lifts, CLANG!, the takeover shrinks away) or taken (it greys and drains). */
  exit?: 'blocked' | 'taken'; blockedKey?: string
  /** step out to the table, as from a choice (← Look at the table); the pill at the bottom brings you back */
  onLook?: () => void
}) {
  const layer = p.exit === 'blocked' ? 'dc-anim dc-unwipe dc-ease-in dc-fwd' : p.exit === 'taken' ? 'dc-anim dc-drain dc-ease-in dc-fwd' : 'dc-anim dc-wipe dc-ease-out'
  const layerVars = p.exit === 'blocked' ? { '--d': '320ms', '--t': '700ms', '--cx': '50%', '--cy': '45%' } : p.exit === 'taken' ? { '--d': '520ms', '--t': '240ms' } : { '--d': '320ms', '--cx': '100%', '--cy': '0%' }
  const mid = { x: viewW() / 2, y: viewH() * 0.42 }
  // Leaving, the screen is drawn again as it was: its contents must not play their way in a second time (they rose from
  // nothing again as the red drained, which read as a flash of empty red and a second entrance)
  const inn = (c: string) => (p.exit ? undefined : c)
  return (
    <div role="alertdialog" aria-label="Incoming attack" data-dc="takeover" style={{ position: 'fixed', inset: 0, zIndex: 50, pointerEvents: p.exit ? 'none' : undefined }}>
      <div className={layer} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: color.alarm, ...mo(layerVars as Record<string, string>) }}>
        {p.exit === 'taken' ? <div aria-hidden className="dc-anim dc-desat dc-ease-out" style={{ position: 'absolute', inset: 0, zIndex: 5, background: '#6f655a', opacity: 0, ...mo({ '--d': '240ms' }) }} /> : null}
        <RaysLayer a={color.alarm} b={color.alarmDark} />
        {isEd() && !p.exit ? <EdScene label="Incoming" tag="EMERALD DAWN" /> : null}
        <div className={inn('dc-anim dc-shake dc-ease-shake')} style={{ position: 'absolute', inset: 0, ...mo({ '--d': '300ms', '--t': '360ms' }) }}>
          <DcFrame on="none">
            {p.onLook && !p.exit ? <div style={{ flex: 'none', display: 'flex', margin: '-4px 0 -8px' }}><Pill sfx="look" onPress={p.onLook}>← Look at the table</Pill></div> : null}
            <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <Shout size={p.compact ? 46 : 60} className={inn('dc-anim dc-slam dc-ease-snap')} style={mo({ '--d': '240ms', '--t': '40ms', '--k': 2.2, '--ra': '-12deg', '--rb': '-3deg', ...(isEd() ? { textShadow: '5px 5px 0 #000, 0 0 28px rgba(255,80,60,.8)' } : {}) })}>INCOMING!</Shout>
              <div className={inn('dc-anim dc-rise dc-ease-out')} style={mo({ '--d': '200ms', '--t': '240ms', '--y': '-12px' })}><Caption>{p.caption}</Caption></div>
            </div>
            <div className={inn('dc-anim dc-rise dc-ease-out')} style={{ color: color.ink, flex: 'none', display: 'flex', position: 'relative', minHeight: p.compact ? 92 : 112, background: typeTint[p.attackCard.type], border: '2.5px solid ' + color.ink, borderRadius: radius.cover, boxShadow: '4px 4px 0 ' + color.ink, overflow: 'hidden', ...mo({ '--d': '240ms', '--t': '200ms' }) }}>
              {p.exit === 'blocked' ? (
                <div aria-hidden style={{ position: 'absolute', right: 10, top: 6, zIndex: 2, pointerEvents: 'none' }}>
                  <Shout size={44} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '220ms', '--t': '160ms', '--k': 1.9, '--ra': '-6deg', '--rb': '10deg' })}>CLANG!</Shout>
                </div>
              ) : null}
              <CardArt cardId={p.attackCard.id} type={p.attackCard.type} iconSize={84} style={{ width: 104, flex: 'none', borderRight: '2.5px solid ' + color.ink }} />
              <div style={{ flex: 1, minWidth: 0, padding: '7px 10px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ fontFamily: font.display, fontSize: 26, lineHeight: 0.95, letterSpacing: '.03em' }}>{p.attackCard.name.toUpperCase()}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.muted }}>
                  <TypeMark type={p.attackCard.type} />{p.attackCard.superVillain ? 'Super-Villain' : typeLabel[p.attackCard.type]}
                </div>
                <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13.5, lineHeight: 1.2, overflow: 'hidden' }}>
                  <span style={{ fontFamily: font.display, letterSpacing: '.05em' }}>{p.attackCard.superVillain ? dcWord('FIRST APPEARANCE') + ' · ' : 'ATTACK · '}</span>{p.attackText}
                </div>
              </div>
            </div>
            <div style={{ flex: 'none', alignSelf: 'flex-start', background: color.ink, color: color.card, borderRadius: 20, padding: '6px 12px', fontFamily: font.display, fontSize: 16, letterSpacing: '.04em' }}>
              {p.defenses.length ? `BLOCK IT WITH A DEFENSE · ${p.defenses.length} IN HAND` : 'NO DEFENSE IN HAND'}
            </div>
            <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8, overflowY: p.exit ? 'visible' : 'auto', scrollbarWidth: 'none' }}>
              {p.defenses.map((d, i) => (
                <div key={d.key} data-dc={'defense:' + d.key} className={p.exit === 'blocked' && p.blockedKey === d.key ? 'dc-anim dc-lift dc-ease-out' : inn('dc-anim dc-rise dc-ease-out')} style={{ color: color.ink, flex: '1 0 auto', minHeight: p.compact ? 60 : 62, maxHeight: 96, display: 'flex', background: typeTint[d.card.type], border: '2.5px solid ' + color.ink,
                  position: 'relative', borderRadius: radius.tile, boxShadow: shadow.major, overflow: 'hidden', ...mo(p.exit === 'blocked' && p.blockedKey === d.key ? { '--d': '160ms' } : { '--d': '240ms', '--t': `${300 + 50 * i}ms` }) }}>
                  {p.exit === 'blocked' && p.blockedKey === d.key ? (
                    <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(246,238,219,.55)', pointerEvents: 'none' }}>
                      <div className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '200ms', '--t': '120ms', '--k': 2.2, '--ra': '-20deg', '--rb': '-8deg' })}>
                        <div style={{ border: '3px solid ' + color.stamp, color: color.stamp, background: color.card, fontFamily: font.display, fontSize: 30, letterSpacing: '.06em', padding: '3px 12px 1px', whiteSpace: 'nowrap' }}>BLOCKED!</div>
                      </div>
                    </div>
                  ) : null}
                  <CardArt cardId={d.card.id} type={d.card.type} iconSize={52} style={{ width: 62, flex: 'none', borderRight: '2px solid ' + color.ink }} />
                  <div style={{ flex: 1, minWidth: 0, padding: '5px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>
                    <div style={{ fontFamily: font.display, fontSize: 19, lineHeight: 1 }}>{d.card.name}</div>
                    <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.2 }}>{d.line}</div>
                  </div>
                  <button data-dc={"block:" + d.key} data-sfx="confirm" onClick={() => p.onBlock?.(d.key)} style={{ width: 68, flex: 'none', background: color.gold, border: 0, borderLeft: '2.5px solid ' + color.ink, fontFamily: font.display, fontSize: 20, letterSpacing: '.05em', color: color.ink, cursor: 'pointer' }}>BLOCK</button>
                </div>
              ))}
            </div>
            {p.others ? <div style={{ flex: 'none', minHeight: 30, margin: '0 -12px', padding: '6px 12px', background: 'rgba(43,33,25,.88)', color: color.card, fontFamily: font.body, fontWeight: 700, fontSize: 12.5 }}>{p.others}</div> : null}
            <div className={inn('dc-anim dc-rise dc-ease-out')} style={{ flex: 'none', ...mo({ '--d': '200ms', '--t': '400ms', '--y': '60px' }) }}>
              <BottomBar>
                <TakeItButton anchor="takeIt" onPress={p.onTake}>TAKE IT{p.takeIt ? ' · ' + p.takeIt : ''}</TakeItButton>
              </BottomBar>
            </div>
          </DcFrame>
        </div>
      </div>
      {p.exit === 'taken' ? (
        <Sfx text="OOF" at={mid} size={72} rb={-6} out={500} />
      ) : null}
    </div>
  )
}

/** You've answered something every player is answering at once (a first appearance, an Attack): it holds you here,
 *  saying so, until the last one has answered and it resolves. */
export function ConfirmedView({ what, waiting, onLook }: { what: string; waiting: string[]; onLook: () => void }) {
  return (
    <div role="status" aria-live="polite" data-dc="confirmed" style={{ position: 'fixed', inset: 0, zIndex: 49, overflow: 'hidden', background: color.ink }}>
      <RaysLayer a={isEd() ? ED_A : '#2b2119'} b={isEd() ? ED_B : '#3a2e24'} />
      {isEd() ? <EdScene label="Confirmed" fan="40%" /> : null}
      <DcFrame on="none" style={{ color: color.card, justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
        <Shout size={viewH() < 700 ? 40 : 54} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '240ms', '--t': '0ms', '--k': 1.8, '--ra': '-6deg', '--rb': '-1deg' })}>CONFIRMED</Shout>
        <div className="dc-anim dc-rise dc-ease-out" style={{ fontFamily: font.body, fontWeight: 700, fontSize: 15, ...mo({ '--d': '220ms', '--t': '160ms', '--y': '-10px' }) }}>{what}</div>
        <div style={{ fontFamily: font.display, fontSize: 22, letterSpacing: '.04em', color: color.gold, marginTop: 6 }}>
          WAITING FOR {waiting.length ? waiting.join(' AND ').toUpperCase() : 'THE OTHERS'}…
        </div>
        <div style={{ marginTop: 14 }}><Pill sfx="look" dark onPress={onLook}>← Look at the table</Pill></div>
      </DcFrame>
    </div>
  )
}

// ── S5 · A choice a card asks for ───────────────────────────────────────────────────────────────────────────────

export interface ChoiceCard { key: string; card: CardFaceData; pile: string }

/** The pills over a choice: ← Look at the table (step out, a pill brings you back) and ↶ Undo (take the card back). */
export function ChoicePills({ onLook, onUndo, onDeck, dark }: { onLook?: () => void; onUndo?: () => void; onDeck?: () => void; dark?: boolean }) {
  if (!onLook && !onUndo && !onDeck) return null
  return (
    <div style={{ flex: 'none', display: 'flex', justifyContent: 'space-between', gap: 8, margin: '-4px 0 -8px' }}>
      {onLook ? <Pill sfx="look" dark={dark} onPress={onLook}>← Look at the table</Pill> : <span />}
      <span style={{ display: 'flex', gap: 8 }}>
        {onDeck ? <Pill sfx="look" dark={dark} onPress={onDeck}>Your deck</Pill> : null}
        {onUndo ? <Pill sfx="undo" dark={dark} onPress={onUndo}>↶ Undo</Pill> : null}
      </span>
    </div>
  )
}

/** Your deck over a choice (a Dredge asks before a draw): every card in it, grouped, with how many; no order, as the deck is
 *  in no order. Back returns to the choice with your picks kept. */
export function DeckPeek({ cards, total, note, onBack }: { cards: { key: string; card: CardFaceData; count: number }[]; total: number; note?: string; onBack: () => void }) {
  return (
    <div data-dc="page" style={{ position: 'fixed', inset: 0, zIndex: 48, display: 'flex', flexDirection: 'column', gap: 8, padding: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 10px) 12px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 10px)', background: color.card, color: color.ink }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <span style={{ fontFamily: font.display, fontSize: 26, letterSpacing: '.03em', lineHeight: 1 }}>YOUR DECK</span>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14 }}>{total} card{total === 1 ? '' : 's'}</span>
      </div>
      {note ? <span style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.3 }}>{note}</span> : null}
      <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, alignContent: 'start', padding: '2px 2px 6px' }}>
        {cards.map(c => (
          <div key={c.key} style={{ position: 'relative' }}>
            <CardFace card={c.card} variant="mini" riseBand={false} style={{ width: '100%', aspectRatio: '0.72', height: 'auto' }} />
            {c.count > 1 ? <span style={{ position: 'absolute', top: 3, right: 3, minWidth: 24, height: 24, padding: '0 5px', boxSizing: 'border-box', borderRadius: 12, background: color.gold, border: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 15 }}>×{c.count}</span> : null}
          </div>
        ))}
        {!cards.length ? <span style={{ gridColumn: '1 / -1', fontFamily: font.body, fontWeight: 700, fontSize: 14 }}>Your deck is empty.</span> : null}
      </div>
      <button data-sfx="read" onClick={onBack} style={{ flex: 'none', height: 52, border: '2.5px solid ' + color.ink, borderRadius: radius.tile, background: color.ink, color: color.card, fontFamily: font.display, fontSize: 20, letterSpacing: '.04em', cursor: 'pointer' }}>BACK TO THE CHOICE</button>
    </div>
  )
}

/** An answer to an option question (Round A 7b): a radio, the word, what it does, a mark (■ ▼ ✕); gold when picked. */
function OptionRow({ id, label, on, compact, onPress }: { id: string; label: string; on: boolean; compact: boolean; onPress: () => void }) {
  const l = label.toLowerCase()
  // War of Light's beaten Super-Villain: trophy or weapon
  const spoil = /^trophy ·/.test(l) ? 'trophy' : /^weapon ·/.test(l) ? 'weapon' : ''
  const what = spoil === 'trophy' ? 'Stays in front of you, never in your deck' : spoil === 'weapon' ? 'Into your discard pile, to draw and play'
    : /destroy/.test(l) ? 'Out of the game for good' : /discard/.test(l) ? 'Into your discard pile' : /top|leave/.test(l) ? 'You draw it next' : /hand|draw/.test(l) ? 'Into your hand' : ''
  const mark = spoil === 'trophy' ? '★' : spoil === 'weapon' ? '▲' : /destroy/.test(l) ? '✕' : /discard/.test(l) ? '▼' : /top|leave/.test(l) ? '■' : ''
  return (
    <button data-sfx="select" data-hint={'option:' + id} onClick={onPress} aria-pressed={on} style={{ minHeight: compact ? 56 : 64, display: 'flex', alignItems: 'center', gap: 12, padding: '6px 14px 6px 12px', textAlign: 'left', cursor: 'pointer',
      background: on ? color.gold : color.card, color: color.ink, border: '2.5px solid ' + color.ink, borderRadius: radius.tile, boxShadow: '3px 3px 0 ' + color.ink }}>
      <span style={{ width: 26, height: 26, flex: 'none', borderRadius: '50%', border: '2.5px solid ' + color.ink, background: on ? color.ink : color.white, color: color.gold, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 15 }}>{on ? '✓' : ''}</span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontFamily: font.display, fontSize: label.length > 26 ? 18 : 22, letterSpacing: '.03em', lineHeight: 1 }}>{label.toUpperCase()}</span>
        {what ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12 }}>{what}</span> : null}
      </span>
      {mark ? <span aria-hidden style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 22 }}>{mark}</span> : null}
    </button>
  )
}

export function ChoiceView(p: {
  source: CardFaceData; ask: string; verb: string; stamp: string; min: number; max: number; counts?: number[]
  cards: ChoiceCard[]; selected: string[]; onToggle: (key: string) => void; onConfirm: () => void; onSkip?: () => void
  options?: { id: string; label: string }[]; onOption?: (id: string) => void; tab: string; onTab: (t: string) => void; compact: boolean
  /** open a card in full: one of the choices (its key), or the card asking ('source') */
  onRead?: (key: string) => void
  /** step out to look at your hand, the rack, your cards; a pill there brings you back */
  onLook?: () => void
  /** open your deck over the choice (a Dredge: what's in it decides the pick) */
  onDeck?: () => void
  /** take back the card that asks (it goes back to your hand), while nothing new has been seen (core.ts, undoable) */
  onUndo?: () => void
  /** 6d: the order matters (the first picked is drawn first) */
  ordered?: boolean
  /** 7a: your deck's costs, for Two-Face's call */
  deckCosts?: number[]
  /** options about the asking card itself (War of Light's trophy or weapon): the question is written under the one card,
   *  which is drawn wider, with no corner copy of it */
  showAsk?: boolean
}) {
  const piles = [...new Set(p.cards.map(c => c.pile))]
  const shown = piles.length > 1 ? p.cards.filter(c => c.pile === p.tab) : p.cards
  const n = p.selected.length
  const valid = p.counts ? p.counts.includes(n) : n >= p.min && n <= p.max
  const limit = p.counts ? Math.max(...p.counts) : p.max
  const names = p.cards.filter(c => p.selected.includes(c.key)).map(c => c.card.name.toUpperCase())
  // design names them (DISCARD KICK + PUNCH) when two fit
  // 'ON TOP' says where the card goes, not what you do with it: the words around it need the PUT
  const top = p.verb === 'ON TOP' || p.verb === 'PUT ON TOP'
  const what = n === 1 ? names[0] : n === 0 ? 'NOTHING' : n === 2 && (names[0] + names[1]).length <= 22 ? `${names[0]} + ${names[1]}` : `${n} CARDS`
  // (a long label would be cut at both ends on a small phone: it, or the count, then. A "Destroy none" beside the bar
  // leaves it less room than a "Skip" does)
  const room = p.onSkip && !top ? 21 : 24
  const verb = top ? 'PUT' : p.verb
  const to = top ? ' ON TOP' : ''
  const full = `${verb} ${what}${to}`
  const go = full.length <= room ? full : n === 1 ? `${verb} IT${to}` : `${verb} ${n} CARDS${to}`
  const need = p.counts ? p.counts.find(x => x > n) ?? limit : Math.max(p.min, 1)
  // design counts down once you've started (Round A 6a: Pick 1 more card to discard)
  const more = need - n
  const doing = p.ordered ? 'place' : top ? 'put on top' : p.verb.toLowerCase()
  const pick = `PICK ${need === 1 ? 'A CARD' : `${need} CARDS`}`
  const pickTo = `${pick} TO ${top ? 'PUT ON TOP' : p.verb}`
  const waiting = n > 0 && more > 0 ? `Pick ${more} more card${more > 1 ? 's' : ''}${p.onSkip ? '' : ` to ${doing}`}`
    : !p.onSkip || (!top && pickTo.length <= 23) ? pickTo : pick
  const dark = useDcNight()
  // the options' buttons are sized for a card drawn in full above them
  // an option is picked, then said (Round A 7: the answers are rows, the bar says it)
  const [chosen, setChosen] = useState<string | null>(null)
  useEffect(() => setChosen(null), [p.ask, p.source.id])
  const picked = p.options?.find(o => o.id === chosen)
  const it = p.cards.length === 1 ? p.cards[0].card.name : ''
  const twoFace = p.source.id === 'twoFace' && !!p.options?.some(o => o.id === 'even')
  void dark
  return (
    <div data-dc="page" style={{ position: 'fixed', inset: 0, zIndex: 45 }}>
      <DcFrame>
        {/* the header, centred: the card asking (tap to read), its name and the question */}
        <ChoicePills onLook={p.onLook} onUndo={p.onUndo} {...(p.onDeck ? { onDeck: p.onDeck } : {})} />
        {/* a pick of cards has design's drop zone (Round A 6, ChoiceZone.tsx); a pick of options its ink band and answers (7b) */}
        {p.options && twoFace ? (
          <>
            <div style={{ flex: 'none', margin: '0 -12px', padding: '10px 14px', background: color.card, borderBottom: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontFamily: font.display, fontSize: p.compact ? 24 : 28, letterSpacing: '.03em', lineHeight: 1 }}>TWO-FACE · EVEN OR ODD?</span>
              <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.3 }}>Call it, then the top card of your deck is turned over. If its cost matches your call, you draw it. If not, it’s discarded.</span>
            </div>
            <TwoFaceCoins source={p.source} call={chosen} onCall={setChosen} deckCosts={p.deckCosts ?? []} {...(p.onRead ? { onReadSource: () => p.onRead!('source') } : {})} />
          </>
        ) : p.options ? (
          <>
            <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative', overflow: 'hidden', margin: '0 -12px', background: isEd() ? ED_A : color.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 }}>
              <RaysLayer a={isEd() ? edTheme('Choose one').a : '#2b2119'} b={isEd() ? edTheme('Choose one').b : '#3a2e24'} />
              {isEd() ? <EdScene label="Choose one" fan="40%" /> : null}
              {isEd() ? <Shout size={p.compact ? 30 : 38} className="dc-anim dc-slam dc-ease-snap" style={{ position: 'relative', flex: 'none', color: edTheme('Choose one').accent, marginTop: 10, ...mo({ '--d': '240ms', '--t': '60ms', '--k': 1.9, '--ra': '-5deg', '--rb': '-1deg' }) }}>{edTheme('Choose one').word}</Shout> : null}
              {/* the card that asked, on the corner: tap to read */}
              {p.showAsk || !p.cards.length ? null : (
                <div role={p.onRead ? 'button' : undefined} aria-label={'Read ' + p.source.name} onClick={p.onRead ? () => p.onRead!('source') : undefined}
                  style={{ position: 'absolute', right: 14, top: 12, zIndex: 2, transform: 'rotate(4deg)', cursor: p.onRead ? 'pointer' : undefined }}>
                  <CardFace card={p.source} variant="mini" riseBand={false} nameSize={12.5} style={{ width: 70, height: 98, boxShadow: '3px 3px 0 #000' }} />
                  {p.onRead ? <span style={{ position: 'absolute', left: '50%', bottom: -22, transform: 'translateX(-50%)', height: 24, padding: '0 8px', borderRadius: 12, border: '2px solid ' + color.ink, background: color.card, color: color.ink, display: 'flex', alignItems: 'center', fontFamily: font.display, fontSize: 12, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>TAP TO READ</span> : null}
                </div>
              )}
              {p.cards.length === 1 ? (
                <>
                  <span style={{ position: 'relative', fontFamily: font.body, fontWeight: 700, fontSize: 11.5, letterSpacing: '.06em', color: color.mutedOnInk }}>{p.cards[0].pile ? p.cards[0].pile.toUpperCase() : 'THE CARD'}</span>
                  <div style={{ position: 'relative', flex: '0 1 auto', minHeight: 0, display: 'flex', justifyContent: 'center', transform: p.showAsk && p.compact ? undefined : 'rotate(-3deg)' }}>
                    <CardFace card={p.cards[0].card} anchor={'shown:' + p.cards[0].key} variant="full" sfx={false} {...(p.showAsk && p.onRead ? { onPress: () => p.onRead!(p.cards[0].key) } : {})} {...(p.showAsk ? { scrollText: true } : {})}
                      style={{ width: p.showAsk ? Math.min(p.compact ? 300 : 270, viewW() - 48) : p.compact ? 150 : 180, maxHeight: '100%', boxShadow: '5px 5px 0 #000' }} />
                  </div>
                </>
              ) : !p.cards.length ? (
                // no card to show: the card that asked stands in the middle, the question under it (a mode to pick)
                <div style={{ position: 'relative', flex: '0 1 auto', minHeight: 0, display: 'flex', justifyContent: 'center', transform: 'rotate(-3deg)' }}>
                  <CardFace card={p.source} anchor="asking" variant="full" sfx={false} {...(p.onRead ? { onPress: () => p.onRead!('source') } : {})}
                    style={{ width: p.compact ? 150 : 180, maxHeight: '100%', boxShadow: '5px 5px 0 #000' }} />
                </div>
              ) : p.cards.length ? (
                <Hand align="start" maxRow={112} cards={p.cards.map(c => ({ key: c.key, card: c.card }))} onCardPress={p.onRead} onCardRead={p.onRead} style={{ flex: 'none', position: 'relative', alignSelf: 'stretch' }} />
              ) : null}
              {/* with no card to show, the question says what's asked */}
              {p.cards.length !== 1 || p.showAsk ? <div style={{ position: 'relative', flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: p.showAsk ? (p.compact ? 13 : 14.5) : 16, lineHeight: 1.3, textAlign: 'center', color: color.card, padding: p.showAsk || !p.cards.length ? '2px 6px 0' : '0 86px 0 6px' }}>{p.ask}</div> : null}
            </div>
            <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {p.options.map(o => <OptionRow key={o.id} id={o.id} label={o.label} on={chosen === o.id} compact={p.compact} onPress={() => setChosen(o.id)} />)}
            </div>
          </>
        ) : (
          <>
            <DropZone source={p.source} verb={p.verb} words={p.ordered ? 'BACK ON TOP OF YOUR DECK' : zoneWords(p.verb, limit, !!p.onSkip || p.min === 0)} limit={limit} destroy={/^DESTROY/i.test(p.verb)} ordered={!!p.ordered}
              picked={p.cards.filter(c => p.selected.includes(c.key)).map(c => ({ key: c.key, card: c.card }))} onBack={p.onToggle} {...(p.onRead ? { onReadSource: () => p.onRead!('source') } : {})} />
            {piles.length > 1 ? (
              <Tabs tabs={piles.map(pl => ({ id: pl, label: pl, count: p.cards.filter(c => c.pile === pl).length }))} active={p.tab} onTab={p.onTab} />
            ) : null}
            {/* 14b: a key line when a card here does something when discarded */}
            {/^DISCARD/i.test(p.verb) && shown.some(c => madnessOf(c.card)) ? (
              <div style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontFamily: font.body, fontWeight: 600, fontSize: 12, color: onGround.muted }}>
                <span style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', color: color.ink }}>YOUR HAND · {shown.length}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ display: 'inline-flex', padding: '1px 3px', background: color.madness, borderRadius: 2 }}><MadnessMark size={11} /></span>= does something when discarded</span>
              </div>
            ) : null}
            {shown.length ? (
              <PickGrid cards={shown.map(c => ({ key: c.key, card: c.card }))} selected={p.selected} destroy={/^DESTROY/i.test(p.verb)} ghost={/^DESTROY/i.test(p.verb) ? 'TORN ↑' : top ? 'ON TOP ↑' : 'IN THE PILE ↑'} onToggle={p.onToggle} {...(p.onRead ? { onRead: p.onRead } : {})} />
            ) : (
              <div style={{ flex: '1 1 0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 15, color: onGround.muted }}>Nothing here.</div>
            )}
          </>
        )}
        {p.options ? (
          <BottomBar>
            {p.onSkip ? <SecondaryButton sfx="skip" onPress={p.onSkip}>Skip</SecondaryButton> : null}
            {picked ? <PrimaryButton sfx={twoFace ? 'coinCall' : 'confirm'} anchor="optConfirm" onPress={() => p.onOption?.(picked.id)}>{twoFace ? 'CALL ' + picked.label.toUpperCase() : (it && /\bit\b/i.test(picked.label) ? picked.label.replace(/\bit\b/i, it) : picked.label).toUpperCase()}</PrimaryButton> : <WaitingButton>{twoFace ? 'TAP A COIN TO CALL IT' : 'PICK ONE'}</WaitingButton>}
          </BottomBar>
        ) : (
          <BottomBar>
            {p.onSkip ? <SecondaryButton sfx="skip" anchor="skip" onPress={p.onSkip}>{p.options || top ? 'Skip' : p.verb.charAt(0) + p.verb.slice(1).toLowerCase() + ' none'}</SecondaryButton> : null}
            {p.options ? null : valid && (n > 0 || !p.onSkip) ? <PrimaryButton sfx="confirm" anchor="confirm" onPress={p.onConfirm}>{go}</PrimaryButton> : <WaitingButton>{waiting}</WaitingButton>}
          </BottomBar>
        )}
      </DcFrame>
    </div>
  )
}

// ── S6a · A card read in full ───────────────────────────────────────────────────────────────────────────────────

/** Blackest Night's side switch under a two-sided card read in full (SPEC §2): the front's name / BLACK LANTERN (no "FRONT ·": too long, the user's call). */
export function SideSwitch(p: { frontName: string; frontType: CardFaceData['type']; showingBack: boolean; onPick: (back: boolean) => void }) {
  const half = (back: boolean): React.CSSProperties => {
    const on = p.showingBack === back
    return {
      flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer', border: 0, padding: '0 6px',
      fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden',
      background: back ? (on ? color.lantern : color.ink) : color.card, color: back ? color.white : color.ink,
      boxShadow: on ? 'inset 0 0 0 3px ' + (back ? color.lanternLight : color.ink) : undefined,
    }
  }
  return (
    <div role="group" aria-label="Which side" style={{ flex: 'none', height: 48, display: 'flex', border: '2.5px solid ' + color.card, borderRadius: radius.tile, overflow: 'hidden', boxShadow: shadow.major }}>
      <button data-sfx="toggle" aria-pressed={!p.showingBack} onClick={() => p.onPick(false)} style={half(false)}><TypeMark type={p.frontType} size={14} />{p.frontName.toUpperCase()}</button>
      <button data-sfx="toggle" aria-pressed={p.showingBack} onClick={() => p.onPick(true)} style={half(true)}><LanternRingMark size={16} />BLACK LANTERN</button>
    </div>
  )
}

/** Blackest Night's revised base set: REVISED | PRINTED under a revised card read in full, the side switch's look
 *  (lantern for the revision, cream for the card as printed) (#270). */
export function RevisedSwitch(p: { printed: boolean; onPick: (printed: boolean) => void }) {
  const half = (printed: boolean): React.CSSProperties => {
    const on = p.printed === printed
    return {
      flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer', border: 0, padding: '0 6px',
      fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden',
      background: printed ? color.card : on ? color.lantern : color.ink, color: printed ? color.ink : color.white,
      boxShadow: on ? 'inset 0 0 0 3px ' + (printed ? color.ink : color.lanternLight) : undefined,
    }
  }
  return (
    <div role="group" aria-label="Revised or as printed" style={{ flex: 'none', height: 48, display: 'flex', border: '2.5px solid ' + color.card, borderRadius: radius.tile, overflow: 'hidden', boxShadow: shadow.major }}>
      <button data-sfx="toggle" aria-pressed={!p.printed} onClick={() => p.onPick(false)} style={half(false)}><LanternRingMark size={16} />REVISED</button>
      <button data-sfx="toggle" aria-pressed={p.printed} onClick={() => p.onPick(true)} style={half(true)}>PRINTED</button>
    </div>
  )
}

export function CardView(p: {
  card: CardFaceData; where: string; power: number; onBack: () => void
  /** `disabled`: drawn dashed, the label saying what can't be done */
  action?: { label: string; onPress: () => void; disabled?: boolean } | null; footer?: React.ReactNode
  /** a second move in the bar, between Back and the action (Saltroad's RESERVE); `anchor`: its data-dc name */
  second?: { label: string; onPress: () => void; anchor?: string } | null
  /** a watcher's view keeps only the bottom Back */
  noTopBack?: boolean
  /** the card lookup: a RULINGS pill in the top row (nothing when the card has no keyword or ruling); open/onOpen/onClose
   *  to hold its sheet from outside (a long press opens the card with it up) */
  rulings?: { set?: DcRulesSet; open?: boolean; onOpen?: () => void; onClose?: () => void; startOpen?: boolean }
}) {
  // a two-sided card can be turned over any time: the side asked for, or the other one
  const [turned, setTurned] = useState(false)
  // a revised card (Blackest Night) can be read as printed
  const [printed, setPrinted] = useState(false)
  const shown = turned && p.card.bl ? faceOf(p.card.bl.other, false)
    : printed && p.card.revised ? { ...p.card, text: p.card.revised.printed, revised: undefined } : p.card
  const backShown = shown.bl?.side === 'back'
  const front = p.card.bl ? (p.card.bl.side === 'front' ? p.card : faceOf(p.card.bl.other, false)) : null
  return (
    <div className="dc-anim dc-fade-in dc-ease-out" style={{ position: 'fixed', inset: 0, zIndex: 44, ...mo({ '--d': '220ms' }) }}>
      <DcFrame on="ink">
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, height: 40 }}>
          {p.noTopBack ? null : <Pill sfx="back" dark onPress={p.onBack}>← Back</Pill>}
          <div style={{ flex: 1, minWidth: 0, fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.15, letterSpacing: '.08em', color: color.mutedOnInk }}>{p.where}</div>
          {p.rulings ? <RulingsButton key={shown.id} card={shown} {...p.rulings} /> : null}
          <PowerBurst value={p.power} size={64} />
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          {/* full height, so the cover's max-height has something to measure: a tall card gives up picture first */}
          <div data-dc="cover" className="dc-anim dc-fly dc-ease-out" style={{ display: 'flex', alignItems: 'center', height: '100%', ...mo({ '--d': '280ms', '--k0': 0.5, '--o0': 0 }) }}>
            <CardFace key={shown.id + (printed ? ':printed' : '')} card={shown} variant="full" footer={turned ? undefined : p.footer} {...(dcSkin() === 'salt' ? { scrollText: true } : {})} style={{ width: coverWidth(214), boxShadow: shadow.coverOnDark, maxHeight: '100%' }} />
          </div>
        </div>
        {front ? <SideSwitch frontName={front.name} frontType={front.type} showingBack={backShown} onPick={b => setTurned(b !== (p.card.bl!.side === 'back'))} /> : null}
        {p.card.revised ? <RevisedSwitch printed={printed} onPick={setPrinted} /> : null}
        <BottomBar>
          <SecondaryButton sfx="back" onPress={p.onBack} tight={!!p.second}>Back</SecondaryButton>
          {p.second && !turned ? <SecondaryButton sfx="press" onPress={p.second.onPress} anchor={p.second.anchor} tight>{p.second.label}</SecondaryButton> : null}
          {turned
            // frame 7c: a cream bar button turns it back
            ? <button onClick={() => setTurned(false)} style={{ flex: 1, minWidth: 0, height: 52, whiteSpace: 'nowrap', border: '2.5px solid ' + color.card, background: color.card, borderRadius: radius.button,
                fontFamily: font.display, fontSize: 22, letterSpacing: '.05em', color: color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer' }}>
                ↻ SEE THE {p.card.bl!.side === 'back' ? 'BLACK LANTERN' : 'FRONT'}</button>
            : p.action ? <div data-dc="action" className="dc-anim dc-rise dc-ease-out" style={{ flex: 1, minWidth: 0, display: 'flex', ...mo({ '--d': '200ms', '--t': '300ms' }) }}>{p.action.disabled
              // a long reason wraps to two small lines, as End turn's wait does
              ? <WaitingButton>{p.action.label.length > 18 ? <span style={{ display: 'block', fontFamily: font.body, fontWeight: 700, fontSize: 13.5, letterSpacing: 0, lineHeight: 1.2, whiteSpace: 'normal' }}>{p.action.label}</span> : p.action.label}</WaitingButton>
              : <PrimaryButton sfx="press" onPress={p.action.onPress}>{p.action.label}</PrimaryButton>}</div> : null}
        </BottomBar>
      </DcFrame>
    </div>
  )
}

// ── The menu (behind YOU in the strip) ─────────────────────────────────────────────────────────────────────────

export function MenuView(p: { roomCode: string; onCards: () => void; onHero: () => void; onLeave: () => void; onBack: () => void; onSound: () => void
  /** table talk's two switches (final_A/dc-chat §6) */
  talk?: { emotes: boolean; bubbles: boolean; onEmotes: () => void; onBubbles: () => void
    /** the crowd rail (what watchers send); not offered to a watcher */
    crowd?: boolean; onCrowd?: () => void }
  /** Emerald Dawn: you at a glance (Will, Crypt, VP, who you lean towards), and four tiles for your piles and commander */
  you?: YouData }) {
  const watch = useWatch()
  const helper = useContext(DcHelperContext)
  const item = (label: string, note: string, onPress: () => void, danger = false, sfx?: string) => (
    <button data-sfx={sfx} onClick={onPress} style={{ flex: 'none', minHeight: 60, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 2, padding: '8px 14px',
      background: danger ? color.ink : color.card, color: danger ? color.card : color.ink, border: '2.5px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.major, cursor: 'pointer', textAlign: 'left' }}>
      <span style={{ fontFamily: font.display, fontSize: 22, letterSpacing: '.04em', lineHeight: 1 }}>{label}</span>
      <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.2, opacity: 0.85 }}>{note}</span>
    </button>
  )
  return (
    <div role="dialog" aria-label="Menu" className="dc-anim dc-fade-in dc-ease-out" style={{ position: 'fixed', inset: 0, zIndex: 46, ...mo({ '--d': '180ms' }) }}>
      <DcFrame>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, height: 40 }}>
          <Pill sfx="menuClose" onPress={p.onBack}>← Back</Pill>
          <div style={{ flex: 1, fontFamily: font.display, fontSize: 26, letterSpacing: '.05em' }}>MENU</div>
        </div>
        {/* everything between the title and the bar scrolls as one, so no row is ever out of reach */}
        <div data-dc="menu-scroll" style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, padding: '2px 6px 6px 2px' }}>
        {p.talk ? (
          <div style={{ flex: 'none' }}>
            <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.1em', opacity: 0.75, paddingTop: 2 }}>TABLE TALK</div>
            <TalkSetRow title="EMOTES" note="Other players’ emotes over their seats. You can still send yours." on={p.talk.emotes} onToggle={p.talk.onEmotes} />
            <TalkSetRow title="CHAT BUBBLES" note="Short messages over the sender’s seat. Off: messages only land in CHAT, with the badge on LOG." on={p.talk.bubbles} onToggle={p.talk.onBubbles} top />
            {p.talk.onCrowd ? <TalkSetRow title="CROWD" note="Emotes from the people watching, at the edge of the screen. Off: hidden and silent." on={p.talk.crowd !== false} onToggle={p.talk.onCrowd} top /> : null}
          </div>
        ) : null}
        {p.you ? <YouCard y={p.you} /> : null}
        <div style={{ color: color.ink, flex: 'none', background: color.white, border: '2.5px solid ' + color.ink, boxShadow: '4px 4px 0 ' + color.ink, transform: 'rotate(-1deg)', padding: '8px 12px 10px', textAlign: 'center' }}>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, letterSpacing: '.12em' }}>ROOM CODE</div>
          <div style={{ fontFamily: font.display, fontSize: p.you ? 40 : 56, lineHeight: 1, letterSpacing: '.14em', paddingLeft: '.14em' }}>{p.roomCode}</div>
        </div>
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 6 }}>
          {p.you ? null : item('YOUR CARDS', 'What you played, your discard pile and your deck.', p.onCards)}
          {p.you ? null : item('YOUR HERO','Read your hero\'s ability.', p.onHero)}
          {item('SOUND', 'Volumes, music, ambience, vibration.', p.onSound, false, 'sheetOpen')}
          {helper && item(helper.on ? 'TIPS: ON' : 'TIPS: OFF', 'Pointers as you play. Tap to turn them ' + (helper.on ? 'off.' : 'on.'), () => helper.setOn(!helper.on))}
          {helper && item('SHOW TIPS AGAIN', 'Start the first-game tips over.', () => { helper.replay(); p.onBack() })}
          {watch?.show && item('WATCHING', watchLabel(watch) + '. People watching see only what is played in the open.', () => { p.onBack(); watch.open() })}
          {item('LEAVE THE GAME', 'Your seat is kept: come back with the room code.', p.onLeave, true, 'leave')}
        </div>
        </div>
        <BottomBar><PrimaryButton sfx="menuClose" onPress={p.onBack}>BACK TO THE GAME</PrimaryButton></BottomBar>
      </DcFrame>
    </div>
  )
}

export interface YouData { name: string; lean: string; will: number; crypt: number; vp: number; deck: number; discard: number; commander: string
  onDeck: () => void; onDiscard: () => void; onCrypt: () => void; onCommander: () => void }

/** Emerald Dawn's YOU card: who you are at a glance, then DECK / DISCARD / CRYPT / COMMANDER as four tiles. */
function YouCard({ y }: { y: YouData }) {
  const stat = (n: number | string, label: string) => (
    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, lineHeight: 1 }}>
      <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 30 }}>{n}</b>
      <small style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.1em', marginTop: 3 }}>{label}</small>
    </span>
  )
  const tile = (label: string, big: string | number, note: string, on: () => void, gold?: boolean) => (
    <button data-sfx="sheetOpen" onClick={on} style={{ minHeight: 78, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 3, padding: '8px 12px', cursor: 'pointer', textAlign: 'left',
      background: gold ? color.gold : color.card, color: color.ink, border: '2.5px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.major }}>
      <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.1em' }}>{label}</span>
      <span style={{ fontFamily: font.display, fontSize: 28, letterSpacing: '.02em', lineHeight: 1, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{big}</span>
      <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, opacity: 0.8 }}>{note}</span>
    </button>
  )
  return (
    <div data-dc="you" style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ background: color.white, color: color.ink, border: '2.5px solid ' + color.ink, boxShadow: '4px 4px 0 ' + color.ink, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: font.display, fontSize: 26, letterSpacing: '.04em', lineHeight: 1 }}>{y.name.toUpperCase()}</span>
          <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, color: color.muted }}>{y.lean}</span>
        </div>
        <div style={{ display: 'flex' }}>{stat(y.will, 'WILL')}{stat(y.crypt, 'CRYPT')}{stat(y.vp, 'VP')}</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {tile('DECK', y.deck, 'what is coming', y.onDeck)}
        {tile('DISCARD', y.discard, 'Undying and Recall', y.onDiscard)}
        {tile('CRYPT', y.crypt, 'Resurrect pool', y.onCrypt)}
        {tile('COMMANDER', y.commander, y.commander === 'None yet' ? 'tap to see all twelve' : 'tap to read it', y.onCommander, true)}
      </div>
    </div>
  )
}

// ── S6b · Your piles; S6c · a player────────────────────────────────────────────────────────────────────────────

export interface PileTab { id: string; label: string; cards: { key: string; card: CardFaceData; count: number }[]; note?: string
  /** a line over the grid (Blackest Night's Crypt: what it is, and its VP) */
  caption?: React.ReactNode
  /** drawn instead of the grid (Justice League Dark's score pile, README 07) */
  body?: React.ReactNode }

export function PilesView(p: { title: string; tabs: PileTab[]; tab: string; onTab: (t: string) => void; onCard?: (key: string) => void; onBack: () => void; footer?: React.ReactNode; extra?: React.ReactNode }) {
  const t = p.tabs.find(x => x.id === p.tab) ?? p.tabs[0]
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 43 }}>
      <DcFrame>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, height: 30 }}>
          <div style={{ flex: 1, fontFamily: font.display, fontSize: 28, letterSpacing: '.04em' }}>{p.title}</div>
        </div>
        <Tabs tabs={p.tabs.map(x => ({ id: x.id, label: x.label, count: x.cards.reduce((n, c) => n + c.count, 0) }))} active={t.id} onTab={p.onTab} />
        {t.caption}
        {t.body ?? <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gridAutoRows: 150, gap: 8, alignContent: 'start', padding: '2px 4px 4px 0' }}>
          {t.cards.map(c => (
            <div key={c.key} data-sfx={p.onCard ? 'cardOpen' : 'none'} onClick={() => p.onCard?.(c.key)} style={{ display: 'flex', justifyContent: 'center' }}>
              <CardFace card={c.card} variant="mini" countTag={c.count} style={{ width: '100%', height: 146 }} />
            </div>
          ))}
          {t.cards.length === 0 ? <div style={{ gridColumn: '1 / -1', fontFamily: font.body, fontWeight: 700, fontSize: 14, color: onGround.muted, paddingTop: 20, textAlign: 'center' }}>Empty.</div> : null}
        </div>}
        {t.note && !t.body ? <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12.5, color: onGround.muted }}>{t.note}</div> : null}
        {p.extra}
        <BottomBar>
          {p.footer}
          <PrimaryButton sfx="back" onPress={p.onBack}>BACK</PrimaryButton>
        </BottomBar>
      </DcFrame>
    </div>
  )
}

/** "1 weapon · trophy:" before the trophy buttons, or that every one went into their deck */
const spoilsWords = (weapons: number, trophies: number) => !trophies ? 'all taken as weapons'
  : (weapons ? `${weapons} ${weapons === 1 ? 'weapon' : 'weapons'} · ` : '') + (trophies === 1 ? 'trophy:' : 'trophies:')

/** Emerald Dawn's player sheet (the user, 2026-12-09: "clicking on another players piles is designed poorly"): a green masthead
 *  with who they are, one counts row (Crypt and Will in it), what they have in play, their Crypt always open as big cards,
 *  and mute / kick as two small pills at the foot instead of a block at the top. */
function EdPlayerSheet(p: Parameters<typeof PlayerView>[0]) {
  const b = p.balanced!
  const crypt = p.bn?.crypt ?? []
  const cell = (label: string, n: number | string, hi = false) => (
    <div style={{ flex: 1, textAlign: 'center', padding: '6px 0', background: hi ? color.gold : 'transparent' }}>
      <div style={{ fontFamily: font.display, fontSize: 28, lineHeight: 1 }}>{n}</div>
      <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: color.muted }}>{label}</div>
    </div>
  )
  const grid = (cards: CardFaceData[], h: number) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gridAutoRows: h + 4, gap: 8 }}>
      {cards.map((c, i) => <CardFace key={c.id + i} card={c} variant="mini" onPress={() => p.onCard(c.id)} style={{ width: '100%', height: h }} />)}
    </div>
  )
  const pill = (on: boolean, danger: boolean, label: string, sfx: string, onPress: () => void) => (
    <button data-sfx={sfx} onClick={onPress} aria-pressed={on} style={{ flex: 1, minHeight: 40, padding: '0 10px', cursor: 'pointer', border: '2px solid ' + color.ink, borderRadius: 20, background: on ? (danger ? color.alarm : color.ink) : 'transparent',
      color: on ? color.white : color.ink, fontFamily: font.display, fontSize: 14, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</button>
  )
  const head = (label: string, note?: string) => (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, borderBottom: '2px solid ' + color.ink, paddingBottom: 3 }}>
      <span style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.06em' }}>{label}</span>
      {note ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.muted }}>{note}</span> : null}
    </div>
  )
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 43 }}>
      <DcFrame>
        <PlayerStrip seats={p.seats} />
        <div role="dialog" aria-label={p.name} style={{ color: color.ink, flex: '1 1 0', minHeight: 0, margin: '0 -12px', background: color.card, borderTop: '2.5px solid ' + color.ink, borderRadius: '12px 12px 0 0',
          boxShadow: '0 -4px 0 rgba(43,33,25,.18)', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 'none', position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 12, padding: '22px 12px 12px 14px', background: ED_A, color: color.card, borderBottom: '2.5px solid ' + color.ink }}>
            <RaysLayer a={ED_A} b={ED_B} spin={false} />
            <EdDots />
            <EdKicker label="Player" />
            <span style={{ position: 'relative', flex: 'none' }}><HeroDisc hero={p.hero} initial={p.name.trim()[0]?.toUpperCase()} size={60} faceDown={p.frozen} /></span>
            <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: font.display, fontSize: 32, lineHeight: 0.95, letterSpacing: '.03em', color: color.gold, textShadow: '2px 2px 0 ' + color.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name.toUpperCase()}</div>
              <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, letterSpacing: '.08em', marginTop: 3, color: color.mutedOnInk }}>{p.frozen ? 'FROZEN' : b.commander ? 'COMMANDER · ' + b.commander.toUpperCase() : 'NO COMMANDER YET'}</div>
            </div>
            <button data-sfx="sheetClose" onClick={p.onBack} aria-label="Close" style={{ position: 'relative', width: 44, height: 44, flex: 'none', border: '2px solid ' + color.card, borderRadius: '50%', background: 'transparent', color: color.card, fontFamily: font.body, fontWeight: 700, fontSize: 20, cursor: 'pointer' }}>✕</button>
          </div>
          <div style={{ flex: 'none', padding: 14, display: 'flex', flexDirection: 'column', gap: 12, minHeight: 'min-content' }}>
            <div style={{ display: 'flex', border: '2px solid ' + color.ink, borderRadius: radius.tile, overflow: 'hidden' }}>
              {cell('HAND', p.hand)}{cell('DECK', p.deck)}{cell('DISCARD', p.discard)}{cell('CRYPT', crypt.length)}{cell('WILL', b.will + '/10', b.will >= 10)}
            </div>
            {p.locations.length ? <>{head('IN PLAY', p.locations.length + ' · stay for the whole game')}{grid(p.locations, 128)}</> : null}
            {p.trophies?.beaten ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, fontFamily: font.body, fontWeight: 600, fontSize: 12.5 }}>
                <span>★ Owned villains: {p.trophies.beaten}</span>
                {p.trophies.cards.map(c => (
                  <button key={c.id} data-sfx="cardOpen" onClick={() => p.onCard(c.id)} style={{ minHeight: 40, padding: '2px 10px', background: color.gold, color: color.ink, border: '2px solid ' + color.ink, borderRadius: radius.tile, fontFamily: font.display, fontSize: 14, letterSpacing: '.03em', cursor: 'pointer' }}>{c.name.toUpperCase()} · {c.vp} VP</button>
                ))}
              </div>
            ) : null}
            {head('CRYPT · ' + crypt.length, 'face up for everyone · Resurrect can take from it')}
            {crypt.length ? grid(crypt, 140) : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, color: color.muted }}>Nothing in their Crypt yet.</div>}
            {p.discardTop ? <>{head('TOP OF THEIR DISCARD')}<div style={{ width: '33%' }}><CardFace card={p.discardTop} variant="mini" onPress={() => p.onCard(p.discardTop!.id)} style={{ width: '100%', height: 128 }} /></div></> : null}
            {p.kick?.out ? <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.alarm }}>{p.name} was voted out: their turns pass.</div> : null}
            {p.mute || (p.kick && !p.kick.out) ? (
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                {p.mute ? pill(p.mute.on, false, p.mute.on ? '✓ MUTED' : 'MUTE', 'toggle', p.mute.onToggle) : null}
                {p.kick && !p.kick.out ? pill(p.kick.mine, true, (p.kick.mine ? '✓ KICK ' : 'VOTE KICK ') + p.kick.votes + '/' + p.kick.need, 'toggle', p.kick.onToggle) : null}
              </div>
            ) : null}
          </div>
        </div>
      </DcFrame>
    </div>
  )
}

export function PlayerView(p: {
  seats: Seat[]; name: string; hero: HeroId | undefined; heroName: string; ability: string; frozen: boolean
  deck: number; hand: number; discard: number; locations: CardFaceData[]; discardTop: CardFaceData | null; onCard: (id: string) => void; onBack: () => void
  /** Justice League Dark: their score pile, in full (it's public), and its VP */
  scorePile?: { cards: CardFaceData[]; vp: number }
  /** table talk (final_A/dc-chat §6): MUTE them */
  mute?: { on: boolean; onToggle: () => void }
  /** vote kick (the user, 2026-11-08): your vote, the votes so far and how many it needs */
  kick?: { mine: boolean; votes: number; need: number; out: boolean; onToggle: () => void }
  /** Blackest Night (frame 8b): their Crypt (public, its VP not shown) and their Threshold line; the sheet turns to tabs */
  bn?: { crypt: CardFaceData[]; line: number
    /** War of Light: the card types in their pile, for Delirium in Threshold's place */
    types?: CardType[] }
  /** War of Light: the Super-Villains they've beaten, and the ones kept as trophies (public: they sit in front) */
  /** War of Light Balanced: their Will and the commander they've called ('' until then); no Threshold */
  balanced?: { will: number; commander: string }
  trophies?: { cards: CardFaceData[]; beaten: number
    /** War of Light Balanced: no weapons; every villain beaten is owned (works every turn, outside the Battery's slots) */
    owned?: boolean }
}) {
  const [tab, setTab] = useState<'locations' | 'discard' | 'crypt'>('crypt')
  const edBal = p.balanced
  if (edBal) return <EdPlayerSheet {...p} />
  const count = (label: string, n: number) => (
    <div style={{ flex: 1, textAlign: 'center' }}>
      <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.08em', color: color.muted }}>{label}</div>
      <div style={{ fontFamily: font.display, fontSize: 30, lineHeight: 1 }}>{n}</div>
    </div>
  )
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 43 }}>
      <DcFrame>
        <PlayerStrip seats={p.seats} />
        <div role="dialog" aria-label={p.name} style={{ color: color.ink, flex: '1 1 0', minHeight: 0, margin: '0 -12px', background: color.card, borderTop: '2.5px solid ' + color.ink, borderRadius: '12px 12px 0 0',
          boxShadow: '0 -4px 0 rgba(43,33,25,.18)', padding: 14, display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <HeroDisc hero={p.hero} initial={p.balanced ? p.name.trim()[0]?.toUpperCase() : undefined} size={60} faceDown={p.frozen} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: font.display, fontSize: 32, lineHeight: 0.9, letterSpacing: '.03em' }}>{p.name.toUpperCase()}</div>
              <div style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', color: color.muted }}>{p.frozen ? 'FROZEN' : p.balanced ? (p.balanced.commander ? p.balanced.commander.toUpperCase() : 'NO COMMANDER YET') : p.heroName.toUpperCase()}</div>
              <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, lineHeight: 1.25 }}>{p.ability}</div>
            </div>
            <button data-sfx="sheetClose" onClick={p.onBack} aria-label="Close" style={{ width: 44, height: 44, flex: 'none', border: '2px solid ' + color.ink, borderRadius: '50%', background: 'transparent', fontFamily: font.body, fontWeight: 700, fontSize: 20, color: color.ink }}>✕</button>
          </div>
          {p.mute ? (
            // the player's sheet is the card colour on both grounds
            <DcNight.Provider value={false}><div style={{ margin: '-6px 0 -4px' }}>
              <TalkSetRow title={'MUTE ' + p.name.toUpperCase()} note={'Hides ' + p.name + '’s emotes and chat bubbles. ' + p.name + '’s messages still land in CHAT, without the badge.'}
                on={p.mute.on} onToggle={p.mute.onToggle} top bottom />
            </div></DcNight.Provider>
          ) : null}
          {p.kick ? (
            p.kick.out ? <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.alarm }}>{p.name} was voted out: their turns pass.</div> : (
            <button data-sfx="toggle" onClick={p.kick.onToggle} style={{ flex: 'none', minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '0 12px', cursor: 'pointer',
              background: p.kick.mine ? color.alarm : color.card, color: p.kick.mine ? color.white : color.ink, border: '2px solid ' + color.ink, borderRadius: radius.tile, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em' }}>
              <span>{p.kick.mine ? '✓ YOU VOTED TO KICK' : 'VOTE TO KICK ' + p.name.toUpperCase()}</span>
              <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5 }}>{p.kick.votes} of {p.kick.need}</span>
            </button>)
          ) : null}
          {p.bn ? (() => {
            // Blackest Night: HAND / DECK / DISCARD (gold while their Threshold is on) / CRYPT, the pips, then tabs
            const on = !p.balanced && p.discard >= p.bn.line
            const cell = (label: string, n: number, gold = false) => (
              <div style={{ flex: 1, textAlign: 'center', padding: '6px 0', background: gold ? color.gold : 'transparent' }}>
                <div style={{ fontFamily: font.display, fontSize: 30, lineHeight: 1 }}>{n}</div>
                <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.08em', color: color.muted }}>{label}</div>
              </div>
            )
            const shown = tab === 'locations' ? p.locations : tab === 'discard' ? (p.discardTop ? [p.discardTop] : []) : p.bn.crypt
            return (
              <>
                <div style={{ flex: 'none', display: 'flex', border: '2px solid ' + color.ink, borderRadius: radius.tile, overflow: 'hidden' }}>{cell('HAND', p.hand)}{cell('DECK', p.deck)}{cell('DISCARD', p.discard, on)}{cell('CRYPT', p.bn.crypt.length)}{p.balanced ? cell('WILL', p.balanced.will) : null}</div>
                {p.balanced ? null : p.bn.types ? (
                  // War of Light: Delirium, not Threshold (the user, 2026-11-08)
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontFamily: font.body, fontWeight: 600, fontSize: 12.5 }}>
                    <span style={{ display: 'flex', gap: 2 }}>{PILE_TYPES.map(t => <TypeMark key={t} type={t} size={14} missing={!p.bn!.types!.includes(t)} />)}</span>
                    <span>{`${p.name} has ${p.bn.types.length} type${p.bn.types.length === 1 ? '' : 's'} for Delirium`}</span>
                  </div>
                ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontFamily: font.body, fontWeight: 600, fontSize: 12.5 }}>
                  <Pips n={p.discard} line={p.bn.line} small />
                  <span>{on ? `${p.name}’s Threshold is on` : `${p.bn.line - p.discard} more for ${p.name}’s Threshold`}</span>
                </div>
                )}
                {p.trophies?.beaten ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, fontFamily: font.body, fontWeight: 600, fontSize: 12.5 }}>
                    <span>{p.trophies.owned ? `★ Owned villains: ${p.trophies.beaten} · work every turn, outside the Battery’s slots` : `★ Super-Villains beaten: ${p.trophies.beaten} · ${spoilsWords(p.trophies.beaten - p.trophies.cards.length, p.trophies.cards.length)}`}</span>
                    {p.trophies.cards.map(c => (
                      <button key={c.id} data-sfx="cardOpen" onClick={() => p.onCard(c.id)} style={{ minHeight: 44, padding: '2px 10px', background: color.gold, color: color.ink, border: '2px solid ' + color.ink, borderRadius: radius.tile,
                        fontFamily: font.display, fontSize: 14, letterSpacing: '.03em', cursor: 'pointer' }}>{c.name.toUpperCase()} · {c.vp} VP</button>
                    ))}
                  </div>
                ) : null}
                <div style={{ display: 'flex', gap: 8 }}>
                  {([['locations', `LOCATIONS ${p.locations.length}`], ['discard', 'DISCARD TOP'], ['crypt', `CRYPT ${p.bn.crypt.length}`]] as const).map(([id, label]) => (
                    <button key={id} data-sfx="tab" onClick={() => setTab(id)} aria-pressed={tab === id} style={{ flex: 1, height: 40, border: '2px solid ' + color.ink, borderRadius: radius.tile,
                      background: tab === id ? color.ink : color.card, color: tab === id ? color.card : color.ink, fontFamily: font.display, fontSize: 16, letterSpacing: '.04em', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>{id === 'crypt' ? <CryptMark size={12} /> : null}{label}</button>
                  ))}
                </div>
                {shown.length ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gridAutoRows: 150, gap: 8 }}>
                    {shown.map((c, i) => <CardFace key={c.id + i} card={c} variant="mini" onPress={() => p.onCard(c.id)} style={{ width: '100%', height: 146 }} />)}
                  </div>
                ) : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, color: color.muted }}>{tab === 'crypt' ? 'Nothing in their Crypt yet.' : 'Empty.'}</div>}
                <div style={{ marginTop: 'auto', fontFamily: font.body, fontWeight: 600, fontSize: 12.5, color: color.muted }}>A Crypt is face up for everyone. Its VP is counted at the end, like the rest of {p.name}’s cards.</div>
              </>
            )
          })() : <>
          <div style={{ display: 'flex', border: '2px solid ' + color.ink, borderRadius: radius.tile, padding: '6px 0' }}>{count('DECK', p.deck)}{count('HAND', p.hand)}{count('DISCARD', p.discard)}</div>
          {p.locations.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <Label note="Stay for the whole game">LOCATIONS · {p.locations.length}</Label>
              {p.locations.map((l, i) => <CardFace key={l.id + i} card={l} variant="row" onPress={() => p.onCard(l.id)} style={{ minHeight: 60, maxHeight: 72 }} />)}
            </div>
          ) : null}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Label note="Face up">DISCARD PILE · TOP CARD</Label>
            {p.discardTop ? <CardFace card={p.discardTop} variant="row" onPress={() => p.onCard(p.discardTop!.id)} style={{ minHeight: 60, maxHeight: 60 }} />
              : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, color: color.muted }}>Empty.</div>}
          </div>
          {p.scorePile ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <Label note={'Sealed: out of their deck · ' + p.scorePile.vp + ' VP'}>SCORE PILE · {p.scorePile.cards.length}</Label>
              {p.scorePile.cards.length ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gridAutoRows: 104, gap: 6 }}>
                  {p.scorePile.cards.map((c, i) => <CardFace key={c.id + i} card={c} variant="mini" onPress={() => p.onCard(c.id)} style={{ width: '100%', height: 100 }} />)}
                </div>
              ) : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, color: color.muted }}>Nothing Sealed yet.</div>}
            </div>
          ) : null}
          <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5, color: color.muted }}>{p.scorePile ? 'The VP in their deck stay hidden until the end.' : 'Victory Points stay hidden until the end.'}</div>
          </>}
        </div>
        <BottomBar><PrimaryButton sfx="back" onPress={p.onBack}>BACK</PrimaryButton></BottomBar>
      </DcFrame>
    </div>
  )
}

// ── S7 · A Super-Villain revealed ───────────────────────────────────────────────────────────────────────────────

export function RevealView(p: {
  card: CardFaceData; left: number; firstAppearance: string; chips: { name: string; status: string; you?: boolean }[]
  action: string; onAction: () => void; compact: boolean
  /** Justice League Dark: the Reward when defeated, and whether no Defense stops the First Appearance */
  reward?: string; unavoidable?: boolean
  /** Justice League Dark: the stack track, a dot per villain in the game (defeated, this one, still to come) */
  track?: { defeated: number; total: number }
}) {
  const dark = !!p.card.level
  // round 3 §5: where the First Appearance box and each chip are (layout boxes, so the arc in flight doesn't matter)
  const rootEl = useRef<HTMLDivElement>(null)
  const faEl = useRef<HTMLDivElement>(null)
  const cardEl = useRef<HTMLDivElement>(null)
  const chipEls = useRef<(HTMLDivElement | null)[]>([])
  const [geo, setGeo] = useState<{ from: { x: number; y: number }; chips: { x: number; y: number; w: number; h: number; you?: boolean }[]; badge?: { x: number; y: number } } | null>(null)
  useLayoutEffect(() => {
    const r = rootEl.current, f = faEl.current
    if (!r || !f || !dark) return
    const fb = measureEl(r, f)
    const cb = cardEl.current ? measureEl(r, cardEl.current) : null
    setGeo({ badge: cb ? { x: cb.x + cb.w - 30, y: cb.y + 58 } : undefined, from: { x: fb.x + fb.w / 2, y: fb.y + fb.h }, chips: chipEls.current.map((el, i) => (el ? { ...measureEl(r, el), you: p.chips[i]?.you } : null)).filter((x): x is NonNullable<typeof x> => !!x) })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const boltAt = (i: number) => (p.unavoidable ? 1950 : 1350 + 60 * i)
  return (
    <div ref={rootEl} role="alertdialog" data-dc="takeover" aria-label={'New Super-Villain: ' + p.card.name} style={{ position: 'fixed', inset: 0, zIndex: 48, overflow: 'hidden', background: dark ? night.ground : color.villainBanner }}>
      <Ring at={{ x: viewW() / 2, y: viewH() * 0.45 }} size={viewW() * 1.1} delay={700} dur={600} />
      <div style={{ position: 'absolute', inset: 0, zIndex: 60, pointerEvents: 'none' }}>
        <Sfx text="BOOM" at={{ x: viewW() * 0.72, y: viewH() * 0.2 }} size={56} delay={720} rb={10} out={800} />
        {/* round 3 §5: the First Appearance hits every player (POW!); an unavoidable one turns the takeover upside
            down (VWORRP!), and the shield over your chip splits: NO DEFENSE, then WHAM! */}
        {dark && p.firstAppearance && !p.unavoidable ? <Sfx text="POW!" at={{ x: viewW() * 0.3, y: viewH() * 0.74 }} size={40} delay={1560} rb={-10} out={600} /> : null}
        {dark && p.unavoidable ? <>
          <Sfx text="VWORRP!" at={{ x: viewW() * 0.5, y: viewH() * 0.3 }} size={48} delay={600} rb={-6} mystic out={700} />
          <Sfx text="WHAM!" at={{ x: viewW() * 0.72, y: viewH() * 0.85 }} size={44} delay={1950} rb={8} out={600} />
        </> : null}
        {/* the bolts, from the First Appearance to every chip (60 apart; an unavoidable one all at once, thicker) */}
        {geo && p.firstAppearance ? geo.chips.map((ch, i) => (
          <Pulse key={i} from={geo.from} to={{ x: ch.x + ch.w / 2, y: ch.y + ch.h / 2 }} delay={boltAt(i)} dur={240} size={p.unavoidable ? 18 : 12} />
        )) : null}
        {geo?.badge && p.card.level ? <Ring at={geo.badge} size={70} tone="mystic" delay={900} dur={440} /> : null}
        {geo && p.unavoidable ? (() => {
          const you = geo.chips.find(ch => ch.you) ?? geo.chips[0]
          return you ? <>
            {/* on your own chip, never over the card's attack box above it */}
            <ShieldSplit at={{ x: you.x + you.w / 2, y: you.y + you.h / 2 }} size={40} delay={1600} />
            <Stamp text="NO DEFENSE" at={{ x: you.x + you.w / 2, y: you.y + you.h / 2 }} size={16} delay={1860} rb={-4} />
          </> : null
        })() : null}
      </div>
      <div className="dc-anim dc-fade-in" style={{ position: 'absolute', inset: 0, ...mo({ '--d': '200ms', '--t': '600ms' }) }}>
        {dark ? <RaysLayer a={night.ground} b="#173b3f" /> : <RaysLayer a={color.villainBanner} b="#7a2a76" />}
        {isEd() ? <EdScene label="New Super-Villain" fan="35%" /> : null}
      </div>
      {/* the Upside-Down Man: the whole takeover turns over (+700) and rights itself (by +1600) */}
      <div className={dark && p.unavoidable ? 'dc-anim dc-flipover dc-ease-inout' : undefined} style={{ position: 'absolute', inset: 0, ...(dark && p.unavoidable ? ownTiming(900, 700) : {}) }}>
      <DcFrame on="none" className={dark && p.unavoidable ? 'dc-anim dc-shake dc-ease-shake' : undefined} style={{ color: color.white, ...(dark && p.unavoidable ? ownTiming(360, 1700) : {}) }}>
        <div style={{ flex: 'none', minHeight: 58 }}>
          <Shout size={40} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '240ms', '--t': '760ms', '--k': 1.8 })}>NEW SUPER-VILLAIN!</Shout>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13, marginTop: 4 }}>{p.card.level ? 'Level ' + p.card.level + ' of 4 · ' : 'On every phone at once · '}{p.left} left in the stack</div>
          {p.track ? (
            // a dot per villain in the game: defeated ✓, this one (it pops in), still to come dashed (README 09)
            <div aria-label={`Villain ${p.track.defeated + 1} of ${p.track.total}`} style={{ display: 'flex', gap: 5, marginTop: 6 }}>
              {Array.from({ length: p.track.total }, (_, i) => i < p.track!.defeated
                ? <span key={i} style={{ width: 24, height: 24, borderRadius: '50%', background: color.muted, color: color.card, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 13 }}>✓</span>
                : i === p.track!.defeated
                  ? <span key={i} className="dc-anim dc-slam dc-ease-snap" style={{ width: 24, height: 24, boxSizing: 'border-box', borderRadius: '50%', background: color.alarm, border: '2px solid ' + color.card, ...mo({ '--d': '160ms', '--t': '1250ms', '--k': 1.8 }) }} />
                  : <span key={i} style={{ width: 24, height: 24, boxSizing: 'border-box', borderRadius: '50%', border: '2px dashed ' + night.mystic }} />)}
            </div>
          ) : null}
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', perspective: 800 }}>
          {/* the Upside-Down Man: everything turns over (460), holds, and rights itself (420), from +560 */}
          <div style={{ display: 'flex', maxHeight: '100%' }}>
          <div ref={cardEl} className="dc-anim dc-arc" style={{ display: 'flex', maxHeight: '100%', position: 'relative',
            ...mo(dark
              ? { '--d': '320ms', '--t': '0ms', '--dx': '0px', '--dy': '40px', '--k0': 0.6, '--kz': 1.04, '--r0': '0deg', '--lift': '0px', '--o0': 0 }
              : { '--d': '560ms', '--dx': Math.round(viewW() * 0.42) + 'px', '--dy': Math.round(viewH() * 0.6) + 'px', '--k0': 0.22, '--kz': 1.05, '--r0': '18deg', '--lift': '80px', '--o0': 0.4 }) }}>
            <div aria-hidden className="dc-anim dc-flip-a dc-ease-in dc-fwd" style={{ position: 'absolute', inset: 0, zIndex: 2, ...mo({ '--d': '180ms', '--t': '330ms' }) }}><CardBack style={{ borderRadius: 8 }} /></div>
            <div className="dc-anim dc-flip-b dc-ease-out" style={{ display: 'flex', maxHeight: '100%', ...mo({ '--d': '220ms', '--t': '500ms' }) }}>
            <CardFace card={p.card} variant="full" sfx={false} style={{ width: coverWidth(320, 260), boxShadow: shadow.coverOnDark, maxHeight: '100%' }}
              footer={p.firstAppearance || p.reward ? (
                <>
                  {p.firstAppearance ? (
                    <div ref={faEl} className="dc-anim dc-unroll dc-ease-out" style={{ margin: '2px -11px', background: color.alarm, color: color.white, padding: p.unavoidable ? '0 0 7px' : '7px 11px', transformOrigin: 'top', ...mo({ '--d': '260ms', '--t': '940ms' }) }}>
                      {p.unavoidable ? (
                        <div className="dc-anim dc-slam dc-ease-snap" style={{ display: 'flex', alignItems: 'baseline', gap: 8, background: color.ink, padding: '4px 11px', marginBottom: 5, ...mo({ '--d': '180ms', '--t': '1200ms', '--k': 1.6 }) }}>
                          <span style={{ alignSelf: 'center' }}><UnavoidableMark size={16} /></span>
                          <span style={{ fontFamily: font.display, fontSize: 16, letterSpacing: '.06em', color: color.gold }}>UNAVOIDABLE</span>
                          <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11, color: color.card }}>No Defense stops it</span>
                        </div>
                      ) : null}
                      <div style={{ padding: p.unavoidable ? '0 11px' : undefined }}>
                        <div style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.06em' }}>{dcWord('FIRST APPEARANCE')} · ATTACK</div>
                        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: p.compact ? 14 : 15.5, lineHeight: 1.25 }}>{p.firstAppearance}</div>
                      </div>
                    </div>
                  ) : null}
                  {p.reward ? (
                    <div style={{ margin: '2px -11px 0', background: color.white, color: color.ink, borderTop: '2px solid ' + color.ink, padding: '6px 11px' }}>
                      <span style={{ fontFamily: font.display, fontSize: 15, letterSpacing: '.06em' }}>REWARD · </span>
                      <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: p.compact ? 13 : 14, lineHeight: 1.25 }}>{p.reward}</span>
                    </div>
                  ) : null}
                </>
              ) : null} />
            </div>
          </div>
          </div>
        </div>
        <div style={{ flex: 'none', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {p.chips.map((c, i) => (
            <div key={c.name + i} ref={el => { chipEls.current[i] = el }} className="dc-anim dc-slam dc-ease-snap" style={{ position: 'relative', background: c.you ? color.gold : color.card, color: color.ink, border: '2px solid ' + color.ink, borderRadius: radius.tile,
              ...mo({ '--d': '160ms', '--t': `${1200 + 80 * i}ms`, '--k': 0.4, '--ra': '0deg' }) }}>
              {/* a bolt lands: the chip knocks and flashes red */}
              <div className={dark && p.firstAppearance ? 'dc-anim dc-knock dc-ease-out' : undefined} style={{ padding: '4px 8px', display: 'flex', justifyContent: 'space-between', gap: 6, ...(dark ? mo({ '--d': '320ms', '--t': (boltAt(i) + 220) + 'ms', '--kx': '5px' }) : {}) }}>
                <span style={{ fontFamily: font.display, fontSize: 15, letterSpacing: '.04em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.you ? 'YOU' : c.name.toUpperCase()}</span>
                <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, whiteSpace: 'nowrap' }}>{c.status}</span>
              </div>
              {dark && p.firstAppearance ? <i aria-hidden className="dc-anim dc-flash dc-fwd" style={{ position: 'absolute', inset: 0, borderRadius: radius.tile, background: color.alarm, opacity: 0, pointerEvents: 'none', ...mo({ '--d': '360ms', '--t': (boltAt(i) + 220) + 'ms' }) }} /> : null}
            </div>
          ))}
        </div>
        <BottomBar><PrimaryButton sfx="confirm" onPress={p.onAction}>{p.action}</PrimaryButton></BottomBar>
      </DcFrame>
      </div>
    </div>
  )
}

/** A wrapper's own duration and delay, set on its animation itself rather than as --d / --t (custom properties are
 *  inherited: an animated element inside that sets none of its own would take the wrapper's delay). */
const ownTiming = (d: number, t: number): React.CSSProperties => ({ animationDuration: `calc(${d}ms * var(--dc-speed))`, animationDelay: `calc(${t}ms * var(--dc-speed))` })

// ── 1c · Heroes dealt ───────────────────────────────────────────────────────────────────────────────────────────

/** A hero as a full cover: the picture, the name and the ability. Frozen (Captain Cold) says so. */
function HeroCover({ hero, heroName, ability, frozen, label = 'HERO · YOURS ALL GAME', width = 280, className, style }: {
  hero: HeroId; heroName: string; ability: string; frozen?: boolean; label?: string; width?: number; className?: string; style?: React.CSSProperties
}) {
  return (
    <div className={className} style={{ width, maxHeight: '100%', display: 'flex', flexDirection: 'column', background: color.card, color: color.ink, border: '3px solid ' + color.ink,
      borderRadius: radius.cover, boxShadow: shadow.coverOnDark, overflow: 'hidden', ...style }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, padding: '8px 10px', borderBottom: '3px solid ' + color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 13, letterSpacing: '.08em' }}>
        <VpMark size={18} />{label}
      </div>
      <CardArt cardId={hero} type="hero" iconSize={160} dot={6} art={heroArt[hero]} hiRes style={{ flex: '0 1 auto', aspectRatio: '1 / 1', minHeight: 60, borderBottom: '3px solid ' + color.ink, opacity: frozen ? 0.45 : 1 }} />
      <div style={{ flex: 'none', padding: '8px 11px 12px' }}>
        <div style={{ fontFamily: font.display, fontSize: 40, lineHeight: 0.9, letterSpacing: '.03em' }}>{heroName.toUpperCase()}</div>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 16, lineHeight: 1.25 }}>{ability}</div>
        {frozen ? <div style={{ marginTop: 6, background: color.ink, color: color.card, padding: '5px 8px', fontFamily: font.body, fontWeight: 700, fontSize: 13.5, lineHeight: 1.25 }}>
          FROZEN: Captain Cold turned your hero face down. No ability until he’s defeated.</div> : null}
      </div>
    </div>
  )
}

/** Your hero, read at any time (tap it in the strip, or in the bar while watching). */
export function HeroView(p: { hero: HeroId; heroName: string; ability: string; frozen: boolean; onBack: () => void; noTopBack?: boolean; title?: string }) {
  return (
    <div role="dialog" aria-label={'Your hero, ' + p.heroName} style={{ position: 'fixed', inset: 0, zIndex: 44, overflow: 'hidden', background: color.ink }}>
      <RaysLayer a={color.ink} b="#3a2d22" />
      <DcFrame on="none" style={{ color: color.card }}>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, height: 40 }}>
          {p.noTopBack ? null : <Pill sfx="back" dark onPress={p.onBack}>← Back</Pill>}
          <div style={{ flex: 1, fontFamily: font.body, fontWeight: 700, fontSize: 12.5, letterSpacing: '.08em', color: color.mutedOnInk }}>{p.title ?? 'YOUR HERO'}</div>
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div data-dc="cover" style={{ display: 'flex', maxHeight: '100%' }}><HeroCover hero={p.hero} heroName={p.heroName} ability={p.ability} frozen={p.frozen} width={coverWidth(214, 150)} className="dc-anim dc-fly dc-ease-out" style={mo({ '--d': '280ms', '--k0': 0.5, '--o0': 0 })} /></div>
        </div>
        <BottomBar><PrimaryButton sfx="back" onPress={p.onBack}>BACK</PrimaryButton></BottomBar>
      </DcFrame>
    </div>
  )
}

export function HeroesDealtView(p: { hero: HeroId; heroName: string; ability: string; others: string[]; onGo: () => void; title?: string
  /** after a draft: where you play ("You play 2nd") */
  plays?: string }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 49, overflow: 'hidden', background: color.ink }}>
      <RaysLayer a={color.ink} b="#3a2d22" />
      <DcFrame on="none" style={{ color: color.card }}>
        <Shout size={46} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '240ms', '--t': '420ms' })}>{p.title ?? 'HEROES DEALT!'}</Shout>
        <div style={{ flex: 'none', fontFamily: font.display, fontSize: 20, letterSpacing: '.06em' }}>YOU ARE</div>
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', perspective: 800 }}>
          <HeroCover hero={p.hero} heroName={p.heroName} ability={p.ability} width={coverWidth(330, 130)} className="dc-anim dc-flip-b dc-ease-out" style={mo({ '--d': '240ms', '--t': '240ms' })} />
        </div>
        {p.plays ? <div style={{ flex: 'none', textAlign: 'center', fontFamily: font.display, fontSize: 20, letterSpacing: '.05em', color: color.gold }}>YOU PLAY {p.plays}</div> : null}
        {p.others.length ? (
          <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.1em', color: color.mutedOnInk }}>ALSO AT THE TABLE</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {p.others.map((o, i) => (
                <div key={o} className="dc-anim dc-rise dc-ease-out" style={{ background: color.card, color: color.ink, border: '2px solid ' + color.ink, borderRadius: 14, padding: '3px 10px',
                  fontFamily: font.display, fontSize: 15, letterSpacing: '.04em', ...mo({ '--d': '200ms', '--t': `${300 + 50 * i}ms` }) }}>{o}</div>
              ))}
            </div>
          </div>
        ) : null}
        <BottomBar><PrimaryButton sfx="confirm" onPress={p.onGo}>LET’S GO</PrimaryButton></BottomBar>
      </DcFrame>
    </div>
  )
}


// ── The hero draft (design_handoff_blackest_night 2a–2c): players + 1 heroes on a rack, one big readable cover, the
// pick order as comic panels on the Heroes dealt rays; the first to pick plays last ────────────────────────────────

export interface DraftHero { id: string; name: string; text: string; takenBy?: string; bn?: boolean; wl?: boolean }
export interface DraftPlace { id: string; name: string; hero?: string; heroId?: string; picking: boolean; you: boolean; plays: string; last?: boolean }

/** One panel of the pick order: skewed −7°, a number disc, the name, their hero or "Picking…", PLAYS nTH. Picking: gold,
 *  lifted and a little larger. Done: grey-cream. */
function PickPanel({ n, place }: { n: number; place: DraftPlace }) {
  const done = !!place.hero
  const now = place.picking
  return (
    <div role="listitem" style={{ flex: '1 1 0', minWidth: 0, position: 'relative', transform: `skewX(-7deg)${now ? ' translateY(-4px) scale(1.06)' : ''}`, zIndex: now ? 2 : 1,
      background: now ? color.gold : done ? '#d9ccb2' : color.card, color: color.ink, border: '2px solid ' + color.ink, boxShadow: '3px 3px 0 #000',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '4px 2px 5px' }}>
      <span style={{ position: 'absolute', top: -10, left: 6, width: 24, height: 24, borderRadius: '50%', background: color.ink, color: color.card, border: '2px solid ' + color.card,
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 15, lineHeight: 1, transform: 'skewX(7deg)' }}>{n}</span>
      <span style={{ transform: 'skewX(7deg)', marginTop: 4, fontFamily: font.display, fontSize: 18, letterSpacing: '.03em', lineHeight: 1, whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', padding: '0 3px', boxSizing: 'border-box' }}>
        {now ? '▶ ' : ''}{place.you ? 'YOU' : place.name.toUpperCase()}
      </span>
      <span style={{ transform: 'skewX(7deg)', height: 24, display: 'flex', alignItems: 'center', gap: 3, fontFamily: font.body, fontWeight: 600, fontSize: 11, color: color.muted, whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden' }}>
        {done ? <><HeroDisc hero={place.heroId as HeroId} size={20} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{place.hero}</span></> : now ? 'Picking…' : place.last ? 'Last pick' : 'Waiting'}
      </span>
      <span style={{ transform: 'skewX(7deg)', fontFamily: font.display, fontSize: 12.5, background: color.ink, color: color.card, padding: '2px 5px 1px', letterSpacing: '.04em', whiteSpace: 'nowrap' }}>PLAYS {place.plays}</span>
    </div>
  )
}

/** A hero on the rack (64 × 96): art and name, the ring on an expansion's hero; chosen: lifted with a gold ring; taken:
 *  greyed with the picker's name stamped. With Champion hints, how often the champion wins with it, the best in blue. */
function RackHero({ h, on, tilt, onPress, stamp, w = 64, odds, best }: { h: DraftHero; on: boolean; tilt: number; onPress: () => void; stamp?: boolean; w?: number; odds?: number; best?: boolean }) {
  return (
    <button type="button" data-sfx="select" data-rack={h.id} onClick={onPress} aria-pressed={on}
      aria-label={h.name + (h.takenBy ? ', taken by ' + h.takenBy : '') + (odds === undefined ? '' : `, the champion wins ${percent(odds)} with it${best ? ', the best here' : ''}`) + '. ' + h.text}
      style={{ width: w, height: Math.round(w * 1.5), flex: 'none', padding: 0, position: 'relative', display: 'flex', flexDirection: 'column', textAlign: 'left', cursor: 'pointer',
        background: color.card, color: color.ink, border: (on ? 3 : 2) + 'px solid ' + color.ink, borderRadius: 4,
        boxShadow: on ? '0 0 0 3px ' + color.gold + ', 3px 3px 0 3px #000' : '2px 2px 0 #000', transform: on ? 'translateY(-12px)' : `rotate(${tilt}deg)`,
        transition: 'transform 160ms cubic-bezier(.2,.9,.3,1.25)', filter: h.takenBy && !on ? 'grayscale(.85) brightness(.75)' : undefined,
        ...(best ? { outline: '3px solid ' + color.hint, outlineOffset: -3 } : {}) }}>
      {h.bn ? <span style={{ position: 'absolute', top: 3, left: 3, zIndex: 2, background: color.white, border: '1.5px solid ' + color.ink, borderRadius: 2, padding: 1, display: 'flex' }}><LanternRingMark size={10} /></span> : null}
      <div style={{ position: 'relative', alignSelf: 'stretch', flex: 1, minHeight: 0, borderBottom: '2px solid ' + color.ink, overflow: 'hidden' }}>
        <CardArt cardId={h.id} type="hero" iconSize={30} dot={3} art={heroArt[h.id as HeroId]} fit style={{ position: 'absolute', inset: 0 }} />
        {/* at the foot of the art: the heads are at the top */}
        {odds === undefined ? null : <span aria-hidden style={{ position: 'absolute', bottom: 0, right: 0, zIndex: 2, background: best ? color.hint : color.ink, color: best ? color.ink : color.hint,
          borderRadius: '4px 0 0 0', padding: '2px 4px 1px 5px', fontFamily: font.display, fontSize: 14, letterSpacing: '.03em', lineHeight: 1 }}>{percent(odds)}</span>}
      </div>
      <div style={{ alignSelf: 'stretch', minHeight: 26, display: 'flex', alignItems: 'center', padding: '3px 3px 4px', fontFamily: font.display, fontSize: 11.5, lineHeight: 0.95, letterSpacing: '.02em' }}>{h.name.toUpperCase()}</div>
      {h.takenBy ? (
        <span className={stamp ? 'dc-anim dc-slam dc-ease-snap' : undefined} style={{ ['--d' as string]: '200ms', ['--k' as string]: 1.8, ['--ra' as string]: '-24deg', ['--rb' as string]: '-14deg', position: 'absolute', top: '34%', left: '50%', transform: 'translate(-50%,-50%) rotate(-14deg)', fontFamily: font.display, fontSize: 15, color: color.stamp,
          border: '2.5px solid currentColor', padding: '2px 4px 0', background: 'rgba(246,238,219,.95)', whiteSpace: 'nowrap', zIndex: 3, maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.takenBy.toUpperCase()}</span>
      ) : null}
    </button>
  )
}

/** The hero you're reading, full size: header (HERO, its set), art (flex), name, ability (never cut). */
function DraftCover({ h, width, odds }: { h: DraftHero; width: number; odds?: number }) {
  return (
    <div style={{ width, maxWidth: '100%', height: '100%', background: color.card, color: color.ink, border: '3px solid ' + color.ink, borderRadius: 8, boxShadow: '6px 6px 0 #000',
      display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ flex: 'none', height: 40, display: 'flex', alignItems: 'center', gap: 8, borderBottom: '3px solid ' + color.ink, padding: '0 10px', fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.muted }}>
        <TypeMark type="hero" size={20} /><span>HERO</span>
        {/* with Champion hints, its figure takes the set's name's place */}
        {odds === undefined
          ? <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, letterSpacing: '.08em' }}>{h.bn ? <><LanternRingMark size={12} />BLACKEST NIGHT</> : h.wl ? (wlPoolKey() === 'balanced' ? 'EMERALD DAWN' : 'WAR OF LIGHT') : 'BASE SET'}</span>
          : <span style={{ marginLeft: 'auto', background: color.hint, color: color.ink, border: '2px solid ' + color.ink, borderRadius: 4, padding: '3px 7px 1px', fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap' }}>CHAMPION WINS {percent(odds)}</span>}
      </div>
      <div style={{ position: 'relative', flex: '1 1 0', minHeight: 40, borderBottom: '3px solid ' + color.ink, overflow: 'hidden' }}>
        <CardArt cardId={h.id} type="hero" iconSize={90} dot={5} art={heroArt[h.id as HeroId]} showSfx fit style={{ position: 'absolute', inset: 0 }} />
      </div>
      <div style={{ flex: 'none', fontFamily: font.display, fontSize: 36, letterSpacing: '.02em', lineHeight: 0.95, padding: '9px 12px 4px' }}>{h.name.toUpperCase()}</div>
      <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 16, lineHeight: 1.35, padding: '0 12px 12px' }}>{h.text}</div>
    </div>
  )
}

export function DraftView(p: {
  seats: Seat[]; order: DraftPlace[]; heroes: DraftHero[]; selected: string | null; onSelect: (id: string) => void
  myPick: boolean; onPick: () => void; note: string; waiting: string; youPlay?: string
  /** Champion hints, on your pick (draftAdvice.ts) */
  odds?: DraftAdvice
}) {
  const tight = viewH() < 740
  const sel = p.heroes.find(h => h.id === p.selected) ?? null
  const tilts = [-5, 3, -2, 4, -3, 2]
  // SPEC §5. The deal: the rack's heroes fly in from the right turning face up (320 Out, 90 apart), then the picking
  // panel pops. A tap: the cover grows out of the tapped hero at once (220 Out: design's 160 lift and 320 grow felt
  // slow to the user), its big picture loaded while the rack deals. PICK: PICKED! slams, the
  // cover shrinks into your panel (360 In), then the pick is sent; the rack stamps it and the next panel lifts.
  const dealEnd = 320 + 90 * p.heroes.length
  const takenAtStart = useRef(new Set(p.heroes.filter(h => h.takenBy).map(h => h.id)))
  const [fresh, setFresh] = useState(true)
  useEffect(() => { const id = window.setTimeout(() => setFresh(false), dealEnd + 300); return () => window.clearTimeout(id) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // every hero's big picture, fetched now, so a tapped one shows at once
  useEffect(() => { p.heroes.forEach(h => { const u = artImageUrl(h.id, true); if (u) new Image().src = u }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const cover = useRef<HTMLDivElement>(null)
  const tapped = useRef(false)
  const [picking, setPicking] = useState(false)
  // Your pick has gone into your panel: the cover stays empty until you tap a hero to read. (It used to come back in
  // place as the hero you now have, before its flight had even ended, and the screen's default hero showed in between:
  // "it flies to me and teleports back", the user, 2026-11-28.)
  const [gone, setGone] = useState(false)
  const reading = gone ? null : sel
  useLayoutEffect(() => {
    if (!tapped.current || !cover.current || !reading) return
    tapped.current = false
    const from = document.querySelector(`[data-rack="${reading.id}"]`)?.getBoundingClientRect()
    const to = cover.current.getBoundingClientRect()
    if (!from || !to.width) return
    const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2)
    play(cover.current, [{ translate: `${dx}px ${dy}px`, scale: String(from.width / to.width), opacity: 0.6 }, { translate: '0px 0px', scale: '1', opacity: 1 }], { d: 220, ease: OUT, fade: 'in' })
  }, [reading?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const select = (id: string) => { if (picking) return; if (gone || id !== p.selected) tapped.current = true; setGone(false); p.onSelect(id) }
  const pick = () => {
    if (picking) return
    setPicking(true)
    const el = cover.current, panel = document.querySelector('[data-panel="you"]')?.getBoundingClientRect()
    // PICKED! slams, then the cover shrinks into your panel (200 in, 360 long, at the game's pace) and stays there
    // until it's taken away: the pick is sent as it lands
    const k = speedAt(el)
    if (el && panel) {
      const r = el.getBoundingClientRect()
      const dx = panel.left + panel.width / 2 - (r.left + r.width / 2), dy = panel.top + panel.height / 2 - (r.top + r.height / 2)
      const a = play(el, [{ translate: '0px 0px', scale: '1', opacity: 1 }, { translate: `${dx}px ${dy}px`, scale: String(Math.max(0.08, panel.width / r.width)), opacity: 0 }], { d: 360, t: 200, ease: IN, fade: 'out' })
      a?.effect?.updateTiming({ fill: 'forwards' })
    }
    window.setTimeout(() => { setPicking(false); setGone(true); p.onPick() }, Math.round((200 + 360) * k) + 20)
  }
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 49, overflow: 'hidden', background: color.ink }}>
      <RaysLayer a={color.ink} b="#3d3127" spin={false} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 45%, rgba(244,205,75,.22), transparent 62%)', pointerEvents: 'none' }} />
      <DcFrame on="none" style={{ color: color.card, gap: tight ? 8 : 12 }}>
        <div style={{ flex: 'none', textAlign: 'center' }}>
          <Shout size={tight ? 34 : 44} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '240ms', '--t': '120ms' })}>HERO DRAFT!</Shout>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13, marginTop: tight ? 2 : 6 }}>{p.note}</div>
        </div>
        {/* the pick order as comic panels: who picks when, and when they'll play */}
        <div role="list" aria-label="Pick order" style={{ flex: 'none', display: 'flex', gap: 4, alignItems: 'stretch', marginTop: 8 }}>
          {p.order.map((o, i) => (
            <div key={o.id + ':' + o.picking} data-panel={o.you ? 'you' : undefined} className={o.picking ? 'dc-anim dc-pop dc-ease-snap' : undefined}
              style={{ flex: '1 1 0', minWidth: 0, display: 'flex', position: 'relative', zIndex: o.picking ? 2 : 1, ['--d' as string]: '200ms', ['--t' as string]: (fresh ? dealEnd : 0) + 'ms', ['--kp' as string]: 1.1 } as React.CSSProperties}>
              <PickPanel n={i + 1} place={o} />
            </div>
          ))}
        </div>
        {/* the hero you're reading (flex: gives way first, its art before its words) */}
        <div aria-live="polite" style={{ flex: '1 1 0', minHeight: 0, display: 'flex', justifyContent: 'center' }}>
          {reading ? <div key={reading.id} ref={cover} style={{ position: 'relative', display: 'flex', maxWidth: '100%', height: '100%' }}>
            {/* a short phone takes the card nearly across the screen: fewer lines, so the ability is never cut */}
            <DraftCover h={reading} width={tight ? Math.min(330, viewW() - 36) : 300} odds={p.odds?.odds[reading.id]} />
            {picking ? <div style={{ position: 'absolute', left: 0, right: 0, top: '34%', textAlign: 'center', zIndex: 3 }}>
              <Shout size={tight ? 46 : 58} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '200ms', '--k': 2.2, '--ra': '-10deg', '--rb': '-6deg' })}>PICKED!</Shout></div> : null}
          </div> : null}
        </div>
        {/* the rack (design 13): a rail with a clip per card and a shelf under it; the cards share the width evenly, so six
            never run off the side, and the one you're reading lifts off its clip */}
        <div style={{ flex: 'none', position: 'relative', display: 'flex', justifyContent: 'center', gap: 6, padding: '14px 0 10px', perspective: 700, margin: '0 -4px' }}>
          <div aria-hidden style={{ position: 'absolute', left: -12, right: -12, top: 6, height: 5, background: '#7a6a58', borderTop: '1.5px solid #a89880', boxShadow: '0 2px 0 #000' }} />
          <div aria-hidden style={{ position: 'absolute', left: -12, right: -12, bottom: 0, height: 6, background: '#1b140f', borderTop: '2px solid #000' }} />
          {p.heroes.map((h, i) => (
            <div key={h.id} className="dc-anim dc-fly dc-ease-out" style={{ position: 'relative', ...mo({ '--d': '320ms', '--t': `${90 * i}ms`, '--dx': `${Math.round(viewW() * 0.8)}px`, '--o0': 0, '--r0': '12deg' }) }}>
              {p.selected === h.id ? null : <span aria-hidden style={{ position: 'absolute', left: '50%', top: -10, zIndex: 4, width: 14, height: 12, marginLeft: -7, background: '#c9bba3', border: '2px solid ' + color.ink, borderRadius: 2 }} />}
              <div className="dc-anim dc-flip-b dc-ease-out" style={mo({ '--d': '320ms', '--t': `${90 * i}ms` })}>
                <RackHero h={h} on={p.selected === h.id} tilt={tilts[i % tilts.length]} onPress={() => select(h.id)} stamp={!takenAtStart.current.has(h.id)}
                  odds={p.odds?.odds[h.id]} best={p.odds?.best === h.id}
                  w={Math.min(72, Math.floor((viewW() - 16 - 6 * (p.heroes.length - 1)) / p.heroes.length))} />
              </div>
            </div>
          ))}
        </div>
        <div style={{ flex: 'none', textAlign: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 12, color: color.mutedOnInk, marginTop: -4 }}>
          {p.odds ? <>How often the Champion wins with each · even share {percent(p.odds.even)}</> : p.myPick ? 'Tap a hero to read it · first to pick plays last' : `Tap any hero to read it · ${p.waiting}`}
        </div>
        <BottomBar>
          {p.youPlay ? (
            <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.05em', color: color.mutedOnInk }}>YOU PLAY</span>
              <span style={{ fontFamily: font.display, fontSize: 22, lineHeight: 1 }}>{p.youPlay}</span>
            </div>
          ) : null}
          {p.myPick
            ? (reading && !reading.takenBy ? <PrimaryButton sfx="confirm" anchor="pick" onPress={pick}>PICK {reading.name.toUpperCase()}</PrimaryButton> : <WaitingButton>TAP A HERO TO PICK</WaitingButton>)
            : <WaitingButton>{p.waiting}</WaitingButton>}
        </BottomBar>
      </DcFrame>
    </div>
  )
}
