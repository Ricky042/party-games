// One Wingspan Pocket card, drawn from the data: the Pokémon side (art, name, cost, points, egg limit, height, types,
// power) or the item side (one item, or two it pays as either). Three sizes share one layout:
// mini (a row of seven fits 375 px), row (the Party and the Tall Grass) and full (read in a sheet).
// Each size band has its own unit, so text and marks keep a legible floor instead of shrinking to specks.
// A card must read with no picture: if the art is off or fails to load, a type-tinted monogram stands in.
// The card's frame follows the active look (looks.ts): the Pokédex's glass card, a polaroid with washi tape,
// a boxed summary page, or a holo card with a gold bevel and a rarity star row.
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { WINGSPAN_BIRDS } from '../../data/wingspanCards'
import type { WingspanBird } from '../../data/wingspanCards'
import { WINGSPAN_POKEMON, typeGroup } from '../../data/wingspanPokemon'
import { EggMark, FoodMark } from './marks'
import { Meter } from './ui'
import { WS, WS_FONT, WS_TYPE, dz, pokemonArtUrl } from './theme'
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

/** A steady tilt for a card, from its id: -1.5 to +1.5 degrees. */
function tiltOf(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return ((h % 301) - 150) / 100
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
  const L = getLook()
  const K = L.card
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
  const tilt = K.tilt && !full ? tiltOf(id) : 0
  const frame: CSSProperties = {
    position: 'relative', width: w, height: h, flex: 'none', boxSizing: 'border-box', overflow: 'hidden',
    fontFamily: WS_FONT.ui, fontSize: em, color: WS.ink, lineHeight: 1.1,
    ...K.frame(em, hair, !!selected, full, main),
    ...(K.boxed ? { display: 'flex', flexDirection: 'column' } : null),
    opacity: dim ? 0.45 : 1, ...(tilt ? { transform: `rotate(${tilt}deg)` } : null),
    ...(K.bob && selected ? { animation: 'wsBob 2.6s ease-in-out infinite' } : null), ...style,
  }
  const deco = K.deco?.(em, w, full, main)

  if (side === 'item') {
    const foods = b.foodSide
    const S = L.s
    const edgeW = K.boxed ? Math.max(hair * 2, em * 0.35) : hair
    return (
      <div style={{ ...frame, background: S.itemBg, border: `${edgeW}px solid ${selected ? WS.glow : S.itemEdge}` }} aria-label={`${foods.join(' or ')} item card`}>
        <div style={{ position: 'absolute', inset: em * 0.7, border: `${Math.max(1, em * 0.12)}px ${K.kind === 'polaroid' ? 'dashed' : 'solid'} ${S.itemInk}66`, borderRadius: em * 0.6 }} />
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
  const edge = K.boxed ? pad + em * 0.5 : pad
  const headName = K.nameFont === 'head'
  // the name gets the plate's full width: it shrinks (down to 7px on a mini) before it ever gets an ellipsis
  const plateW = w - 2 * (K.boxed ? pad + em * 0.3 : pad)
  const wantName = (full ? em * 1.7 : Math.max(9, mini ? em * 1.15 : em * 1.2)) * (headName ? K.nameScale : 1)
  const nameSize = full ? wantName : Math.max(7, Math.min(wantName, plateW / (p.name.length * (K.nameCw + 0.04))))
  const dots = mini || (K.boxed && !full && w < 76)
  const chipText = (t: string) => (full ? t.toUpperCase() : t.slice(0, 3).toUpperCase())
  const badge = em * (full ? 2.4 : 2)
  const showStars = K.stars && b.points > 0 && !mini && (full || w >= 76)
  const nStars = Math.min(5, b.points)   // 1 star a point up to 5; 6 and 7 points: five, and a gold ring on the 7
  const gold = K.stars && b.points >= 7

  const img = showArt
    ? <img src={pokemonArtUrl(p.dex)} alt="" loading="lazy" draggable={false} onError={() => setFailed(true)}
        style={K.boxed
          ? { position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: '3%', height: '94%', width: 'auto', maxWidth: '98%', objectFit: 'contain', filter: 'drop-shadow(0 2px 3px #0009)' }
          : { position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: full ? '3%' : '9%', height: full ? '61%' : '64%', width: 'auto', maxWidth: '96%', objectFit: 'contain', filter: 'drop-shadow(0 2px 3px #0009)' }} />
    : <div style={K.boxed
        ? { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: WS_FONT.dot, fontSize: dz(w * (full ? 0.36 : 0.5)), lineHeight: 1, color: main }
        : { position: 'absolute', left: 0, right: 0, top: full ? '10%' : '16%', textAlign: 'center', fontFamily: WS_FONT.dot, fontSize: dz(w * (full ? 0.36 : 0.5)), lineHeight: 1, color: main }}>{p.name.slice(0, 1)}</div>

  const costBox = (
    <div style={{ position: 'absolute', left: edge, top: edge, display: 'flex', flexDirection: 'column', gap: em * 0.25, padding: em * 0.25, borderRadius: em * 0.5, background: K.costBg }}>
      {cost.map((c, i) => c === 'egg' ? <EggMark key={i} size={icon} /> : <FoodMark key={i} food={c} size={icon} />)}
    </div>
  )
  const badgeBox = (
    <div style={{ position: 'absolute', right: edge, top: edge, minWidth: badge, height: badge, display: 'grid', placeItems: 'center', fontFamily: WS_FONT.dot, lineHeight: 1, ...(K.boxed ? { boxSizing: 'border-box' } : null), ...K.badge(em, hair, full), ...(gold ? { boxShadow: `0 0 0 ${Math.max(1.5, em * 0.2)}px #FFF3B0, 0 0 ${em}px #FFD76A` } : null), fontSize: dz(K.badge(em, hair, full).fontSize as number) }} aria-label={`${b.points} points`}>{b.points}</div>
  )

  const info = (
    <>
      {full && <div style={{ fontFamily: WS_FONT.dot, fontSize: dz(em * 1.25), color: WS.glow, letterSpacing: '.06em' }}>No.{String(p.dex).padStart(4, '0')}</div>}
      <div style={{ fontFamily: headName ? WS_FONT.head : undefined, fontWeight: headName && K.kind === 'holo' ? 400 : 700, letterSpacing: K.nameTrack, fontSize: nameSize, lineHeight: headName ? 1 : 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textShadow: K.nameShadow }}>{p.name}</div>
      {showStars && <div aria-hidden style={{ fontSize: Math.max(9, em * 1.1), lineHeight: 1, color: WS.glow, letterSpacing: '.12em' }}>{'★'.repeat(nStars)}<span style={{ opacity: 0.35 }}>{'★'.repeat(5 - nStars)}</span></div>}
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

  if (K.boxed) {
    return (
      <div style={frame} aria-label={`${p.name}, ${b.points} points`}>
        {/* the picture window */}
        <div style={{ position: 'relative', flex: '1 1 0', minHeight: 0, overflow: 'hidden', ...K.window(em, hair, main, full) }}>
          {img}
          {K.sheen && <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(115deg, transparent 30%, rgba(255,255,255,.34) 45%, rgba(255,255,255,.07) 55%, transparent 68%)' }} />}
        </div>
        {/* the name plate: under the window */}
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: em * 0.25, ...K.plate(em, hair, pad, full) }}>{info}</div>
        {K.tape && w >= 76 && <div aria-hidden style={{ position: 'absolute', top: em * 0.1, left: '50%', width: w * 0.3, height: em * 1.5, transform: 'translateX(-50%) rotate(-3deg)', background: `repeating-linear-gradient(90deg, rgba(255,255,255,.35) 0 3px, transparent 3px 6px), ${main}b3`, boxShadow: '0 1px 2px rgba(60,40,10,.3)', pointerEvents: 'none', zIndex: 2 }} />}
        {deco && deco.layers.map((l, i) => <div key={i} aria-hidden style={{ position: 'absolute', pointerEvents: 'none', ...l }} />)}
        {deco?.stamp && <div aria-hidden style={{ position: 'absolute', pointerEvents: 'none', whiteSpace: 'nowrap', ...deco.stamp.style }}>{deco.stamp.text}</div>}
        {K.bob && selected && <style>{'@keyframes wsBob{0%,100%{translate:0 0}50%{translate:0 -3px}}@media (prefers-reduced-motion:reduce){[style*="wsBob"]{animation:none!important}}'}</style>}
        {costBox}{badgeBox}{extras}
      </div>
    )
  }

  return (
    <div style={frame} aria-label={`${p.name}, ${b.points} points`}>
      {/* the art well: a tint of the first type behind the Pokémon, which fills most of the card */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: full ? '66%' : '72%', background: `radial-gradient(ellipse at 50% 62%, ${main}88 0%, ${main}33 55%, transparent 82%)` }} />
      {img}
      {costBox}
      {badgeBox}
      {/* nameplate, over the foot of the art */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: `${em * 1.6}px ${pad}px ${pad}px`, background: 'linear-gradient(180deg, transparent, #0A161CF2 38%)', display: 'flex', flexDirection: 'column', gap: em * 0.3 }}>{info}</div>
      {/* what sits on it now: eggs and trained cards */}
      {extras}
    </div>
  )
}
