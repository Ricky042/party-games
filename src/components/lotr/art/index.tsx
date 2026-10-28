// Duel for Middle-earth's art (route A, design_handoff_party_games/final_A/lotr/v2): the card scenes, the Landmark
// scenes and the world backdrops, as design drew them (design.js, generated). Each renders design's own SVG markup.
import { memo, useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { Card } from '../../../types/lotr'
import { ALLIANCE_ART, ART, ART_KEY, LMART, W } from './design.js'
import type { WorldOptions } from './design.js'
import { an } from '../motion'
export { K, W } from './design.js'
export type { WorldOptions } from './design.js'

/** A card's scene key (design's ART_KEY: one per `art` subject). */
export const sceneOf = (c: Card): string | undefined => ART_KEY[c.art]

/** The picture in a card's window: 120 × 100, `slice`, filling its box. Nothing (the flat colour) if it has none. */
export const CardScene = memo(function CardScene({ c }: { c: Card }) {
  const k = sceneOf(c)
  const svg = k ? ART[k] : undefined
  if (!svg) return null
  return <span className="scn" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
})

/** An Alliance token's own picture (art-v4): 120 × 100, `slice`; in C4's tall panel the sides crop. */
export const AllianceScene = memo(function AllianceScene({ t }: { t: string }) {
  const svg = ALLIANCE_ART[t]
  if (!svg) return null
  return <span className="scn" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
})

/** A Landmark's picture: 160 × 100, `slice`. */
export const LandmarkScene = memo(function LandmarkScene({ id }: { id: string }) {
  const svg = LMART[id]
  if (!svg) return null
  return <span className="scn" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
})

/**
 * A backdrop: design's U.world at w × h px, placed at the top left of its box (or `style`). With `ambient`, its small
 * life plays (M43, M44): Mount Doom's plume drifts 6 px west and back (6 s), its lava pulses .7 ↔ 1 (2 s), the Dark
 * Tower's light breathes (3 s), and eight stars twinkle .3 ↔ .9 on 3–5 s periods. None of it under reduced motion.
 */
export const World = memo(function World({ w, h, o, style, ambient }: { w: number; h: number; o: WorldOptions; style?: CSSProperties; ambient?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const html = W.world(Math.round(w), Math.round(h), o)
  useEffect(() => {
    const el = ref.current
    if (!ambient || !el) return
    const anims: (Animation | null)[] = []
    const opt = { ambient: true, loop: true, alt: true }
    el.querySelectorAll('circle[fill="#2E2230"]').forEach(c => anims.push(an(c, [{ transform: 'none' }, { transform: 'translateX(-6px)' }], 3000, 0, 'sine', opt)))
    el.querySelectorAll('path[stroke="#E5664A"][fill="none"]').forEach(p => anims.push(an(p, [{ opacity: 0.7 }, { opacity: 1 }], 1000, 0, 'sine', opt)))
    el.querySelectorAll('circle[fill="#E5664A"][opacity]').forEach(c => anims.push(an(c, [{ opacity: 0.15 }, { opacity: 0.4 }], 1500, 0, 'sine', opt)))
    const stars = [...el.querySelectorAll('circle[fill="#F3EEE4"]')]
    for (let i = 0; i < 8 && stars.length; i++) {
      const s = stars[Math.floor((i + 0.5) * stars.length / 8)]
      anims.push(an(s, [{ opacity: 0.3 }, { opacity: 0.9 }], 1500 + (i * 397) % 1000, (i * 311) % 1500, 'sine', opt))
    }
    return () => anims.forEach(a => a?.cancel())
  }, [html, ambient])
  return <div ref={ref} className="abs" aria-hidden style={{ left: 0, top: 0, width: w, height: h, overflow: 'hidden', pointerEvents: 'none', ...style }}
    dangerouslySetInnerHTML={{ __html: html }} />
}, (a, b) => a.w === b.w && a.h === b.h && JSON.stringify(a.o) === JSON.stringify(b.o) && a.style === b.style && a.ambient === b.ambient)

/** The sky's colour bands, by chapter and for the ends (U.BANDS). */
export const BANDS: Record<'1' | '2' | '3' | 'dawn', string[]> = {
  1: ['#1A2036', '#232A45', '#33395A', '#4F4566', '#735468'],
  2: ['#0E1222', '#161B31', '#232842', '#3A3350', '#55405A'],
  3: ['#080A14', '#0E1222', '#171B30', '#2A2440', '#3E2E44'],
  dawn: ['#2B3556', '#4A4466', '#8A5E66', '#C27A5E', '#E7A564'],
}
