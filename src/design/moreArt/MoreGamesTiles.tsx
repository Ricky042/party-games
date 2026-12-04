// All games: one tall banner tile per playable game (the five front-page games first, in Home's order) (358 × 150 on a 390 phone, scaled with the width), each a painted scene
// in that game's own world (the files beside this one). The name sits on a dark scrim, the player count on an ink
// badge. Tiles that don't fit the player-count filter drop below a divider, dimmed (still tappable).
import type { ComponentType } from 'react'
import type { GameFlavor } from '../games'
import { C, T } from '../tokens'
import { ART_H, ART_W } from './ArtSvg'
import { SpyfallArt } from './Spyfall'
import { TwoRoomsArt } from './TwoRooms'
import { PreyArt } from './Prey'
import { SkullArt } from './Skull'
import { WingspanArt } from './Wingspan'
import { LotrArt } from './Lotr'
import { DcArt } from './Dc'
import { TendArt } from './Tend'
import { HeatArt } from './Heat'
import { LastLightArt } from './LastLight'
import { CrucibleArt } from './Crucible'
import { LanternAgesArt } from './LanternAges'
import { ClocktowerArt } from './Clocktower'
import { FakeArtistArt } from './FakeArtist'
import { WhatOnEarthArt } from './WhatOnEarth'
import { HarmoniesArt } from './Harmonies'
import { DuelArt } from './Duel'
import './moreArt.css'

export const ART: Record<string, ComponentType> = {
  botc: ClocktowerArt, fakeArtist: FakeArtistArt, whatOnEarth: WhatOnEarthArt, harmonies: HarmoniesArt, duel: DuelArt,
  spyfall: SpyfallArt, twoRooms: TwoRoomsArt, prey: PreyArt, skull: SkullArt,
  wingspan: WingspanArt, lotr: LotrArt, dc: DcArt, tend: TendArt, heat: HeatArt, lastLight: LastLightArt, crucible: CrucibleArt,
  wolAges: LanternAgesArt,
}

/** The tile's title: the full name when it fits, else the short one ("Middle-earth", "DC Deck-Building"). */
const titleOf = (g: GameFlavor) => (g.name.length <= 20 ? g.name : g.shortName)
const playersOf = (p: string) => `${p} player${p === '1' ? '' : 's'}`

function Tile({ g, width, dim, onPick }: { g: GameFlavor; width: number; dim: boolean; onPick: (g: GameFlavor) => void }) {
  const Art = ART[g.id]
  const h = Math.round((width * ART_H) / ART_W)
  const s = width / ART_W
  const title = titleOf(g)
  const size = title.length > 15 ? 23 : 27
  return (
    <button type="button" className="ma-tile pg-focus" onClick={() => onPick(g)}
      aria-label={`${g.name}, ${playersOf(g.players)}${dim ? ', not for that many' : ''}. Host a game`}
      style={{
        position: 'relative', display: 'block', width, height: h, padding: 0, border: 0, flex: 'none', cursor: 'pointer',
        background: 'transparent', opacity: dim ? 0.4 : 1, filter: dim ? 'saturate(.35)' : undefined, touchAction: 'manipulation',
      }}>
      <span className="ma-shadow" style={{
        position: 'absolute', inset: 0, borderRadius: 18, overflow: 'hidden', background: g.lamp.night,
        boxShadow: `0 6px 0 rgba(0,0,0,.45)`, transition: 'box-shadow 120ms ease',
      }}>
        {Art && <Art />}
        <span aria-hidden style={{
          position: 'absolute', left: 0, top: 0, width: title.length > 12 ? '96%' : '78%', height: '72%',
          background: 'radial-gradient(ellipse at 0% 0%, rgba(12,9,7,.72) 0%, rgba(12,9,7,.45) 40%, rgba(12,9,7,0) 72%)',
        }} />
        <span style={{
          position: 'absolute', left: Math.round(14 * s), top: Math.round(10 * s), maxWidth: '90%', textAlign: 'left', whiteSpace: 'nowrap',
          ...T.heading, fontWeight: 700, fontSize: Math.round(size * s), lineHeight: `${Math.round(31 * s)}px`,
          color: C.chalk, textShadow: '0 2px 0 rgba(12,9,7,.7), 0 0 10px rgba(12,9,7,.5)',
        }}>{title}</span>
        <span style={{
          position: 'absolute', right: Math.round(12 * s), bottom: Math.round(12 * s), padding: '4px 10px', borderRadius: 10,
          background: 'rgba(20,16,13,.9)', boxShadow: `0 0 0 1px ${g.lamp.foil}55`,
          ...T.label, fontWeight: 700, fontSize: 13, lineHeight: '18px', color: C.chalk,
        }}>{playersOf(g.players)}</span>
        {g.prototype && (
          <span style={{
            position: 'absolute', left: Math.round(12 * s), bottom: Math.round(12 * s), padding: '3px 8px', borderRadius: 8,
            background: g.lamp.deep, boxShadow: `0 0 0 1px ${g.lamp.foil}88`,
            ...T.label, fontWeight: 700, fontSize: 11, lineHeight: '16px', letterSpacing: '.12em', color: g.lamp.foil,
          }}>PROTOTYPE</span>
        )}
      </span>
    </button>
  )
}

export function MoreGamesTiles({ fit, rest, width, filterLabel, onPick }: {
  /** Games that fit the filter (all of them when it's Any), catalogue order */
  fit: GameFlavor[]
  /** Games that don't: shown after, dimmed */
  rest: GameFlavor[]
  width: number
  /** "8" or "10+": names the divider above the dimmed tiles */
  filterLabel: string
  onPick: (g: GameFlavor) => void
}) {
  const gap = Math.round(14 * (width / ART_W))
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap, alignItems: 'center' }}>
      {fit.map(g => <Tile key={g.id} g={g} width={width} dim={false} onPick={onPick} />)}
      {rest.length > 0 && (
        <p style={{ ...T.small, color: C.smoke, margin: fit.length ? '6px 0 -4px' : '0 0 -4px', alignSelf: 'flex-start' }}>
          {fit.length ? `Not for ${filterLabel} players` : `None of these fit ${filterLabel} players. Try another number.`}
        </p>
      )}
      {rest.map(g => <Tile key={g.id} g={g} width={width} dim onPick={onPick} />)}
    </div>
  )
}
