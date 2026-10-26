import { MoreGamesScene, IconButton, GameThemeProvider, moreGames, isCompact, tabletop, type, colors } from 'party-games-ds'

const noop = () => {}
const chip = (label: string, on: boolean) => (
  <span key={label} style={{ height: 36, minWidth: 40, padding: '0 10px', borderRadius: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: on ? colors.chalk : tabletop.wall, color: on ? colors.ink : colors.chalk, boxShadow: on ? undefined : 'inset 0 0 0 1px rgba(243,240,231,.18)', ...type.label }}>{label}</span>
)

export const MoreGames = () => (
  <GameThemeProvider>
    <div style={{ width: 375, height: 812, overflow: 'hidden', position: 'relative' }}>
      <MoreGamesScene games={moreGames()} width={375} height={812} safeTop={0} safeBottom={0} compact={isCompact(812, 0, 0)} onPick={noop}
        header={<><IconButton icon="back" label="Back" /><h1 style={{ ...type.heading, color: colors.chalk, margin: 0 }}>More games</h1></>}
        filter={<>
          <div style={{ ...type.label, color: colors.smoke, marginBottom: 4 }}>How many of you?</div>
          <div style={{ display: 'flex', gap: 3 }}>{['Any', '2', '3', '4', '5', '6', '7', '8'].map((f, i) => chip(f, i === 0))}</div>
        </>}
        hint={<p style={{ ...type.small, color: colors.smoke, margin: 0 }}>Tap a box to host a game</p>} />
    </div>
  </GameThemeProvider>
)
