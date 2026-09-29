// GameThemeProvider: every design component reads the current lamp from here.
// Hub screens use HOUSE_LAMP (no flavor); in-room screens pass the game's GameFlavor.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { HOUSE_LAMP, CLOCKTOWER, skyFor } from './tokens'
import type { Lamp, SkyPhase } from './tokens'
import type { GameFlavor, CardBackId, EmblemId } from './games'
import { hexA } from './utils'

interface GameTheme {
  lamp: Lamp
  flavor: GameFlavor | null
  lightsDown: boolean
  /** Card back for hidden things; the hub (no flavor) borrows Clocktower's lattice. */
  cardBack: CardBackId
  emblem: EmblemId | 'logo'
  /** Clocktower (CV3) only: which sky to paint. Unset everywhere else, and in Clocktower until App passes it. */
  skyPhase?: ThemeSkyPhase
}

export type ThemeSkyPhase = SkyPhase | 'reveal' | 'vote'

const HOUSE_THEME: GameTheme = { lamp: HOUSE_LAMP, flavor: null, lightsDown: false, cardBack: 'lattice', emblem: 'logo' }

const GameThemeContext = createContext<GameTheme>(HOUSE_THEME)

export function GameThemeProvider({
  flavor, lightsDown = false, skyPhase, children,
}: {
  flavor?: GameFlavor | null
  lightsDown?: boolean
  skyPhase?: ThemeSkyPhase
  children: ReactNode
}) {
  const value = useMemo<GameTheme>(() => flavor
    ? { lamp: flavor.lamp, flavor, lightsDown, cardBack: flavor.cardBack, emblem: flavor.emblem, skyPhase }
    : { ...HOUSE_THEME, lightsDown },
  [flavor, lightsDown, skyPhase])
  const { lamp } = value
  // The lamp as CSS variables, so screens that haven't been rebuilt yet can paint their own
  // roots with `var(--pg-table)` etc. `display: contents` keeps this wrapper out of layout.
  const vars = {
    '--pg-table': lightsDown ? lamp.night : lamp.table,
    '--pg-day-table': lamp.table,
    '--pg-night': lamp.night,
    '--pg-raised': lightsDown ? lamp.nightRaised : lamp.raised,
    '--pg-deep': lamp.deep,
    '--pg-accent': lamp.accent,
    '--pg-hud': lightsDown ? lamp.night : lamp.hud,
    '--pg-pool': lamp.pool,
    '--pg-pool-night': lamp.nightPool,
    '--pg-wood': lamp.wood,
    '--pg-wood-night': lamp.wood,
    '--pg-you': lamp.you,
    '--pg-you-edge': lamp.youEdge,
    '--pg-on-you': lamp.onYou,
    '--pg-foil': lamp.foil,
    // The foil band crossing a lifted card: the lamp's foil at 55% (Clocktower: brass, from motion.css)
    '--pg-foil-band': hexA(lamp.foil, 0.55),
  } as Record<string, string>
  // Clocktower's sky (HANDOFF_A §10): the table variables follow the sky's base colour, and the
  // raised / HUD / pool / wood surfaces switch to CV3's. Only once App passes a skyPhase (step 5).
  if (flavor?.id === 'botc' && skyPhase) {
    const base = skyFor(skyPhase).base
    vars['--pg-sky-base'] = base
    vars['--pg-table'] = base
    vars['--pg-raised'] = CLOCKTOWER.raised
    vars['--pg-hud'] = CLOCKTOWER.hud
    vars['--pg-pool'] = CLOCKTOWER.pool
    vars['--pg-pool-night'] = CLOCKTOWER.poolNight
    vars['--pg-wood'] = CLOCKTOWER.wood
    vars['--pg-wood-night'] = CLOCKTOWER.woodNight
    vars['--pg-you-edge'] = lamp.youEdge
    vars['--pg-foil-band'] = 'rgba(194, 163, 94, .55)'
  }
  return (
    <GameThemeContext.Provider value={value}>
      <div style={{ display: 'contents', ...(vars as React.CSSProperties) }}>
        {flavor?.id === 'botc' && skyPhase && <ClocktowerSky phase={skyPhase} />}
        {children}
      </div>
    </GameThemeContext.Provider>
  )
}

export function useGameTheme(): GameTheme {
  return useContext(GameThemeContext)
}

/** The table colour for the current lighting. */
export function useTable(): string {
  const { lamp, lightsDown, flavor, skyPhase } = useGameTheme()
  if (flavor?.id === 'botc' && skyPhase) return skyFor(skyPhase).base
  return lightsDown ? lamp.night : lamp.table
}

// ── Clocktower (CV3) sky ─────────────────────────────────────────────────────
// HANDOFF_A §10: the sky lives here, above the per-phase screens, so a phase change cross-fades even
// when App swaps NightScreen for DayScreen. The new layer fades in over the old one (.pg-sky-in), then
// the old one is dropped. Stars come out once at nightfall and fade out at dawn.

const SKY_CLASS: Record<SkyPhase, string> = {
  lobby: 'sky', day: 'day', night: 'night', dawn: 'dawn', execution: 'exec', resultGood: 'good', resultEvil: 'evil',
}
const toSky = (p: ThemeSkyPhase): SkyPhase => p === 'reveal' ? 'lobby' : p === 'vote' ? 'day' : p

function ClocktowerSky({ phase }: { phase: ThemeSkyPhase }) {
  const sky = toSky(phase)
  const [layers, setLayers] = useState<{ key: number; sky: SkyPhase; fresh: boolean }[]>(() => [{ key: 0, sky, fresh: false }])
  const [stars, setStars] = useState<'in' | 'out' | 'on' | null>(sky === 'night' ? 'on' : null)
  const next = useRef(1)
  const prev = useRef(sky)

  useEffect(() => {
    if (prev.current === sky) return
    const was = prev.current
    prev.current = sky
    const key = next.current++
    setLayers(ls => [...ls.slice(-1), { key, sky, fresh: true }])
    const t = window.setTimeout(() => setLayers(ls => ls.filter(l => l.key === key)), 1300)
    if (sky === 'night') setStars('in')
    else if (was === 'night') setStars('out')
    else setStars(null)
    return () => window.clearTimeout(t)
  }, [sky])

  return (
    <div className="pg-sky" aria-hidden style={{ position: 'fixed', zIndex: 0 }}>
      {layers.map(l => (
        <div key={l.key} className={`pg-sky-layer pg-sky--${SKY_CLASS[l.sky]}${l.fresh ? ' pg-sky-in' : ''}`} />
      ))}
      {stars && (
        <div className={`pg-stars${stars === 'in' ? ' pg-stars-in' : stars === 'out' ? ' pg-stars-out' : ''}`}
          onAnimationEnd={() => { if (stars === 'out') setStars(null) }} />
      )}
    </div>
  )
}
