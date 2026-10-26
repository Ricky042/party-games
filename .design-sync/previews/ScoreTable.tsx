import { ScoreTable, GameThemeProvider, getGame, harmonies } from 'party-games-ds'

// The count at the end, as HarmoniesEndScreen builds it from a real game: every category, every player.
const lamp = getGame('harmonies')!.lamp
const st = harmonies.situation('ended')
const columns = harmonies.seats(st, harmonies.you, { scores: true }).map(seat => {
  const sc = harmonies.scorePlayer(st, seat.id)
  return { seat, scores: sc.scores, total: sc.total }
})
const categories = harmonies.categories(st)
export const AllCounted = () => (
  <GameThemeProvider flavor={getGame('harmonies')}>
    <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box' }}><ScoreTable side={st.side} columns={columns} categories={categories} /></div>
  </GameThemeProvider>
)
export const CountingUp = () => (
  <GameThemeProvider flavor={getGame('harmonies')}>
    <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box' }}><ScoreTable side={st.side} columns={columns} categories={categories} shown={3} counting={3} /></div>
  </GameThemeProvider>
)
