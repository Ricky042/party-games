import { TabletopScene, CodeEntry, Icon, GameThemeProvider, mainGames, homeExtras, codeBoxWidth, isCompact, type, colors } from 'party-games-ds'

// Home, as HomeScreen draws it: the five games on the stack, the others beside it, the place card for a code.
const noop = () => {}
// HomeScreen's HomeCodeError, as drawn there
const CodeError = ({ message }: { message: string }) => (
  <div role="alert" style={{ display: 'flex', gap: 6, alignItems: 'center', minHeight: 36, margin: '0 -6px', padding: '0 6px', borderRadius: 8, background: 'rgba(255,112,98,0.12)', boxSizing: 'border-box' }}>
    <Icon name="alert" size={16} color={colors.evil} strokeWidth={2} />
    <span style={{ ...type.small, color: colors.chalk }}>{message}</span>
  </div>
)
function Home({ height, code = '', error }: { height: number; code?: string; error?: string }) {
  return (
    <GameThemeProvider>
      <div style={{ width: 375, height, overflow: 'hidden', position: 'relative' }}>
        <TabletopScene games={mainGames} extras={homeExtras} width={375} height={height} safeTop={0} safeBottom={0}
          compact={isCompact(height, 0, 0)} codeError={!!error} entrance={false}
          onPick={noop} onSeeAll={noop} onMore={noop} onDevtools={noop}
          placeCard={{
            heading: <h2 style={{ ...type.heading, color: colors.chalk, margin: 0 }}>Got a room code?</h2>,
            code: <CodeEntry value={code} onChange={noop} error={!!error} boxWidth={codeBoxWidth(375)} boxHeight={58} />,
            helper: error
              ? <CodeError message={error} />
              : <p style={{ ...type.small, color: colors.smoke, margin: 0 }}>Your host can read it out.</p>,
          }} />
      </div>
    </GameThemeProvider>
  )
}

export const Home812 = () => <Home height={812} />
export const NoSuchRoom = () => <Home height={812} code="K7QM2W" error="There’s no room K7Q M2W right now. Check the code with your host, then try again." />
