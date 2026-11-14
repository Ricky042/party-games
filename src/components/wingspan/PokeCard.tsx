// One Wingspan Pocket card, drawn from the data: the Pokémon side (art, name, cost, points, egg limit, height, types,
// power) or the item side (one item, or two it pays as either). Three sizes share one layout:
// mini (a row of seven fits 375 px), row (the Party and the Tall Grass) and full (read in a sheet).
// Each size band has its own unit, so text and marks keep a legible floor instead of shrinking to specks.
// The picture is the PokéAPI pixel front sprite, drawn pixelated at a whole-number scale; if it is missing, the
// official artwork stands in, and if that fails (or the art is off) a type-tinted monogram does.
// The frame is the handheld menu's boxed summary page (looks.ts).
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { WINGSPAN_BIRDS } from '../../data/wingspanCards'
import type { WingspanBird } from '../../data/wingspanCards'
import { WINGSPAN_POKEMON, typeGroup } from '../../data/wingspanPokemon'
import { EggMark, FoodMark } from './marks'
import { Meter } from './ui'
import { WS, WS_FONT, WS_TYPE, dz, pokemonArtUrl, pokemonSpriteUrl } from './theme'
import { getLook } from './looks'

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

/** A sprite is 96 px native: draw it at 96 x n when there is room, else at 48, else as small as it must be. */
function spriteSide(avail: number): number {
  if (avail >= 96) return Math.floor(avail / 96) * 96
  if (avail >= 48) return 48
  return Math.max(16, Math.floor(avail / 8) * 8)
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
  /** a compact mini card in a tight row (the Tall Grass on a small phone): no cost column over the picture, and the name sits under the card at 9px on one line */
  nameBelow?: boolean
}

export function PokeCard({ id, size = 'row', width, side = 'pokemon', art = true, eggs, xp, powerText, selected, dim, style, nameBelow }: Props) {
  const L = getLook()
  const K = L.card
  const b = BY_ID[id]
  const p = WINGSPAN_POKEMON[id]
  const [miss, setMiss] = useState<{ id: string; n: number }>({ id, n: 0 })
  const stage = miss.id === id ? miss.n : 0   // 0 pixel sprite, 1 official artwork, 2 monogram
  if (!b || !p) return null
  const w = width ?? POKE_CARD_WIDTH[size]
  const h = Math.round(w * 1.42)
  const full = w >= 200
  const mini = w < 62
  const em = full ? w / 20 : mini ? w / 6 : w / 9.5
  const main = WS_TYPE[p.types[0]] ?? WS.glowDim
  const showArt = art && stage < 2
  const brown = b.color === 'brown'
  const icon = em * (full ? 1.6 : 1.3)
  const hair = Math.max(1, em * 0.14)
  const frame: CSSProperties = {
    position: 'relative', width: w, height: h, flex: 'none', boxSizing: 'border-box', overflow: 'hidden',
    fontFamily: WS_FONT.ui, fontSize: em, color: WS.ink, lineHeight: 1.1,
    ...K.frame(em, hair, !!selected, full, main),
    display: 'flex', flexDirection: 'column',
    opacity: dim ? 0.45 : 1, ...style,
  }

  if (side === 'item') {
    const foods = b.foodSide
    const S = L.s
    const edgeW = Math.max(hair * 2, em * 0.35)
    return (
      <div style={{ ...frame, background: S.itemBg, border: `${edgeW}px solid ${selected ? WS.glow : S.itemEdge}` }} aria-label={`${foods.join(' or ')} item card`}>
        <div style={{ position: 'absolute', inset: em * 0.7, border: `${Math.max(1, em * 0.12)}px solid ${S.itemInk}66`, borderRadius: em * 0.6 }} />
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: em * 0.6 }}>
          {foods.map((f, i) => (
            <div key={f} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: em * 0.6 }}>
              {i > 0 && <span style={{ fontFamily: WS_FONT.dot, fontSize: Math.max(11, dz(em * 2.2)), color: S.itemInk, lineHeight: 1 }}>OR</span>}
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
  const edge = pad + em * 0.5
  // the name gets the plate's full width: it shrinks to 9px (never smaller), then wraps on two lines (long names break at the end)
  const plateW = w - 2 * (pad + em * 0.3)
  const wantName = full ? em * 1.7 : Math.max(9, mini ? em * 1.15 : em * 1.2)
  const fitName = plateW / (p.name.length * (K.nameCw + 0.04))
  const nameSize = full ? wantName : Math.max(9, Math.min(wantName, fitName))
  const wrapName = !full && fitName < 9
  const dots = mini || (!full && w < 76)
  const chipText = (t: string) => (full ? t.toUpperCase() : t.slice(0, 3).toUpperCase())
  const badge = nameBelow ? 12 : em * (full ? 2.4 : 2)

  const winH = h - 2 * pad - (full ? em * 6 : em * (dots ? 5 : 6.2))
  // compact: the 96 px sprite has about a third padding, so it is drawn larger than the window and cropped by it
  const winW = w - 2 * (pad + em * 0.5)
  const spx = nameBelow ? Math.round(winW * 1.45) : spriteSide(Math.min(w - 2 * (pad + em * 0.5), winH))
  const img = showArt
    ? <img key={stage} src={stage === 0 ? pokemonSpriteUrl(p.dex) : pokemonArtUrl(p.dex)} alt="" loading="lazy" draggable={false}
        onError={() => setMiss({ id, n: stage + 1 })}
        style={stage === 0
          ? { position: 'absolute', left: '50%', ...(nameBelow ? { top: '50%', transform: 'translate(-50%, -46%)' } : { bottom: '4%', transform: 'translateX(-50%)' }), width: spx, height: spx, maxWidth: 'none', imageRendering: 'pixelated', objectFit: 'contain' }
          : { position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: '3%', height: '94%', width: 'auto', maxWidth: '98%', objectFit: 'contain', filter: 'drop-shadow(0 2px 3px #0009)' }} />
    : <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: WS_FONT.dot, fontSize: dz(w * (full ? 0.36 : 0.5)), lineHeight: 1, color: main }}>{p.name.slice(0, 1)}</div>

  const costBox = (
    <div style={{ position: 'absolute', left: edge, top: edge, display: 'flex', flexDirection: 'column', gap: em * 0.25, padding: em * 0.25, borderRadius: em * 0.5, background: K.costBg }}>
      {cost.map((c, i) => c === 'egg' ? <EggMark key={i} size={icon} /> : <FoodMark key={i} food={c} size={icon} />)}
    </div>
  )
  const badgeBox = (
    <div style={{ position: 'absolute', right: edge, ...(nameBelow ? { bottom: 21 } : { top: edge }), minWidth: badge, height: badge, display: 'grid', placeItems: 'center', fontFamily: WS_FONT.dot, lineHeight: 1, boxSizing: 'border-box', ...K.badge(em, hair, full), fontSize: nameBelow ? 9 : dz(K.badge(em, hair, full).fontSize as number) }} aria-label={`${b.points} points`}>{b.points}</div>
  )

  const info = (
    <>
      {full && <div style={{ fontFamily: WS_FONT.dot, fontSize: dz(em * 1.25), color: WS.glow, letterSpacing: '.06em' }}>No.{String(p.dex).padStart(4, '0')}</div>}
      {!nameBelow && <div style={{ fontWeight: 700, letterSpacing: wrapName ? '0' : K.nameTrack, fontSize: nameSize, lineHeight: 1.05, ...(wrapName ? { whiteSpace: 'normal', overflowWrap: 'anywhere', hyphens: 'auto', maxHeight: '2.15em', overflow: 'hidden' } : { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }) }}>{p.name}</div>}
      <div style={{ display: 'flex', gap: em * 0.3, alignItems: 'center', flexWrap: dots ? 'nowrap' : 'wrap', rowGap: em * 0.2 }}>
        {p.types.map(t => (
          dots
            ? <span key={t} title={t} style={{ width: em * 0.9, height: em * 0.9, borderRadius: '50%', background: WS_TYPE[t], flex: 'none', border: `${Math.max(1, em * 0.12)}px solid ${WS.dotRing}` }} />
            : <span key={t} style={K.chip(WS_TYPE[t], em, full)}>{chipText(t)}</span>
        ))}
        {full && <span style={{ fontFamily: WS_FONT.dot, fontSize: Math.max(11, dz(em * 1.1)), color: WS.ink, opacity: 0.85, marginLeft: 'auto', whiteSpace: 'nowrap' }}>{p.heightCm}cm</span>}
      </div>
      {!full && w >= 76 && <div style={{ fontFamily: WS_FONT.dot, fontSize: Math.max(9, Math.min(dz(em * 1.15), plateW / (String(p.heightCm).length + 2) / 0.8)), lineHeight: 1, color: WS.ink, opacity: 0.85, whiteSpace: 'nowrap' }}>{p.heightCm}cm</div>}
      {full && (
        <div style={{ display: 'flex', gap: em * 0.5, alignItems: 'flex-start', marginTop: em * 0.4 }}>
          <span style={{ flex: 'none', fontWeight: 700, fontSize: Math.max(9, em * 0.85), letterSpacing: '.08em', padding: `${em * 0.15}px ${em * 0.5}px`, borderRadius: em * 0.3, background: brown ? '#7A4B27' : '#2F7A45', color: '#fff' }}>{brown ? 'MOVE' : 'ABILITY'}</span>
          <span style={{ fontSize: em * 1.05, lineHeight: 1.25, color: WS.ink }}>{power}</span>
        </div>
      )}
      {full && (
        <div style={{ display: 'flex', gap: em * 1.2, color: WS.inkDim, fontSize: em * 0.95, marginTop: em * 0.2 }}>
          <span>Egg limit {b.eggLimit}</span><span>Group {typeGroup(p.types)}</span>
        </div>
      )}
    </>
  )

  const meters = L.s.meters && !mini
  const extras = (eggs !== undefined || xp !== undefined) && (
    <div style={{ position: 'absolute', right: edge, top: edge + badge + em * 0.4, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: em * 0.3 }}>
      {eggs !== undefined && eggs > 0 && (meters
        ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1, fontFamily: WS_FONT.dot, fontSize: Math.max(9, dz(em * 1.3)), lineHeight: 1 }}>
            <span style={{ background: '#FFFEF4', padding: '1px 2px' }}>EGG {eggs}</span><Meter value={eggs} max={b.eggLimit} width={Math.max(24, w * 0.34)} label={`${eggs} of ${b.eggLimit} eggs`} />
          </div>
        : <div style={{ display: 'flex', alignItems: 'center', gap: em * 0.2, fontFamily: WS_FONT.dot, fontSize: dz(em * 1.6) }}><EggMark size={em * 1.6} />{eggs}</div>)}
      {xp !== undefined && xp > 0 && (meters
        ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1, fontFamily: WS_FONT.dot, fontSize: Math.max(9, dz(em * 1.3)), lineHeight: 1 }}>
            <span style={{ background: '#FFFEF4', padding: '1px 2px' }}>XP {xp}</span><Meter value={xp} max={Math.max(xp, 3)} width={Math.max(24, w * 0.34)} label={`${xp} XP`} />
          </div>
        : <div style={{ fontFamily: WS_FONT.dot, fontSize: dz(em * 1.5), color: WS.glow }}>XP{xp}</div>)}
    </div>
  )

  const card = (
    <div style={frame} aria-label={`${p.name}, ${b.points} points`}>
      {/* the picture window */}
      <div style={{ position: 'relative', flex: '1 1 0', minHeight: 0, overflow: 'hidden', ...K.window(em, hair, main, full) }}>{img}</div>
      {/* the name plate: under the window */}
      <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: em * 0.25, ...K.plate(em, hair, pad, full) }}>{info}</div>
      {!nameBelow && costBox}{badgeBox}{extras}
    </div>
  )
  if (!nameBelow) return card
  return (
    <div style={{ width: w, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
      {card}
      <div aria-hidden style={{ width: w, fontFamily: WS_FONT.ui, fontWeight: 700, fontSize: 9, lineHeight: '10px', height: 10, letterSpacing: '-0.04em', textAlign: 'center', color: WS.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
    </div>
  )
}
