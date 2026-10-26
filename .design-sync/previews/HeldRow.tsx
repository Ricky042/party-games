import { HeldRow, GameThemeProvider, getGame, harmonies } from 'party-games-ds'

// Your held cards, as HarmoniesGameScreen builds them: cubes left, a ring when a habitat is ready, the finished pile.
const lamp = getGame('harmonies')!.lamp
function Row({ id }: { id: string }) {
  const st = harmonies.situation(id)
  const me = st.players[harmonies.you]
  const held = me.cards.map(h => {
    const card = harmonies.cardById[h.cardId]
    return { card, cubesLeft: h.cubesLeft, match: !!card && h.cubesLeft > 0 && harmonies.habitatMatches(st.side, me.board, card).length > 0 }
  }).filter(h => h.card)
  const spirit = me.spiritId ? harmonies.spiritById[me.spiritId] : undefined
  return (
    <GameThemeProvider flavor={getGame('harmonies')}>
      <div style={{ background: lamp.table, width: 375, padding: '12px 16px', boxSizing: 'border-box' }}>
        <HeldRow held={held} finished={me.finished.map(cid => harmonies.cardById[cid]).filter(Boolean)} spirit={spirit} onOpen={() => {}} />
      </div>
    </GameThemeProvider>
  )
}
export const MidGame = () => <Row id="animals" />
export const WithASpirit = () => <Row id="sideB" />
