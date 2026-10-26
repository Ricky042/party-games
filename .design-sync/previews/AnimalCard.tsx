import { AnimalCard, GameThemeProvider, getGame, harmonies } from 'party-games-ds'

// Animal cards: large to read, in the row of five, held with cubes left, a habitat ready (ring).
const lamp = getGame('harmonies')!.lamp
const Table = ({ children }: { children: React.ReactNode }) => (
  <GameThemeProvider flavor={getGame('harmonies')}>
    <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-end' }}>{children}</div>
  </GameThemeProvider>
)
const row = harmonies.situation('animals').row.map(id => (id ? harmonies.cardById[id] : null)).filter(Boolean)
export const Large = () => <Table><AnimalCard card={harmonies.animals[0]} size="large" /></Table>
export const TheRow = () => <Table>{row.map(c => <AnimalCard key={c!.id} card={c!} size="mini" />)}</Table>
export const Held = () => {
  const st = harmonies.situation('animals')
  const me = st.players[harmonies.you]
  return <Table>{me.cards.filter(h => harmonies.cardById[h.cardId]).map(h => (
    <AnimalCard key={h.cardId} card={harmonies.cardById[h.cardId]} size="held" cubesLeft={h.cubesLeft}
      ring={harmonies.habitatMatches(st.side, me.board, harmonies.cardById[h.cardId]).length ? 'match' : undefined} />
  ))}</Table>
}
export const Compact = () => <Table>{row.slice(0, 5).map(c => <AnimalCard key={c!.id} card={c!} size="compact" />)}</Table>
