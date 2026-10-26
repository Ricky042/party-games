import { useMemo } from 'react'
import { AnimalCard, GameThemeProvider, getGame, harmonies } from 'party-games-ds'

// Animal cards: large to read, in the row of five, held with cubes left, a habitat ready (ring). The game is
// played out when a card renders, not when the script loads (half a second of play would hold up the page).
const lamp = getGame('harmonies')!.lamp
const Table = ({ children }: { children: React.ReactNode }) => (
  <GameThemeProvider flavor={getGame('harmonies')}>
    <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-end' }}>{children}</div>
  </GameThemeProvider>
)
const useRow = () => useMemo(() => harmonies.situation('animals').row.map(id => (id ? harmonies.cardById[id] : null)).filter(Boolean), [])
export const Large = () => <Table><AnimalCard card={harmonies.animals[0]} size="large" /></Table>
export const TheRow = () => { const row = useRow(); return <Table>{row.map(c => <AnimalCard key={c!.id} card={c!} size="mini" />)}</Table> }
export const Held = () => {
  const { st, me } = useMemo(() => { const st = harmonies.situation('animals'); return { st, me: st.players[harmonies.you] } }, [])
  return <Table>{me.cards.filter(h => harmonies.cardById[h.cardId]).map(h => (
    <AnimalCard key={h.cardId} card={harmonies.cardById[h.cardId]} size="held" cubesLeft={h.cubesLeft}
      ring={harmonies.habitatMatches(st.side, me.board, harmonies.cardById[h.cardId]).length ? 'match' : undefined} />
  ))}</Table>
}
export const Compact = () => { const row = useRow(); return <Table>{row.slice(0, 5).map(c => <AnimalCard key={c!.id} card={c!} size="compact" />)}</Table> }
