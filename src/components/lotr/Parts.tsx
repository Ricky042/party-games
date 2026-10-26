// Duel for Middle-earth: the small parts every screen uses, as design drew them (final_A/lotr; spec sections B, E, I).
import type { CSSProperties, ReactNode } from 'react'
import type { Race, Region, Side, Skill } from '../../types/lotr'
import { MARKS, type MarkName } from './marks'

export const AMBER = '#FFB547'
export const EMBER = '#E5664A'
export const UNLIT = '#8A8490'

/** One of design's SVG marks at a size, in currentColor unless it carries its own fills. */
export function Mark({ name, size = 24, color, style, title }: { name: MarkName; size?: number; color?: string; style?: CSSProperties; title?: string }) {
  return (
    <span className="mk" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}
      style={{ width: size, height: size, color, ...style }} dangerouslySetInnerHTML={{ __html: MARKS[name] }} />
  )
}

// Interface icons the frames use that aren't game artwork (beacons.js `P`): 24 grid, stroke 2.2, round.
const UI = {
  dice: 'M4 4h16v16H4zM8.5 8.5h.5M15 15h.5M15 8.5h.5M8.5 15h.5',
  swap: 'M4 8h14l-3-3M20 16H6l3 3',
  crown: 'M5 17l1.5-8 3 4L12 7l2.5 6 3-4L19 17zM2 9l3 2M22 9l-3 2',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  table: 'M3 9h18M5 9v11M19 9v11M3 5h18v4H3z',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  cards: 'M4 7h11v14H4zM9 3h11v14',
  tower: 'M7 21V8l-2-3h14l-2 3v13zM10 21v-5h4v5',
  people: 'M8 10a3 3 0 1 0 0-6a3 3 0 1 0 0 6M16 10a3 3 0 1 0 0-6a3 3 0 1 0 0 6M2 20c0-4 3-6 6-6s6 2 6 6M10 20c0-4 3-6 6-6s6 2 6 6',
  arrow: 'M4 12h15M14 7l5 5-5 5',
  plus: 'M12 5v14M5 12h14',
  turn: 'M20 12a8 8 0 1 1-3-6.2M20 4v5h-5',
  check: 'M5 12l5 5 9-10',
} as const
export type UiIconName = keyof typeof UI

export function Ui({ name, size = 20, color, style }: { name: UiIconName; size?: number; color?: string; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth={2.2}
      strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flex: 'none', color, ...style }}>
      <path fillRule="evenodd" d={UI[name]} />
    </svg>
  )
}

export function Coin({ n, size = 18 }: { n?: ReactNode; size?: number }) {
  return <span className="coin" style={{ '--s': `${size}px` } as CSSProperties}>{n}</span>
}

/** A side's token: the Fellowship's eight-point star on pale blue, Sauron's eye on ember; `none` before sides are drawn. */
export function SideToken({ side, size = 26, style }: { side: Side | 'none'; size?: number; style?: CSSProperties }) {
  const cls = side === 'fellowship' ? 'fel' : side === 'sauron' ? 'sau' : 'none'
  return (
    <span className={`tk ${cls}`} style={{ width: size, height: size, ...style }}
      role="img" aria-label={side === 'fellowship' ? 'Fellowship' : side === 'sauron' ? 'Sauron' : 'Side not drawn yet'}>
      {side !== 'none' && <Mark name={side === 'fellowship' ? 'parts/sideFellowship' : 'parts/sideSauron'} size={size * 0.55} />}
    </span>
  )
}

/** A brazier: lit amber (yours), lit red (theirs) or unlit, with its mark under it (E1). */
export function Brazier({ lit, mark, style, scale }: { lit: 'you' | 'them' | null; mark?: MarkName; style?: CSSProperties; scale?: number }) {
  const cls = lit === 'you' ? 'y' : lit === 'them' ? 'o' : ''
  return (
    <div className={`bowl ${cls}`} style={{ ...(scale ? { transform: `scale(${scale})` } : {}), ...style }}>
      {lit && <b />}
      <i />
      {mark && <em><Mark name={mark} size={12} color={lit === 'you' ? AMBER : lit === 'them' ? EMBER : UNLIT} /></em>}
    </div>
  )
}

// The sky's eleven stars (spec B: 2 px at 60 %, 3 px at 90 %; never twinkle)
const STARS: [number, number, number?][] = [[30, 64], [110, 90, 3], [300, 70], [350, 120], [200, 80], [250, 140], [60, 150], [160, 58, 3], [226, 104], [88, 120], [330, 90, 3]]
export function Stars({ dy = 0 }: { dy?: number }) {
  return <>{STARS.map(([x, y, s = 2], i) => (
    <span key={i} className="star" style={{ left: x, top: y + dy, width: s, height: s, opacity: s > 2 ? 0.9 : 0.6 }} />
  ))}</>
}

export const SKILL_MARK: Record<Skill, MarkName> = {
  ruse: 'skills/ruse', strength: 'skills/strength', courage: 'skills/courage', knowledge: 'skills/knowledge', leadership: 'skills/leadership',
}
export const RACE_MARK: Record<Race | 'eagle', MarkName> = {
  elves: 'races/elves', ents: 'races/ents', hobbits: 'races/hobbits', humans: 'races/humans', dwarves: 'races/dwarves', wizards: 'races/wizards', eagle: 'races/eagle',
}
export const REGION_MARK: Record<Region, MarkName> = {
  lindon: 'banners/lindonShip', arnor: 'banners/arnorWingedCrown', rhovanion: 'banners/rhovanionLeaf', enedwaith: 'banners/enedwaithSwirl',
  rohan: 'banners/rohanHorse', gondor: 'banners/gondorWhiteTree', mordor: 'banners/mordorEye',
}
