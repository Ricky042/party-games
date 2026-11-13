// The parts of the Wingspan table: seat bar, Party row, Tall Grass, goals, Bag tray. Each is dumb: the game screen
// works out which cards are targets (`hot`) and what a tap does.
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import type { WingspanPlayer, WingspanState } from '../../types/wingspan'
import { DECK_KEYS } from '../../types/wingspan'
import { deckTop, PARTY_MAX } from '../../utils/wingspan/wingspanLogic'
import { goalPoints } from '../../utils/wingspan/wingspanScore'
import { foodsOf, pokemonName } from '../../utils/wingspan/cards'
import { EggMark, FoodMark } from './marks'
import { PokeCard } from './PokeCard'
import { WS, WS_FONT, WS_FOOD } from './theme'
import { Ball, BallOutline, Cap, Hit, Tag } from './ui'
import { goalWords, initialOf } from './text'

/** The top bar: menu, a ball per seat (YOU and TURN tags), and the round. */
export function SeatBar({ st, me, onSeat, onMenu }: { st: WingspanState; me: string; onSeat: (id: string) => void; onMenu: () => void }) {
  const turn = st.turn?.player
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, padding: '8px 10px 6px', flex: 'none', borderBottom: `2px solid ${turn === me ? WS.shell : WS.glassLine}` }}>
      <Hit label="Menu: room code, log, leave" onClick={onMenu} style={{ width: 44, height: 44, borderRadius: 10, background: WS.glassRaised, border: `1px solid ${WS.glassLine}`, display: 'grid', placeItems: 'center' }}>
        <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden><path d="M1 1.5h16M1 7h16M1 12.5h16" stroke={WS.ink} strokeWidth="2" strokeLinecap="round" /></svg>
      </Hit>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'space-around', gap: 2 }}>
        {st.seatOrder.map(id => {
          const p = st.players[id]
          if (!p) return null
          const isTurn = turn === id
          const n = p.party.length
          return (
            <Hit key={id} label={`${p.name}${id === me ? ' (you)' : ''}${isTurn ? ', their turn' : ''}. ${n} of 6 Pokémon`} onClick={() => onSeat(id)}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 0, flex: 1 }}>
              <Ball size={28} letter={initialOf(p.name)} lit={isTurn} dim={p.connected === false} />
              <div style={{ fontSize: 10, fontWeight: 600, lineHeight: 1, maxWidth: 62, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: id === me ? WS.ink : WS.inkDim }}>{p.name}</div>
              <div style={{ display: 'flex', gap: 2, minHeight: 13, alignItems: 'center' }}>
                {id === me && <Tag kind="you" />}
                {isTurn && <Tag kind="turn" />}
                {p.connected === false && <Tag kind="away" />}
                {id !== me && !isTurn && p.connected !== false && <span style={{ fontFamily: WS_FONT.dot, fontSize: 13, color: WS.glowDim, lineHeight: 1 }}>{n}/6</span>}
              </div>
            </Hit>
          )
        })}
      </div>
    </div>
  )
}

/** Day Care and the six Party slots. `marker`: the Party place whose Move is up (a NOW flag under it). */
export function PartyRow({ player, colW, gap, marker, hot, anyHot, selected, onCard, onDayCare, label }: {
  player: WingspanPlayer; colW: number; gap: number; marker?: number
  hot?: (target: number) => boolean; anyHot?: boolean; selected?: number[]
  onCard?: (i: number) => void; onDayCare?: () => void; label?: string
}) {
  const h = Math.round(colW * 1.42)
  const dim = (t: number) => !!anyHot && !hot?.(t)
  const sel = (t: number) => !!selected?.includes(t)
  return (
    <div>
      <Cap style={{ marginBottom: 3 }}>{label ?? 'Party'} · {player.party.length}/{PARTY_MAX}</Cap>
      <div style={{ display: 'flex', gap }}>
        <Hit label={`Day Care, ${player.dayCareEggs} eggs`} onClick={onDayCare} style={{ width: colW }}>
          <div style={{ width: colW, height: h, boxSizing: 'border-box', borderRadius: 8, border: `1px ${hot?.(-1) || sel(-1) ? 'solid' : 'dashed'} ${hot?.(-1) || sel(-1) ? WS.glow : WS.glowDim}`, background: WS.glassRaised, opacity: dim(-1) ? 0.45 : 1,
            boxShadow: hot?.(-1) || sel(-1) ? `0 0 0 2px ${WS.glow}55` : undefined, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <div style={{ fontFamily: WS_FONT.dot, fontSize: 12, color: WS.glow, lineHeight: 1, letterSpacing: '.04em' }}>DAY CARE</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {[0, 1, 2].map(i => <EggMark key={i} size={Math.min(15, colW * 0.3)} filled={i < player.dayCareEggs} />)}
            </div>
            {sel(-1) && <div style={{ fontFamily: WS_FONT.dot, fontSize: 13, color: WS.glow, lineHeight: 1 }}>+1 EGG</div>}
          </div>
        </Hit>
        {Array.from({ length: PARTY_MAX }, (_, i) => {
          const m = player.party[i]
          if (!m) {
            return (
              <div key={i} aria-label="Empty Party slot" style={{ width: colW, height: h, boxSizing: 'border-box', borderRadius: 8, border: `1px solid ${WS.glassLine}`, background: '#0a1519', position: 'relative', display: 'grid', placeItems: 'center' }}>
                <BallOutline size={Math.round(colW * 0.62)} />
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: 3, textAlign: 'center', fontFamily: WS_FONT.dot, fontSize: 13, color: WS.glowDim, lineHeight: 1 }}>{i + 1}</div>
              </div>
            )
          }
          const isNow = marker === i
          return (
            <Hit key={i} label={`${pokemonName(m.card)}, ${m.eggs} eggs, ${m.xp.length} XP${isNow ? ', its Move is up' : ''}`} onClick={onCard ? () => onCard(i) : undefined} style={{ position: 'relative' }}>
              <PokeCard id={m.card} width={colW} eggs={m.eggs} xp={m.xp.length} selected={hot?.(i) || sel(i) || isNow} dim={dim(i)} />
              {sel(i) && <div style={{ position: 'absolute', left: 0, right: 0, top: '38%', textAlign: 'center', fontFamily: WS_FONT.dot, fontSize: 14, color: WS.glass, background: WS.glow, lineHeight: 1.1 }}>+1 EGG</div>}
              {isNow && <div style={{ position: 'absolute', left: -1, right: -1, bottom: -12, textAlign: 'center', fontFamily: WS_FONT.dot, fontSize: 12, color: WS.glass, background: WS.glow, borderRadius: 3, lineHeight: 1.1 }}>▲ NOW</div>}
            </Hit>
          )
        })}
      </div>
      {marker !== undefined && marker >= 0 && <div style={{ height: 12 }} />}
    </div>
  )
}

/** The Tall Grass: four decks (item tops) with the wild Pokémon beside each. `big`: stack the item bar under a larger Pokémon. */
export function TallGrass({ st, colW, big, hotFace, hotDeck, anyHot, onFace, onDeck, extra }: {
  st: WingspanState; colW: number; big?: boolean
  hotFace?: (slot: number) => boolean; hotDeck?: (d: number) => boolean; anyHot?: boolean
  onFace?: (slot: number) => void; onDeck?: (d: number) => void; extra?: ReactNode
}) {
  const pw = big ? colW : 44
  const hitW = Math.max(44, colW - pw)   // the item deck's tap area is at least 44 wide
  const iw = hitW - 5
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
        <Cap>Tall Grass</Cap>{extra}
      </div>
      <div style={{ display: 'flex', gap: big ? 6 : 2 }}>
        {DECK_KEYS.map((k, i) => {
          const face = st.faceUp[i]
          const top = deckTop(st, i)
          const left = st.decks[k].length
          const deckLabel = top ? `Deck ${i + 1}: top item ${foodsOf(top).map(f => WS_FOOD[f].name).join(' or ')}, ${left} cards` : 'Empty deck'
          const faceEl = face
            ? <Hit label={`Tall Grass: ${pokemonName(face)}`} onClick={onFace ? () => onFace(i) : undefined}>
                <PokeCard id={face} width={pw} selected={hotFace?.(i)} dim={!!anyHot && !hotFace?.(i)} />
              </Hit>
            : <div aria-label="Gap in the Tall Grass" style={{ width: pw, height: Math.round(pw * 1.42), borderRadius: 6, border: `1px dashed ${WS.glassLine}` }} />
          return (
            <div key={k} style={{ flex: 1, display: 'flex', flexDirection: big ? 'column' : 'row', gap: big ? 4 : 0, alignItems: big ? 'center' : 'flex-end', justifyContent: 'center', padding: big ? 3 : 0, borderRadius: 9, background: '#0e2027', border: big ? `1px solid ${WS.glassLine}` : 'none' }}>
              {faceEl}
              {big
                ? <Hit label={deckLabel} onClick={top && onDeck ? () => onDeck(i) : undefined} style={{ width: '100%' }}>
                    <div style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 8, boxSizing: 'border-box',
                      background: top ? `linear-gradient(160deg, ${WS.shellHi}, ${WS.shell} 60%, ${WS.shellDeep})` : 'transparent', border: `2px ${top ? 'solid' : 'dashed'} ${hotDeck?.(i) ? WS.glow : top ? WS.shellDeep : WS.glassLine}`,
                      opacity: anyHot && !hotDeck?.(i) ? 0.45 : 1, boxShadow: hotDeck?.(i) ? `0 0 0 2px ${WS.glow}66` : undefined }}>
                      {top ? foodsOf(top).map(f => <FoodMark key={f} food={f} size={foodsOf(top).length > 1 ? 18 : 24} />) : <span style={{ fontSize: 10, color: WS.inkDim }}>EMPTY</span>}
                      {top && <span style={{ fontFamily: WS_FONT.dot, fontSize: 17, color: WS.paper, lineHeight: 1 }}>×{left}</span>}
                    </div>
                  </Hit>
                : top
                  ? <Hit label={deckLabel} onClick={onDeck ? () => onDeck(i) : undefined} style={{ width: hitW, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                      <PokeCard id={top} width={iw} side="item" selected={hotDeck?.(i)} dim={!!anyHot && !hotDeck?.(i)} />
                      <div style={{ fontFamily: WS_FONT.dot, fontSize: 14, color: WS.ink, lineHeight: 1 }}>×{left}</div>
                    </Hit>
                  : <div aria-label="Empty deck" style={{ width: hitW - 5, height: Math.round(iw * 1.42), borderRadius: 6, border: `1px dashed ${WS.glassLine}` }} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** The two goals as text chips, with what the viewer would score on each now. */
export function GoalChips({ st, player }: { st: WingspanState; player: WingspanPlayer }) {
  if (!st.settings.goals || st.goals.length === 0) return null
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      {st.goals.map((g, i) => (
        <div key={g} style={{ flex: 1, minWidth: 0, display: 'flex', gap: 6, alignItems: 'center', padding: '4px 7px', borderRadius: 8, background: WS.glassRaised, border: `1px solid ${WS.glassLine}` }}>
          <div style={{ fontFamily: WS_FONT.ui, fontWeight: 700, fontSize: 13, color: WS.glass, background: WS.glow, borderRadius: 4, padding: '2px 5px', lineHeight: 1, flex: 'none' }} aria-label={`${goalPoints(player.party, g)} points now`}>+{goalPoints(player.party, g)}</div>
          <div style={{ fontSize: 10.5, lineHeight: 1.15, color: WS.ink, minWidth: 0 }}>
            <span style={{ color: WS.inkDim, fontWeight: 700 }}>GOAL {i + 1} · </span>1 per egg on {goalWords(g)}
          </div>
        </div>
      ))}
    </div>
  )
}

/** The Bag: a horizontal tray of cards, Pokémon side or item side up as they were taken. */
export function BagTray({ player, cardW, hot, anyHot, onCard, catchable, flash }: {
  flash?: number | null; player: WingspanPlayer; cardW: number; hot?: (i: number) => boolean; anyHot?: boolean; onCard?: (i: number) => void; catchable?: (i: number) => boolean
}) {
  const pokes = player.bag.filter(c => c.side === 'bird').length
  const tray = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (flash == null) return
    tray.current?.querySelector(`[data-bag="${flash}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [flash])
  return (
    <div style={{ minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <Cap style={{ marginBottom: 3 }}>Bag · {pokes} Pokémon · {player.bag.length - pokes} items</Cap>
      {player.bag.length === 0
        ? <div style={{ fontSize: 12, color: WS.inkDim, padding: '14px 4px' }}>Your Bag is empty. Draw cards to fill it.</div>
        : (
          <div ref={tray} style={{ display: 'flex', gap: 6, overflowX: 'auto', overflowY: 'hidden', padding: '4px 2px 4px', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none',
            maskImage: 'linear-gradient(90deg, #000 90%, transparent)', WebkitMaskImage: 'linear-gradient(90deg, #000 90%, transparent)' }}>
            {player.bag.map((c, i) => (
              <Hit key={`${i}-${c.card}`} data-bag={i} label={c.side === 'bird' ? `Bag: ${pokemonName(c.card)}` : `Bag: item, ${foodsOf(c.card).map(f => WS_FOOD[f].name).join(' or ')}`} onClick={onCard ? () => onCard(i) : undefined}>
                <PokeCard id={c.card} width={cardW} side={c.side === 'bird' ? 'pokemon' : 'item'} selected={hot?.(i) || flash === i} dim={!!anyHot && !hot?.(i) && flash !== i} />
                <div style={{ height: 11, textAlign: 'center', fontFamily: WS_FONT.dot, fontSize: 12, lineHeight: '11px', color: catchable?.(i) ? WS.glow : WS.inkDim, marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden' }}>
                  {flash === i ? 'NEW' : c.side === 'food' ? foodsOf(c.card).map(f => WS_FOOD[f].short).join('/') : catchable?.(i) ? 'CAN CATCH' : ''}
                </div>
              </Hit>
            ))}
            <div style={{ flex: 'none', width: 14 }} />
          </div>
        )}
    </div>
  )
}
