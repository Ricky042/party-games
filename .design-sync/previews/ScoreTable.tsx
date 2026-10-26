import { useMemo } from 'react'
import { ScoreTable, GameThemeProvider, getGame, harmonies } from 'party-games-ds'

// The count at the end, as HarmoniesEndScreen builds it from a real game: every category, every player. (The game
// is played out when the card renders, not when the script loads: half a second of play would hold up the page.)
const lamp = getGame('harmonies')!.lamp
function Count({ counting }: { counting?: number }) {
  const { st, columns, categories } = useMemo(() => {
    const st = harmonies.situation('ended')
    const columns = harmonies.seats(st, harmonies.you, { scores: true }).map(seat => {
      const sc = harmonies.scorePlayer(st, seat.id)
      return { seat, scores: sc.scores, total: sc.total }
    })
    return { st, columns, categories: harmonies.categories(st) }
  }, [])
  return (
    <GameThemeProvider flavor={getGame('harmonies')}>
      <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box' }}>
        <ScoreTable side={st.side} columns={columns} categories={categories} shown={counting ?? categories.length} counting={counting} />
      </div>
    </GameThemeProvider>
  )
}
export const AllCounted = () => <Count />
export const CountingUp = () => <Count counting={3} />
