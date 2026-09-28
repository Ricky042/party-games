// CV3 engraved role medallion. SVG only, no CSS, no images.
// Home: src/design/components/Medallion.tsx  (data: src/data/medallions.ts; exported from components/index.ts)
//
//   <Medallion roleId="fortuneTeller" size={44} surface="day" />
//   <Medallion roleId="chambermaid"  size={24} surface="night" />   // no glyph: fallback
//   <Medallion roleId="imp"          size={96} surface="bone" label="Imp" />
//
// renderMedallion(roleId, size, surface) — the spec, in order:
//   1. type      = ROLES[roleId].type          -> frame shape (MEDALLION_FRAMES / PREY_FRAMES)
//      side      = alignment prop ?? ROLES[roleId].alignment -> rim colour
//      script    = roleScript(roleId)          -> SCRIPT_RIMS[script]
//      tier      = tierFor(size)               -> SIZE_RULES[tier]
//      k         = 48 / size                   (48-grid units per rendered px)
//   2. tier 16: no frame. <svg viewBox="0 0 24 24"> the glyph alone, stroke 1.5 px
//      (= 2.25 u), in the rim colour. No glyph: the initial in Recursive 700, rim colour.
//   3. otherwise <svg viewBox="0 0 48 48">, drawn back to front:
//      a. fill      frame.fill, fill = MEDALLION_COLOURS.fill[surface] (none on bone / prey)
//      b. hatch     96 only, TB/BMR only: lines x+y=k (HATCH) below y=22, brass, clipped to the band
//                   between frame.fill and frame.inner (evenodd)
//      c. inner     44 + 96, TB/BMR: frame.inner, TB brass @ .6, BMR rim colour @ 1
//      d. rim       frame.rim, stroke rimPx*k, rim colour, fill none
//      e. boss      44 + 96, BMR only: disc r4.4 at frame.boss (bossFill, rim stroke) + brass crescent
//      f. glyph     <path d={ROLE_GLYPHS[id]} transform="translate(x y) scale(s)"> from GLYPH_BOX,
//                   stroke glyphPx*k/s, brass (brassOnBone on bone; rim colour for Prey)
//         FALLBACK  no glyph: <text> the initial at frame.centre, Recursive 700,
//                   font-size initialPx*k, same colour the glyph would have.
//   All strokes: fill none, round caps, round joins.
//
// style switch: `style="plain"` (default for Prey) renders Direction A's icon instead
// (PlainRoleIcon): viewBox 0 0 32 32, A_ROLE_FRAMES[script][type].rim stroked in the alignment colour
// (A_ROLE_COLOURS.table, or .bone on a card), BMR adds `.inner` at stroke 1 (44+), glyph at
// A_GLYPH_BOX[script][type] with stroke sw * A_SIZE_RULES[tier].glyphScale; frame stroke 2 (2.6 at 24);
// at 16 the frame drops and the glyph is drawn alone on the 24 grid at stroke 2.4.

import { useId } from 'react'
import type { RoleId } from '../../types/game'
import { ROLES } from '../../data/roles'
import {
  CRESCENT_BOSS, GLYPH_BOX, HATCH, MEDALLION_COLOURS, MEDALLION_FRAMES, PREY_FRAMES,
  ROLE_GLYPHS, SCRIPT_RIMS, SIZE_RULES,
  A_GLYPH_BOX, A_ROLE_COLOURS, A_ROLE_FRAMES, A_SIZE_RULES,
  defaultIconStyle, roleInitial, roleScript, tierFor,
} from '../../data/medallions'
import type { CharacterType, IconStyle, MedallionScript, MedallionSurface } from '../../data/medallions'

const RECURSIVE = "'Recursive', system-ui, sans-serif"

export interface MedallionFrameProps {
  type: CharacterType
  script: MedallionScript
  alignment: 'good' | 'evil'
  size: number
  surface: MedallionSurface
  /** 24-grid glyph path; omit for the fallback */
  glyph?: string
  /** fallback initial (one letter) when there is no glyph; omit for an empty frame */
  initial?: string
  /** accessible name; without it the icon is decorative (aria-hidden) */
  label?: string
  /** 'medallion' = CV3 engraved, 'plain' = Direction A's icon. Default: defaultIconStyle(script)
   *  (medallion for TB/BMR, plain for Prey). Prey has no engraved variant: 'medallion' + prey
   *  still draws the plain chamfered look (48-grid PREY_FRAMES). */
  style?: IconStyle
}

/** Direction A's plain role icon: 32 grid, frame + glyph stroked in the alignment colour, no fill.
 *  surface 'bone' -> goodOnBone / evilOnBone; any other surface -> table colours. */
export function PlainRoleIcon({ type, script, alignment, size, surface, glyph, initial, label }: Omit<MedallionFrameProps, 'style'>) {
  const tier = tierFor(size)
  const rule = A_SIZE_RULES[tier]
  const colour = A_ROLE_COLOURS[surface === 'bone' ? 'bone' : 'table'][alignment]
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }
  const text = (x: number, y: number, fs: number) => (
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={colour} stroke="none"
      fontFamily={RECURSIVE} fontWeight={700} fontSize={fs}>{initial}</text>
  )
  if (!rule.frame) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={colour} strokeWidth={rule.glyph16Stroke}
        strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flex: 'none' }} {...a11y}>
        {glyph ? <path d={glyph} /> : initial ? text(12, 12.5, rule.initialPx * 24 / size) : null}
      </svg>
    )
  }
  const frame = A_ROLE_FRAMES[script][type]
  const box = A_GLYPH_BOX[script][type]
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke={colour} strokeWidth={rule.frameStroke}
      strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flex: 'none', overflow: 'visible' }} {...a11y}>
      <path d={frame.rim} />
      {frame.inner && rule.innerStroke > 0 && <path d={frame.inner} strokeWidth={rule.innerStroke} />}
      {glyph ? (
        <path d={glyph} transform={`translate(${box.x} ${box.y}) scale(${box.s})`} strokeWidth={box.sw * rule.glyphScale} />
      ) : initial ? text(frame.centre[0], frame.centre[1], rule.initialPx * 32 / size) : null}
    </svg>
  )
}

export function MedallionFrame(props: MedallionFrameProps) {
  if ((props.style ?? defaultIconStyle(props.script)) === 'plain') return <PlainRoleIcon {...props} />
  return <EngravedMedallion {...props} />
}

function EngravedMedallion({ type, script, alignment, size, surface, glyph, initial, label }: MedallionFrameProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '') // React 18 ':r0:', React 19 '«r0»'
  const tier = tierFor(size)
  const rule = SIZE_RULES[tier]
  const rimDef = SCRIPT_RIMS[script]
  const plain = rimDef.style === 'plain'
  const onBone = surface === 'bone'
  const rimColour = MEDALLION_COLOURS.rim[surface][alignment]
  const engrave = plain ? rimColour : onBone ? MEDALLION_COLOURS.brassOnBone : MEDALLION_COLOURS.brass
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }

  // 16 px: the frame drops; the glyph carries the side (alignment colour).
  if (!rule.frame) {
    const k24 = 24 / size
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={rimColour}
        strokeWidth={rule.glyphPx * k24} strokeLinecap="round" strokeLinejoin="round"
        style={{ display: 'block', flex: 'none' }} {...a11y}>
        {glyph ? <path d={glyph} /> : initial ? (
          <text x={12} y={12.5} textAnchor="middle" dominantBaseline="central" fill={rimColour} stroke="none"
            fontFamily={RECURSIVE} fontWeight={700} fontSize={rule.initialPx * k24}>{initial}</text>
        ) : null}
      </svg>
    )
  }

  const k = 48 / size
  const frame = (plain ? PREY_FRAMES : MEDALLION_FRAMES)[type]
  const box = GLYPH_BOX[plain ? 'prey' : 'medallion'][type]
  const fill = MEDALLION_COLOURS.fill[surface]
  const showInner = rule.inner && rimDef.innerLine !== 'none'
  const innerColour = rimDef.innerLine === 'alignment' ? rimColour : engrave
  const innerPx = tier === 96 ? rimDef.innerPx[96] : rimDef.innerPx[44]
  const showBoss = rule.boss && rimDef.crescentBoss
  const showHatch = rule.hatch && !plain

  const hatchD: string[] = []
  if (showHatch) {
    for (let c = HATCH.from; c <= HATCH.to; c += HATCH.step) {
      // line x + y = c across the 48 box, from the bottom edge up to y = minY
      const x0 = Math.max(0, c - 48), x1 = Math.min(48, c - HATCH.minY)
      if (x1 <= x0) continue
      hatchD.push(`M${x0.toFixed(2)} ${(c - x0).toFixed(2)}L${x1.toFixed(2)} ${(c - x1).toFixed(2)}`)
    }
  }

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round"
      style={{ display: 'block', flex: 'none', overflow: 'visible' }} {...a11y}>
      {showHatch && (
        <defs>
          <clipPath id={`md-band-${uid}`}>
            <path d={`${frame.fill}${frame.inner.endsWith('z') ? frame.inner : MEDALLION_FRAMES.townsfolk.inner}`} clipRule="evenodd" />
          </clipPath>
        </defs>
      )}
      {/* a. fill */}
      {fill !== 'none' && <path d={frame.fill} fill={fill} stroke="none" />}
      {/* b. hatching (96 only) */}
      {showHatch && (
        <path d={hatchD.join('')} stroke={engrave} strokeWidth={rule.hatchPx * k} opacity={HATCH.opacity}
          strokeLinecap="butt" clipPath={`url(#md-band-${uid})`} />
      )}
      {/* c. inner engraved line */}
      {showInner && <path d={frame.inner} stroke={innerColour} strokeWidth={innerPx * k} opacity={rimDef.innerOpacity} />}
      {/* d. rim */}
      <path d={frame.rim} stroke={rimColour} strokeWidth={rule.rimPx * k} />
      {/* e. BMR crescent boss */}
      {showBoss && (
        <g>
          <circle cx={frame.boss[0]} cy={frame.boss[1]} r={CRESCENT_BOSS.r}
            fill={MEDALLION_COLOURS.bossFill[surface]} stroke={rimColour}
            strokeWidth={(tier === 96 ? CRESCENT_BOSS.strokePx[96] : CRESCENT_BOSS.strokePx[44]) * k} />
          <path d={CRESCENT_BOSS.d(frame.boss[0], frame.boss[1])} fill={engrave} stroke="none" />
        </g>
      )}
      {/* f. glyph, or the fallback initial */}
      {glyph ? (
        <path d={glyph} transform={`translate(${box.x} ${box.y}) scale(${box.s})`}
          stroke={engrave} strokeWidth={(rule.glyphPx * k) / box.s} />
      ) : initial ? (
        <text x={frame.centre[0]} y={frame.centre[1]} textAnchor="middle" dominantBaseline="central"
          fill={engrave} stroke="none" fontFamily={RECURSIVE} fontWeight={700} fontSize={rule.initialPx * k}>{initial}</text>
      ) : null}
    </svg>
  )
}

export interface MedallionProps {
  roleId: RoleId
  size: 96 | 44 | 24 | 16 | number
  surface: MedallionSurface
  /** override when a player's alignment differs from the character's (e.g. turned evil) */
  alignment?: 'good' | 'evil'
  label?: string
  /** 'medallion' (CV3) or 'plain' (Direction A). Default: medallion for TB/BMR, plain for Prey. */
  style?: IconStyle
}

export function Medallion({ roleId, size, surface, alignment, label, style }: MedallionProps) {
  const role = ROLES[roleId]
  return (
    <MedallionFrame
      type={role.type as CharacterType}
      script={roleScript(roleId)}
      alignment={alignment ?? (role.alignment as 'good' | 'evil')}
      size={size}
      surface={surface}
      glyph={ROLE_GLYPHS[roleId]}
      initial={roleInitial(roleId)}
      label={label}
      style={style}
    />
  )
}

/** Same component under the name the handoff uses: <RoleIcon roleId size surface style="plain" />. */
export const RoleIcon = Medallion

export default Medallion
