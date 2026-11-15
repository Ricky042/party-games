// Tend "Valley Road": the panorama (SPEC.md sections 3 and 5, motion.html). A banded sky for the season, the sun on
// its arc for the round, two drifting clouds, then four parallax layers (far mountains, mid hills, near ground with
// the six landmarks, front grass) that slide at 0.15 / 0.4 / 1 / 1.3 of a stop. Travel is a CSS transition on
// transform (900 ms, slide), so a second tap mid-travel retargets from wherever the layers are. Reduced motion: no
// loops, and travel snaps.
import { useFrame } from '../../../lotr/frame'
import { LAYER_FACTORS, layerOffset, panoHeight, seasonFor, STOP_STEP, sunFor, type Season, type StopId } from '../../../../utils/tend/tendValley'
import { EASE, MS } from '../motion'
import { bands, LAND, NIGHT_VEIL, SKY } from '../palette'
import { BOX_H, FarRidge, FrontGrass, LAYER_W, MidHills, NearGround, SunDisc } from './kit'

const CSS = `
.tv-pano .tv-ly{transition:transform ${MS.travel}ms ${EASE.slide};will-change:transform}
.tv-pano .tv-sky{transition:opacity ${MS.sky}ms ${EASE.settle}}
.tv-pano .tv-sun{transition:transform ${MS.sky}ms ${EASE.settle}}
.tv-pano .tv-shadow{transition:cx ${MS.sky}ms ${EASE.settle},rx ${MS.sky}ms ${EASE.settle}}
.tv-pano .tv-cl{position:absolute;left:0;height:10px;border-radius:5px;background:${LAND.cloud};opacity:.85;animation:tv-drift linear infinite}
.tv-pano .tv-sway{transform-box:fill-box;transform-origin:50% 100%;animation:tv-sway ${MS.sway}ms ease-in-out infinite alternate}
.tv-pano .tv-mill{animation:tv-spin 9s linear infinite}
@keyframes tv-drift{from{transform:translateX(-100px)}to{transform:translateX(var(--tv-w,420px))}}
@keyframes tv-sway{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}
@keyframes tv-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.tv-pano *,.tv-pano{animation:none!important;transition:none!important}}
`

export interface PanoramaProps {
  stop: StopId
  round: number
  /** The sky's band set; defaults to the round's season. */
  season?: Season
  /** Phone width and panorama height in px; default from the window (150 / 132 / 96, a 56 px strip on short phones). */
  width?: number
  height?: number
}

export function Panorama({ stop, round, season, width, height }: PanoramaProps) {
  const fr = useFrame()
  const W = width ?? fr.W
  const h = height ?? panoHeight(W, fr.H)
  const s = season ?? seasonFor(round)
  const z = W / 390
  const boxH = BOX_H * z
  // a short strip shows the landmarks' band (design y 64 to 122), not just the grass
  const lift = Math.max(0, (boxH - h) * 0.35)
  const sun = sunFor(round)

  return (
    <div className="tv-pano" style={{ position: 'relative', width: W, height: h, overflow: 'hidden', background: SKY[s][0], ['--tv-w' as string]: `${W + 30}px` }}>
      <style>{CSS}</style>
      {/* the sky: three band sets, the season's one shown */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: -lift, height: boxH }}>
        {([1, 2, 3] as Season[]).map((k) => (
          <div key={k} className="tv-sky" style={{ position: 'absolute', inset: 0, background: bands(SKY[k]), opacity: k === s ? 1 : 0 }} />
        ))}
        <svg width={W} height={boxH} viewBox={`0 0 390 ${BOX_H}`} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden>
          <g className="tv-sun" style={{ transform: `translate(${sun.cx}px, ${sun.cy}px)` }}><SunDisc /></g>
        </svg>
        <div className="tv-cl" style={{ top: 31 * z, width: 74 * z, animationDuration: `${MS.cloudA}ms`, animationDelay: '-20s', transform: `translateX(${W * 0.2}px)` }} />
        <div className="tv-cl" style={{ top: 56 * z, width: 44 * z, animationDuration: `${MS.cloudB}ms`, animationDelay: '-50s', transform: `translateX(${W * 0.62}px)` }} />
      </div>
      {/* the four layers, far to front */}
      {LAYER_FACTORS.map((f, n) => (
        <div key={n} className="tv-ly" style={{ position: 'absolute', left: 0, bottom: -lift, transform: `translateX(${layerOffset(stop, f, STOP_STEP * z)}px)` }}>
          <svg width={LAYER_W[n] * z} height={boxH} viewBox={`0 0 ${LAYER_W[n]} ${BOX_H}`} style={{ display: 'block' }} aria-hidden>
            {n === 0 ? <FarRidge /> : n === 1 ? <MidHills /> : n === 2 ? <NearGround dx={sun.shadowDx} /> : <FrontGrass />}
          </svg>
        </div>
      ))}
      <div className="tv-sky" style={{ position: 'absolute', inset: 0, background: LAND.night, opacity: NIGHT_VEIL[s], pointerEvents: 'none' }} />
    </div>
  )
}
