// One Wingspan Pocket card, drawn from the data: the Pokémon side (art, name, cost, points, egg limit, height, types,
// power) or the item side (one item, or two it pays as either). Three sizes share one layout:
// mini (a row of seven fits 375 px), row (the Party and the Tall Grass) and full (read in a sheet).
// Each size band has its own unit, so text and marks keep a legible floor instead of shrinking to specks.
// A card must read with no picture: if the art is off or fails to load, a type-tinted monogram stands in.
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { WINGSPAN_BIRDS } from '../../data/wingspanCards'
import type { WingspanBird } from '../../data/wingspanCards'
import { WINGSPAN_POKEMON, typeGroup } from '../../data/wingspanPokemon'
import { EggMark, FoodMark } from './marks'
import { WS, WS_FONT, WS_TYPE, pokemonArtUrl } from './theme'

export type PokeCardSize = 'mini' | 'row' | 'full'
export const POKE_CARD_WIDTH: Record<PokeCardSize, number> = { mini: 48, row: 84, full: 300 }
const BY_ID: Record<string, WingspanBird> = Object.fromEntries(WINGSPAN_BIRDS.map(b => [b.id, b]))

export function costIcons(cost: WingspanBird['cost']): ('egg' | 'invertebrate' | 'seed' | 'fish' | 'fruit' | 'rodent' | 'any')[] {
  const out: ('egg' | 'invertebrate' | 'seed' | 'fish' | 'fruit' | 'rodent' | 'any')[] = []
  for (const k of ['egg', 'invertebrate', 'seed', 'fish', 'fruit', 'rodent', 'any'] as const) {
    for (let i = 0; i < (cost[k] ?? 0); i++) out.push(k)
  }
  return out
}

/** The power in plain words until the engine's powerSentence is wired: icon tokens become the Pokémon words. */
function roughPower(power: string): string {
  const words: Record<string, string> = { invertebrate: 'Honey', seed: 'Apricorn', fish: 'Lure', fruit: 'Berry', rodent: 'Rare Candy', any: 'any item' }
  return power
    .replace(/\[(draw|tuck|discard|gain)_any_food\]/g, (_, v) => `${v} any item`)
    .replace(/\[(draw|tuck|discard|gain)_any_card\]/g, (_, v) => `${v} any card`)
    .replace(/\[(draw|tuck|discard|gain)_(\w+)\]/g, (_, v, w) => `${v} ${words[w] ?? w}`)
    .replace(/\[arrow\]/g, '→').replace(/\[all_players\]/g, 'All players').replace(/\[lay_egg\]/g, 'lay an egg')
    .replace(/\[hunt_(\d+)\]/g, 'Battle (under $1 cm)').replace(/\[wingspan\]/g, 'height')
    .replace(/\[(\w+)\]/g, (_, w) => words[w] ?? w)
}

interface Props {
  id: string
  size?: PokeCardSize
  /** override the width in px; the layout follows the size band the width falls in */
  width?: number
  side?: 'pokemon' | 'item'
  /** the art is hotlinked; turn it off (or let it fail) and the card still reads */
  art?: boolean
  eggs?: number
  xp?: number
  /** plain-English power, from the engine's powerSentence */
  powerText?: string
  selected?: boolean
  dim?: boolean
  style?: CSSProperties
}

export function PokeCard({ id, size = 'row', width, side = 'pokemon', art = true, eggs, xp, powerText, selected, dim, style }: Props) {
  const b = BY_ID[id]
  const p = WINGSPAN_POKEMON[id]
  const [failed, setFailed] = useState(false)
  if (!b || !p) return null
  const w = width ?? POKE_CARD_WIDTH[size]
  const h = Math.round(w * 1.42)
  const full = w >= 200
  const mini = w < 62
  const em = full ? w / 20 : mini ? w / 6 : w / 9.5
  const main = WS_TYPE[p.types[0]] ?? WS.glowDim
  const showArt = art && !failed
  const brown = b.color === 'brown'
  const icon = em * (full ? 1.6 : 1.3)
  const hair = Math.max(1, em * 0.14)
  const frame: CSSProperties = {
    position: 'relative', width: w, height: h, flex: 'none', boxSizing: 'border-box', overflow: 'hidden',
    borderRadius: full ? em * 1.1 : em * 0.9, fontFamily: WS_FONT.ui, fontSize: em, color: WS.ink, lineHeight: 1.1,
    background: 'linear-gradient(180deg, #1B3641 0%, #0F2029 100%)',
    border: `${hair}px solid ${selected ? WS.glow : '#33606F'}`,
    boxShadow: selected ? `0 0 0 ${em * 0.2}px ${WS.glow}55, 0 ${em * 0.4}px ${em * 1.2}px #000a` : `0 ${em * 0.3}px ${em * 0.8}px #0008`,
    opacity: dim ? 0.45 : 1, ...style,
  }

  if (side === 'item') {
    const foods = b.foodSide
    return (
      <div style={{ ...frame, background: `linear-gradient(160deg, ${WS.shellHi} 0%, ${WS.shell} 55%, ${WS.shellDeep} 100%)`, border: `${hair}px solid ${selected ? WS.glow : WS.shellDeep}` }} aria-label={`${foods.join(' or ')} item card`}>
        <div style={{ position: 'absolute', inset: em * 0.7, border: `${Math.max(1, em * 0.12)}px solid ${WS.paper}66`, borderRadius: em * 0.6 }} />
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: em * 0.6 }}>
          {foods.map((f, i) => (
            <div key={f} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: em * 0.6 }}>
              {i > 0 && <span style={{ fontFamily: WS_FONT.dot, fontSize: Math.max(11, em * 2.2), color: WS.paper, lineHeight: 1 }}>OR</span>}
              <FoodMark food={f} size={foods.length > 1 ? w * 0.4 : w * 0.62} />
            </div>
          ))}
        </div>
      </div>
    )
  }

  const cost = costIcons(b.cost)
  const power = powerText ?? roughPower(b.power)
  const pad = em * (full ? 0.7 : 0.55)
  const nameSize = full ? em * 1.7 : Math.max(9, mini ? em * 1.15 : em * 1.2)
  const chipText = (t: string) => (full ? t.toUpperCase() : t.slice(0, 3).toUpperCase())
  const badge = em * (full ? 2.4 : 2)
  return (
    <div style={frame} aria-label={`${p.name}, ${b.points} points`}>
      {/* the art well: a tint of the first type behind the Pokémon, which fills most of the card */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: full ? '66%' : '72%', background: `radial-gradient(ellipse at 50% 62%, ${main}88 0%, ${main}33 55%, transparent 82%)` }} />
      {showArt
        ? <img src={pokemonArtUrl(p.dex)} alt="" loading="lazy" draggable={false} onError={() => setFailed(true)}
            style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: full ? '3%' : '9%', height: full ? '61%' : '64%', width: 'auto', maxWidth: '96%', objectFit: 'contain', filter: 'drop-shadow(0 2px 3px #0009)' }} />
        : <div style={{ position: 'absolute', left: 0, right: 0, top: full ? '10%' : '16%', textAlign: 'center', fontFamily: WS_FONT.dot, fontSize: w * (full ? 0.36 : 0.5), lineHeight: 1, color: main }}>{p.name.slice(0, 1)}</div>}

      {/* cost, top left */}
      <div style={{ position: 'absolute', left: pad, top: pad, display: 'flex', flexDirection: 'column', gap: em * 0.25, padding: em * 0.25, borderRadius: em * 0.5, background: '#0A161C99' }}>
        {cost.map((c, i) => c === 'egg' ? <EggMark key={i} size={icon} /> : <FoodMark key={i} food={c} size={icon} />)}
      </div>
      {/* points, top right */}
      <div style={{ position: 'absolute', right: pad, top: pad, minWidth: badge, height: badge, display: 'grid', placeItems: 'center', background: WS.shell, border: `${Math.max(1, em * 0.12)}px solid ${WS.shellHi}`, borderRadius: em * 0.5, fontFamily: WS_FONT.dot, fontSize: em * (full ? 2 : 1.8), lineHeight: 1, color: WS.paper, paddingTop: em * 0.1 }} aria-label={`${b.points} points`}>{b.points}</div>

      {/* nameplate, over the foot of the art */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: `${em * 1.6}px ${pad}px ${pad}px`, background: 'linear-gradient(180deg, transparent, #0A161CF2 38%)', display: 'flex', flexDirection: 'column', gap: em * 0.3 }}>
        {full && <div style={{ fontFamily: WS_FONT.dot, fontSize: em * 1.25, color: WS.glow, letterSpacing: '.06em' }}>No.{String(p.dex).padStart(4, '0')}</div>}
        <div style={{ fontWeight: 700, fontSize: nameSize, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textShadow: '0 1px 2px #000' }}>{p.name}</div>
        <div style={{ display: 'flex', gap: em * 0.3, alignItems: 'center', flexWrap: 'nowrap' }}>
          {p.types.map(t => (
            mini
              ? <span key={t} title={t} style={{ width: em * 0.9, height: em * 0.9, borderRadius: '50%', background: WS_TYPE[t], flex: 'none', border: `${Math.max(1, em * 0.12)}px solid #F1ECE0` }} />
              : <span key={t} style={{ background: WS_TYPE[t], color: '#0B151A', fontWeight: 700, fontSize: full ? em * 0.9 : Math.max(9, em * 0.82), padding: `${em * 0.1}px ${em * 0.4}px`, borderRadius: em * 0.3, letterSpacing: '.02em' }}>{chipText(t)}</span>
          ))}
          {(full || w >= 76) && <span style={{ fontFamily: WS_FONT.dot, fontSize: Math.max(11, em * (full ? 1.1 : 1.15)), color: WS.ink, opacity: 0.8, marginLeft: 'auto' }}>{p.heightCm}cm</span>}
        </div>
        {full && (
          <div style={{ display: 'flex', gap: em * 0.5, alignItems: 'flex-start', marginTop: em * 0.4 }}>
            <span style={{ flex: 'none', fontWeight: 700, fontSize: em * 0.85, letterSpacing: '.08em', padding: `${em * 0.15}px ${em * 0.5}px`, borderRadius: em * 0.3, background: brown ? '#7A4B27' : '#2F7A45', color: '#fff' }}>{brown ? 'MOVE' : 'ABILITY'}</span>
            <span style={{ fontSize: em * 1.05, lineHeight: 1.25, color: WS.ink }}>{power}</span>
          </div>
        )}
        {full && (
          <div style={{ display: 'flex', gap: em * 1.2, color: WS.inkDim, fontSize: em * 0.95, marginTop: em * 0.2 }}>
            <span>Egg limit {b.eggLimit}</span><span>Group {typeGroup(p.types)}</span>
          </div>
        )}
      </div>

      {/* what sits on it now: eggs and trained cards */}
      {(eggs !== undefined || xp !== undefined) && (
        <div style={{ position: 'absolute', right: pad, top: pad + badge + em * 0.4, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: em * 0.3 }}>
          {eggs !== undefined && eggs > 0 && <div style={{ display: 'flex', alignItems: 'center', gap: em * 0.2, fontFamily: WS_FONT.dot, fontSize: em * 1.6 }}><EggMark size={em * 1.6} />{eggs}</div>}
          {xp !== undefined && xp > 0 && <div style={{ fontFamily: WS_FONT.dot, fontSize: em * 1.5, color: WS.glow }}>XP{xp}</div>}
        </div>
      )}
    </div>
  )
}
