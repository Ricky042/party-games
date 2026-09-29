import type { GameState } from '../../types/game'
import { votesNeeded } from '../../data/setup'
import { C, T, CLOCKTOWER, typeFor } from '../../design/tokens'
import { Screen, TopStrip, ActionTray } from '../../design/components'
import { useGameTheme } from '../../design/theme'
import { TownOval } from './TownOval'

/**
 * The execution moment (HANDOFF_A §8, S13, animation #11): played on every phone for about 2.5 s when
 * the day ends with an execution, before nightfall. Derived from state that already exists
 * (executedTodayId); nothing is written.
 */
export function ExecutionMoment({ gs, myPlayerId, executedId }: { gs: GameState; myPlayerId: string; executedId: string }) {
  const { lamp } = useGameTheme()
  const type = typeFor(lamp)
  const name = gs.players[executedId]?.name ?? 'Someone'
  const nom = Object.values(gs.nominations ?? {})
    .filter(n => n.nominatedId === executedId)
    .sort((a, b) => b.votes.length - a.votes.length)[0]
  // Night deaths haven't resolved yet, so the living count at the vote is today's living plus the executed
  const aliveAtVote = Object.values(gs.players).filter(p => p.alive).length + 1
  const needed = votesNeeded(aliveAtVote)
  return (
    <Screen fixedHeight>
      <TopStrip phase={`Day ${gs.dayNumber}`} />
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '8px 16px 0' }}>
        <TownOval
          gs={gs}
          myPlayerId={myPlayerId}
          executingId={executedId}
          center={
            <div className="pg-execute-verdict" style={{ textAlign: 'center', width: 190 }}>
              <div style={{ ...type.title, fontSize: 28, lineHeight: '34px', color: CLOCKTOWER.brass }}>{name} is executed</div>
              {nom && (
                <div style={{ ...T.small, color: C.smoke, marginTop: 6 }}>
                  {nom.votes.length} {nom.votes.length === 1 ? 'vote' : 'votes'}, {needed} needed.
                </div>
              )}
            </div>
          }
        />
      </div>
      <ActionTray safeBottom>
        <p style={{ ...T.small, color: C.smoke, margin: 0, textAlign: 'center' }}>No more nominations today.</p>
      </ActionTray>
    </Screen>
  )
}
