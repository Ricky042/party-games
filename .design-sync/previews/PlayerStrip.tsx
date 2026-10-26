import { PlayerStrip, GameThemeProvider, getGame, harmonies } from 'party-games-ds'

// The players across the top, from real games: who's playing, the bot, the running scores; the last round.
const lamp = getGame('harmonies')!.lamp
function Strip({ id, scores }: { id: string; scores: boolean }) {
  const st = harmonies.situation(id)
  return (
    <GameThemeProvider flavor={getGame('harmonies')}>
      <div style={{ background: lamp.table, width: 375, padding: '8px 0' }}><PlayerStrip seats={harmonies.seats(st, harmonies.you, { scores })} scores={scores} onOpen={() => {}} /></div>
    </GameThemeProvider>
  )
}
export const WithScores = () => <Strip id="watching" scores />
export const ScoresHidden = () => <Strip id="placing" scores={false} />
export const TheLastRound = () => <Strip id="lastRound" scores />
