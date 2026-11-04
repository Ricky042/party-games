// Duel for Middle-earth's tutorial at /#/tutorials/lotr (part two: /#/tutorials/lotr/2): the real game screen on a
// local table (as the lab's), with the guide over it. Nothing is written to Firebase; where it was left is kept on
// this phone (tutorial/progress.ts).
import { useMemo, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { LotrState } from '../types/lotr'
import { normalizeLotr } from '../utils/lotrLogic'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { LotrGameScreen } from './LotrGameScreen'
import { applyPaths } from './labPaths'
import { randomStep, seeded } from './lotrLabScenarios'
import { useFrame } from '../components/lotr/frame'
import { AMB } from '../components/lotr/Card'
import { GuidePanel } from '../components/lotr/GuidePanel'
import { Guide } from '../tutorial/Guide'
import { useTutorial } from '../tutorial/useTutorial'
import { LOTR_TUTORIAL, TUT_ME, TUT_THEM, priyaMove } from '../tutorial/lotr'
import { LOTR_TUTORIAL_2 } from '../tutorial/lotr2'

type GameHook = ReturnType<typeof useGame>

const toList = () => { window.location.hash = '#/tutorials' }
const freeRng = seeded(29)
/** after the tutorial: Priya plays on by herself, as the lab's other seat does */
const freeBot = (st: LotrState) => {
  if (st.phase !== 'playing') return null
  const s = st.steps[0]
  return (s ? s.by === TUT_THEM : st.turn === TUT_THEM) ? randomStep(st, freeRng) : null
}
const myMove = (st: LotrState) => st.turn === TUT_ME && !st.steps.length

export default function LotrTutorial() {
  const [def] = useState(() => (window.location.hash.startsWith('#/tutorials/lotr/2') ? LOTR_TUTORIAL_2 : LOTR_TUTORIAL))
  const F = useFrame()
  const t = useTutorial({ def, bot: priyaMove, freeBot, myMove })
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const steps = def.steps
  const step = steps[t.k]
  const { st, apply, stRef } = t
  const game = useMemo(() => ({
    lotrGameState: st, myPlayerId: TUT_ME, lotrAmHost: true, isSoloMode: false,
    // the screen saves a move as a patch: rebuilt here into the table it makes, and offered to the tutorial
    updateRoomPaths: async (paths: Record<string, unknown>) => { apply(applyPaths(stRef.current, paths, normalizeLotr)) },
    leaveGame: async () => toList(), closeRoom: async () => toList(),
  }) as unknown as GameHook, [st, apply, stRef])
  const aims = useMemo(() => step.aim?.(st) ?? null, [step, st])
  const mode = step.go === 'move' ? (aims ? 'hole' : 'open') : 'block'
  return (
    <GameThemeProvider flavor={getGame('lotr') ?? null}>
      <div className="lotr" ref={setRoot}>
        <LotrGameScreen key={t.round} game={game} onSettled={t.onSettled} />
        {t.showGuide && (
          <div className="v2" style={{ background: 'transparent', pointerEvents: 'none', zIndex: 80 }}>
            <Guide root={root} aims={aims} mode={mode} ring={AMB} onBlocked={t.nudge} aimKey={step.id} rest={step.place}
              panel={(place, aim) => (
                <GuidePanel F={F} place={place} slim={mode === 'open'} k={t.k} n={steps.length} title={step.title} text={aim?.text ?? step.text}
                  hint={step.go === 'move' ? aim?.hint ?? step.hint : step.go === 'watch' ? 'Priya is about to move.' : undefined} onNext={step.go === 'next' ? t.next : undefined} onBack={t.back}
                  onExit={toList} nudges={t.nudges}
                  end={step.go === 'end' ? { onPlayOn: st.phase === 'ended' ? undefined : t.playOn, onRestart: t.restart, onDone: () => { t.next(); toList() } } : undefined} />
              )} />
          </div>
        )}
      </div>
    </GameThemeProvider>
  )
}
