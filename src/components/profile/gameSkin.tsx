// How the You sheet and the leaderboards dress a game: its own lamp, its printed card back and its emblem, so each game
// is recognisable at a glance and the colour carries meaning (which game this is) instead of decoration.
import { useEffect, useState } from 'react'
import { C, DISPLAY, T } from '../../design/tokens'
import type { Lamp } from '../../design/tokens'
import { getGame } from '../../design/games'
import { Icon } from '../../design/icons'
import type { IconName } from '../../design/icons'
import { PrintedCardBack } from '../../design/components/PrintedCardBack'

export const gameName = (key: string) => getGame(key)?.shortName ?? key

/** Display type for a game: Cinzel in Clocktower, Bodoni elsewhere. */
export const displayFor = (lamp: Lamp) => (lamp.display === 'cinzel' ? DISPLAY.cinzel : DISPLAY.bodoni)

/** A game's printed card back with its emblem struck over it: a small identity tile. */
export function GameTile({ game, width, height, radius = 10 }: { game: string; width: number; height: number; radius?: number }) {
  const g = getGame(game)
  if (!g) return <div style={{ width, height, borderRadius: radius, background: C.houseRaised, flex: 'none' }} />
  const badge = Math.round(Math.min(width, height) * 0.4)
  return (
    <div aria-hidden style={{ position: 'relative', width, height, borderRadius: radius, overflow: 'hidden', flex: 'none', background: g.lamp.deep, boxShadow: `0 2px 0 ${g.lamp.wood}` }}>
      <PrintedCardBack id={g.cardBack} lamp={g.lamp} width={width} height={height} />
      <div style={{ position: 'absolute', left: '50%', top: '50%', width: badge + 12, height: badge + 12, transform: 'translate(-50%,-50%)', borderRadius: '50%', background: g.lamp.table, display: 'grid', placeItems: 'center', boxShadow: `0 0 0 1.5px ${g.lamp.accent}` }}>
        <Icon name={g.emblem as IconName} size={badge} color={g.lamp.accent} />
      </div>
    </div>
  )
}

/** A mono numeral, big. */
export const bigNumber = (size: number) => ({ ...T.tally, fontSize: size, lineHeight: `${size + 4}px`, fontWeight: 700 }) as const

/** True once the sheet has been on screen a beat: bars and podiums grow from nothing then (once, not on every render). */
export function useGrown(): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    let reduced = false
    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { /* no matchMedia */ }
    if (reduced) { setOn(true); return }
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)))
    return () => cancelAnimationFrame(id)
  }, [])
  return on
}
