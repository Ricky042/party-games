// Wingspan's sheets: a card read in full, paying for a Pokémon, another player's Party and Bag, the menu and log,
// the discard pile, and the Lyrebird's copy list.
import { useMemo, useState } from 'react'
import type { WingspanPlayer, WingspanState } from '../../types/wingspan'
import { effectiveCost, eggSources, findFoodPayment, validatePayment } from '../../utils/wingspan/cost'
import type { GreenSet, Payment } from '../../utils/wingspan/cost'
import { foodsOf, pokemonName } from '../../utils/wingspan/cards'
import { cardPowerText, logLine } from '../../utils/wingspan/wingspanView'
import { scoreWingspanPlayer } from '../../utils/wingspan/wingspanScore'
import { EggMark, FoodMark } from './marks'
import { PokeCard } from './PokeCard'
import { WS, WS_FONT, WS_FOOD, R, bw, dz } from './theme'
import { Btn, Cap, Hit, ItemChip, WsSheet, useBox } from './ui'

const itemWords = (id: string) => foodsOf(id).map(f => WS_FOOD[f].name).join(' or ')

/** One card read in full: its face and, for a Pokémon, its power in a sentence. */
export function CardSheet({ id, side, eggs, xp, note, onClose, action }: {
  id: string; side: 'pokemon' | 'item'; eggs?: number; xp?: number; note?: string; onClose: () => void; action?: { label: string; onClick: () => void }
}) {
  const { w, vh } = useBox()
  const fit = Math.max(150, Math.min(300, w - 40, Math.floor((vh * 0.9 - 170) / 1.42)))
  return (
    <WsSheet title={side === 'pokemon' ? pokemonName(id) : `Item: ${itemWords(id)}`} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        {side === 'pokemon'
          ? <PokeCard id={id} size="full" width={fit} eggs={eggs} xp={xp} powerText={cardPowerText(id)} />
          : <PokeCard id={id} width={Math.min(150, fit)} side="item" />}
        {side === 'item' && <div style={{ fontSize: 13, lineHeight: 1.35, color: WS.inkDim, textAlign: 'center' }}>
          Items pay for Pokémon. {foodsOf(id).length > 1 ? 'This card pays as one of its two items, not both. ' : ''}Any two items can stand in for one you lack.</div>}
        {note && <div style={{ fontSize: 13, color: WS.inkDim, textAlign: 'center' }}>{note}</div>}
        {action && <Btn onClick={action.onClick} style={{ alignSelf: 'stretch' }}>{action.label}</Btn>}
      </div>
    </WsSheet>
  )
}

/** Paying for a Pokémon: the cost with Abilities applied, the cheapest payment picked for you, and a way to change it. */
export function PaySheet({ me, bagIndex, greens, onConfirm, onClose }: {
  me: WingspanPlayer; bagIndex: number; greens: GreenSet; onConfirm: (p: Payment) => void; onClose: () => void
}) {
  const card = me.bag[bagIndex].card
  const cost = useMemo(() => effectiveCost(card, greens), [card, greens])
  const sources = useMemo(() => eggSources(me), [me])
  const [food, setFood] = useState<number[]>(() => findFoodPayment(me, bagIndex, greens) ?? [])
  const [eggs, setEggs] = useState<number[]>(() => sources.slice(0, cost.egg))
  const [change, setChange] = useState(false)
  const pay: Payment = { food, eggs }
  const err = validatePayment(me, bagIndex, pay, greens)
  const toggleFood = (i: number) => setFood(f => (f.includes(i) ? f.filter(x => x !== i) : [...f, i]))
  const haveAt = (s: number) => (s === -1 ? me.dayCareEggs : me.party[s]?.eggs ?? 0)
  const countAt = (s: number) => eggs.filter(x => x === s).length
  const bump = (s: number, d: number) => setEggs(e => {
    if (d > 0) return countAt(s) < haveAt(s) ? [...e, s] : e
    const k = e.lastIndexOf(s)
    return k >= 0 ? e.filter((_, j) => j !== k) : e
  })
  const eggLabel = (s: number) => (s === -1 ? 'Day Care' : pokemonName(me.party[s].card))
  const origin = [...new Set(sources)]
  const foodIdx = me.bag.map((c, i) => (c.side === 'food' ? i : -1)).filter(i => i >= 0)
  return (
    <WsSheet title={`Catch ${pokemonName(card)}`} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <PokeCard id={card} width={104} />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Cap>Cost{cost.slots.length + cost.egg === 0 ? ': free' : ''}</Cap>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
              {Array.from({ length: cost.egg }, (_, i) => <EggMark key={`e${i}`} size={22} />)}
              {cost.slots.map((s, i) => <FoodMark key={i} food={s} size={22} />)}
            </div>
            <div style={{ fontSize: 12, lineHeight: 1.3, color: WS.inkDim }}>{cardPowerText(card)}</div>
          </div>
        </div>
        <div>
          <Cap style={{ marginBottom: 4 }}>You pay</Cap>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            {food.map(i => me.bag[i] && <ItemChip key={i} foods={foodsOf(me.bag[i].card)} on />)}
            {eggs.map((s, i) => <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, color: WS.ink, background: WS.glassRaised, border: `${bw(1)}px solid ${WS.glassLine}`, borderRadius: R(8), padding: '4px 6px' }}><EggMark size={16} />{eggLabel(s)}</div>)}
            {food.length + eggs.length === 0 && <div style={{ fontSize: 13, color: WS.inkDim }}>Nothing: it's free.</div>}
          </div>
        </div>
        {err && <div role="alert" style={{ fontSize: 13, color: WS.warn }}>{err}</div>}
        <Btn kind="glass" small onClick={() => setChange(c => !c)}>{change ? 'Done changing' : 'Change what I pay'}</Btn>
        {change && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Cap>Tap items to pay with (any two stand in for one you lack)</Cap>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {foodIdx.map(i => (
                <Hit key={i} label={`${itemWords(me.bag[i].card)}${food.includes(i) ? ', paying' : ''}`} onClick={() => toggleFood(i)}>
                  <ItemChip foods={foodsOf(me.bag[i].card)} on={food.includes(i)} dim={!food.includes(i)} />
                  <div style={{ textAlign: 'center', fontFamily: WS_FONT.dot, fontSize: dz(13), color: food.includes(i) ? WS.glow : WS.inkDim }}>{food.includes(i) ? 'PAYING' : 'KEEP'}</div>
                </Hit>
              ))}
              {foodIdx.length === 0 && <div style={{ fontSize: 13, color: WS.inkDim }}>No items in your Bag.</div>}
            </div>
            {cost.egg > 0 && (
              <>
                <Cap>Where the eggs come from</Cap>
                {origin.map(s => (
                  <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                    <div style={{ flex: 1 }}>{eggLabel(s)} <span style={{ color: WS.inkDim }}>({haveAt(s)})</span></div>
                    <Btn kind="glass" small onClick={() => bump(s, -1)} label="One fewer egg" style={{ width: 52 }}>−</Btn>
                    <div style={{ fontFamily: WS_FONT.dot, fontSize: dz(22), minWidth: 18, textAlign: 'center' }}>{countAt(s)}</div>
                    <Btn kind="glass" small onClick={() => bump(s, 1)} label="One more egg" style={{ width: 52 }}>+</Btn>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
        <Btn disabled={!!err} onClick={() => onConfirm(pay)}>Catch {pokemonName(card)}</Btn>
      </div>
    </WsSheet>
  )
}

/** Another player's Party and Bag, looked at. `pick`: Party places that can be chosen (a copied Move). */
export function PartySheet({ st, id, pick, onPick, onClose }: {
  st: WingspanState; id: string; pick?: number[]; onPick?: (i: number) => void; onClose: () => void
}) {
  const p = st.players[id]
  const [open, setOpen] = useState<number | null>(null)
  const { w } = useBox()
  if (!p) return null
  const sc = scoreWingspanPlayer(st, p)
  const cw = Math.floor((w - 32 - 16) / 3)
  const m = open != null ? p.party[open] : null
  return (
    <WsSheet title={`${p.name}'s Party`} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'baseline', fontFamily: WS_FONT.dot, fontSize: dz(20), color: WS.glow }}>
          <span>{sc.total} PTS</span><span style={{ color: WS.inkDim, fontSize: 16 }}>DAY CARE {p.dayCareEggs} EGGS · BAG {p.bag.length}</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {p.party.map((x, i) => (
            <Hit key={i} label={pokemonName(x.card)} onClick={() => (pick?.includes(i) && onPick ? onPick(i) : setOpen(open === i ? null : i))}>
              <PokeCard id={x.card} width={cw} eggs={x.eggs} xp={x.xp.length} selected={pick?.includes(i) || open === i} dim={!!pick && !pick.includes(i)} />
            </Hit>
          ))}
          {p.party.length === 0 && <div style={{ fontSize: 13, color: WS.inkDim }}>No Pokémon yet.</div>}
        </div>
        {m && <div style={{ fontSize: 13, lineHeight: 1.35, color: WS.ink }}><b>{pokemonName(m.card)}.</b> {cardPowerText(m.card)}</div>}
        <Cap>Bag (everyone can see it)</Cap>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {p.bag.map((c, i) => <PokeCard key={i} id={c.card} width={44} side={c.side === 'bird' ? 'pokemon' : 'item'} />)}
          {p.bag.length === 0 && <div style={{ fontSize: 13, color: WS.inkDim }}>Empty.</div>}
        </div>
      </div>
    </WsSheet>
  )
}

/** The menu: the room code, the log, and leaving. */
export function MenuSheet({ st, amHost, onLeave, onClose }: { st: WingspanState; amHost: boolean; onLeave: () => void; onClose: () => void }) {
  const lines = [...st.log].reverse().slice(0, 24).map(e => logLine(st, e))
  return (
    <WsSheet title="Menu" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <Cap>Room</Cap><div style={{ fontFamily: WS_FONT.dot, fontSize: dz(34), letterSpacing: '.12em', color: WS.glow, lineHeight: 1 }}>{st.roomCode}</div>
        </div>
        <Cap>Log, newest first</Cap>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 13, lineHeight: 1.3, color: i === 0 ? WS.ink : WS.inkDim }}>{l}</div>)}
          {lines.length === 0 && <div style={{ fontSize: 13, color: WS.inkDim }}>Nothing has happened yet.</div>}
        </div>
        <Btn kind="glass" onClick={onLeave}>{amHost ? 'Close the room' : 'Leave the room'}</Btn>
      </div>
    </WsSheet>
  )
}

/** The discard pile, for a Move that takes an item from it. `choices`: discard places that can be taken. */
export function DiscardSheet({ st, choices, onPick, onClose }: { st: WingspanState; choices: number[]; onPick: (i: number) => void; onClose: () => void }) {
  return (
    <WsSheet title="Discard pile" onClose={onClose}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {choices.map(i => (
          <Hit key={i} label={`Take ${itemWords(st.discard[i])}`} onClick={() => onPick(i)}>
            <PokeCard id={st.discard[i]} width={60} side="item" selected />
          </Hit>
        ))}
        {choices.length === 0 && <div style={{ fontSize: 13, color: WS.inkDim }}>Nothing here you can take.</div>}
      </div>
    </WsSheet>
  )
}

/** The Lyrebird's Ability: pick an Ability in another Party to copy for this turn. */
export function CopySheet({ st, options, onPick, onClose }: {
  st: WingspanState; options: { owner: string; at: number }[]; onPick: (owner: string, at: number) => void; onClose: () => void
}) {
  return (
    <WsSheet title="Copy an Ability" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {options.map(o => {
          const card = st.players[o.owner].party[o.at].card
          return (
            <Hit key={`${o.owner}-${o.at}`} label={`Copy ${pokemonName(card)}`} onClick={() => onPick(o.owner, o.at)} style={{ textAlign: 'left', display: 'flex', gap: 10, alignItems: 'center', padding: 8, borderRadius: R(10), background: WS.glassRaised, border: `${bw(1)}px solid ${WS.glassLine}` }}>
              <PokeCard id={card} width={54} />
              <div style={{ fontSize: 13, lineHeight: 1.3 }}><b>{st.players[o.owner].name}: {pokemonName(card)}</b><br /><span style={{ color: WS.inkDim }}>{cardPowerText(card)}</span></div>
            </Hit>
          )
        })}
      </div>
    </WsSheet>
  )
}
