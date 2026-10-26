// Duel for Middle-earth: the map of Middle-earth (spec E "Map"; frames M1, C1–C3): seven region discs at fixed
// fractions of the box, the ten roads dotted, units and fortresses inside each disc.
import type { CSSProperties } from 'react'
import type { LotrState, Region } from '../../types/lotr'
import { CONNECTIONS, LANDMARKS, REGIONS, REGION_NAMES } from '../../data/lotrCards'
import { isPresent, unitsIn } from '../../utils/lotrLogic'
import { AMBER, Mark, REGION_MARK, Ui } from './Parts'

export const MAP_POS: Record<Region, [number, number]> = {
  lindon: [0.10, 0.30], arnor: [0.36, 0.14], rhovanion: [0.78, 0.13], enedwaith: [0.28, 0.52],
  rohan: [0.60, 0.47], gondor: [0.46, 0.80], mordor: [0.84, 0.72],
}

export interface MapProps {
  st: LotrState
  me: string
  them: string
  w: number
  h: number
  style?: CSSProperties
  /** choosable regions (ringed); everything else dims to 32 % */
  hl?: Region[]
  sel?: Region[]
  arrow?: [Region, Region]
  /** enemy units about to go, shown at 35 % */
  lose?: Partial<Record<Region, number>>
  /** your units about to arrive, ringed amber */
  add?: Partial<Record<Region, number>>
  /** open Landmarks' names beside their regions (M1) */
  pins?: boolean
  /** a beacon over each held region (M1) */
  fires?: boolean
  /** units that just arrived, landing (M6) */
  landed?: Partial<Record<Region, number>>
  onRegion?: (r: Region) => void
}

export function MapView({ st, me, them, w, h, style, hl, sel = [], arrow, lose = {}, add = {}, pins, fires, landed = {}, onRegion }: MapProps) {
  const px = (r: Region) => MAP_POS[r][0] * w
  const py = (r: Region) => MAP_POS[r][1] * h
  const meSide = st.players[me]?.side ?? 'fellowship'
  const unitCls = (pid: string) => ((pid === me ? meSide : meSide === 'fellowship' ? 'sauron' : 'fellowship') === 'fellowship' ? 'uf' : 'us')
  const fortColour = (pid: string) => ((pid === me ? meSide : meSide === 'fellowship' ? 'sauron' : 'fellowship') === 'fellowship' ? '#B6CFEA' : '#E5664A')

  let ar: { sx: number; sy: number; ex: number; ey: number; ux: number; uy: number } | null = null
  if (arrow) {
    const [a, b] = arrow
    const ax = px(a), ay = py(a), bx = px(b), by = py(b), d = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / d, uy = (by - ay) / d
    ar = { sx: ax + ux * 38, sy: ay + uy * 38, ex: bx - ux * 40, ey: by - uy * 40, ux, uy }
  }
  const openPins = pins ? st.landmarksOpen.map(id => LANDMARKS[id]) : []

  return (
    <div style={{ position: 'absolute', width: w, height: h, ...style }}>
      <svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden>
        {CONNECTIONS.map(([a, b]) => (
          <line key={`${a}-${b}`} x1={px(a)} y1={py(a)} x2={px(b)} y2={py(b)} stroke="rgba(243,238,228,.28)" strokeWidth={2} strokeDasharray="1 6" strokeLinecap="round" />
        ))}
        {ar && <>
          <line className="fx" x1={ar.sx} y1={ar.sy} x2={ar.ex} y2={ar.ey} stroke={AMBER} strokeWidth={4} strokeLinecap="round"
            style={{ strokeDasharray: 400, animation: 'lotr-fade-in 260ms cubic-bezier(.65,0,.35,1) both' }} />
          <path d={`M${ar.ex + ar.ux * 8} ${ar.ey + ar.uy * 8} L${ar.ex - ar.uy * 8 - ar.ux * 4} ${ar.ey + ar.ux * 8 - ar.uy * 4} L${ar.ex + ar.uy * 8 - ar.ux * 4} ${ar.ey - ar.ux * 8 - ar.uy * 4}z`} fill={AMBER} />
        </>}
      </svg>
      {REGIONS.map(r => {
        const mine = unitsIn(st, r, me), theirs = unitsIn(st, r, them)
        const myFort = st.fortresses[r].includes(me), theirFort = st.fortresses[r].includes(them)
        const lost = lose[r] ?? 0, adding = add[r] ?? 0, land = landed[r] ?? 0
        const own = isPresent(st, me, r) ? 'y' : isPresent(st, them, r) ? 'o' : ''
        const isSel = sel.includes(r)
        const dim = hl && !hl.includes(r) && !isSel
        const cls = ['rg2', own, hl?.includes(r) && !isSel ? 'hl' : '', isSel ? 'sel' : '', dim ? 'dim' : ''].filter(Boolean).join(' ')
        const pieces: JSX.Element[] = []
        for (let i = 0; i < mine; i++) pieces.push(<span key={`m${i}`} className={`${unitCls(me)}${i >= mine - land ? ' land fx' : ''}`} style={i >= mine - land ? { animationDelay: `${(i - (mine - land)) * 90}ms` } : undefined} />)
        for (let i = 0; i < theirs; i++) pieces.push(<span key={`t${i}`} className={`${unitCls(them)}${i < lost ? ' ghost' : ''}`} />)
        if (myFort) pieces.push(<span key="mf" style={{ color: fortColour(me), display: 'flex' }}><Mark name="parts/fortress" size={18} /></span>)
        if (theirFort) pieces.push(<span key="tf" style={{ color: fortColour(them), display: 'flex' }}><Mark name="parts/fortress" size={18} /></span>)
        for (let i = 0; i < adding; i++) pieces.push(<span key={`a${i}`} className={`${unitCls(me)} add`} />)
        const label = `${REGION_NAMES[r]}: ${mine ? `${mine} of your units` : ''}${myFort ? ' and your fortress' : ''}${theirs ? `${mine || myFort ? '; ' : ''}${theirs} enemy units` : ''}${theirFort ? ', an enemy fortress' : ''}${!mine && !theirs && !myFort && !theirFort ? 'empty' : ''}`
        const Tag = onRegion && (hl?.includes(r) || isSel) ? 'button' : 'div'
        return (
          <Tag key={r} className={cls} style={{ left: px(r), top: py(r) }} aria-label={label} aria-pressed={Tag === 'button' ? isSel : undefined}
            onClick={Tag === 'button' ? () => onRegion?.(r) : undefined}>
            {fires && own && <span className={`peakfire ${own}`} style={{ position: 'relative', transform: 'none', marginBottom: -6, zIndex: 2 }} />}
            <div className="d">{pieces.length ? pieces : <span style={{ color: 'rgba(243,238,228,.35)', display: 'flex' }}><Mark name={REGION_MARK[r]} size={18} /></span>}</div>
            <b>{REGION_NAMES[r]}</b>
          </Tag>
        )
      })}
      {openPins.map(l => (
        <span key={l.id} style={{ position: 'absolute', ...(MAP_POS[l.region][0] > 0.6 ? { right: w - px(l.region) + 22 } : { left: px(l.region) + 22 }), top: py(l.region) - 44, display: 'flex', alignItems: 'center', gap: 4, height: 22,
          padding: '0 8px 0 5px', borderRadius: 11, background: '#E9E3D6', color: '#1E1C1A', font: '700 12px var(--ui)', whiteSpace: 'nowrap', zIndex: 3 }}>
          <Ui name="tower" size={13} />{l.name}
        </span>
      ))}
    </div>
  )
}
