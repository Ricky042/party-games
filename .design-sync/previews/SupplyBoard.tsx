import { SupplyBoard, GameThemeProvider, getGame, harmonies } from 'party-games-ds'

// The central board: five dishes of three tokens and the bag, from a real game; then with Sam's dish taken.
const lamp = getGame('harmonies')!.lamp
function Supply({ id }: { id: string }) {
  const st = harmonies.situation(id)
  return (
    <GameThemeProvider flavor={getGame('harmonies')}>
      <div style={{ background: lamp.table, width: 375, padding: '12px 0' }}>
        <SupplyBoard supply={st.supply} bagCount={st.bagCount} width={375} taken={st.hand?.spot ?? undefined} onTake={() => {}} />
      </div>
    </GameThemeProvider>
  )
}
export const ChooseADish = () => <Supply id="firstTurn" />
export const DishTaken = () => <Supply id="placing" />
