// The DC Deck-Building Game's tutorial at /#/tutorials/dc (part two: /#/tutorials/dc/2): the real game screen on a
// local table (as the DC motion lab's), the base set and then Justice League Dark, with the guide over it. Nothing is
// written to Firebase; where it was left is kept on this phone (tutorial/progress.ts).
import { useMemo, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { normalizeDc } from '../utils/dcLogic'
import { DcGameScreen } from './DcGameScreen'
import { DcAudio } from '../components/dc/DcAudio'
import { dcBed, dcFlavour } from '../audio/derive/dcCues'
import { DcEndScreen } from './DcEndScreen'
import { applyPaths } from './labPaths'
import { useFrame } from '../components/lotr/frame'
import { DcGuidePanel } from '../components/dc/GuidePanel'
import { color, night } from '../components/dc/tokens'
import { Guide } from '../tutorial/Guide'
import { useTutorial } from '../tutorial/useTutorial'
import { DC_ME, DC_TUTORIAL, dcMine, dcPriya } from '../tutorial/dc'
import { DC_TUTORIAL_2 } from '../tutorial/dc2'

type GameHook = ReturnType<typeof useGame>

const toList = () => { window.location.hash = '#/tutorials' }

export default function DcTutorial() {
  const [def] = useState(() => (window.location.hash.startsWith('#/tutorials/dc/2') ? DC_TUTORIAL_2 : DC_TUTORIAL))
  const F = useFrame()
  const t = useTutorial({ def, bot: dcPriya, freeBot: dcPriya, myMove: dcMine })
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const steps = def.steps
  const step = steps[t.k]
  const { st, apply, stRef } = t
  const game = useMemo(() => ({
    dcGameState: st, myPlayerId: DC_ME, dcAmHost: true, isSoloMode: false,
    // the screen saves a move as a patch: rebuilt here into the table it makes, and offered to the tutorial
    updateRoomPaths: async (paths: Record<string, unknown>) => { apply(applyPaths(stRef.current, paths, normalizeDc)) },
    leaveGame: async () => toList(), closeRoom: async () => toList(),
  }) as unknown as GameHook, [st, apply, stRef])
  const aims = useMemo(() => step.aim?.(st) ?? null, [step, st])
  const mode = step.go === 'move' ? (aims ? 'hole' : 'open') : 'block'
  const isNight = st.set === 'jld'
  return (
    <div ref={setRoot} style={{ position: 'relative', height: 'var(--pg-app-h)', overflow: 'hidden' }}>
      <DcAudio bed={dcBed(st)} flavour={dcFlavour(st)} />
      {st.phase === 'ended'
        ? <DcEndScreen key={t.round} game={game} />
        : <DcGameScreen key={t.round} game={game} lab={{ monitor: false }} onSettled={t.onSettled} />}
      {t.showGuide && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 200, pointerEvents: 'none' }}>
          <Guide root={root} aims={aims} mode={mode} ring={isNight ? night.mystic : color.gold} onBlocked={t.nudge} aimKey={step.id} rest={step.place}
            panel={(place, aim) => (
              <DcGuidePanel W={F.W} safeTop={F.st} safeBottom={F.sb} night={isNight} place={place} slim={mode === 'open'} k={t.k} n={steps.length}
                title={step.title} text={aim?.text ?? step.text}
                hint={step.go === 'move' ? aim?.hint ?? step.hint : step.go === 'watch' ? 'Priya is about to play.' : undefined}
                onNext={step.go === 'next' ? t.next : undefined} onBack={t.back} onExit={toList} nudges={t.nudges}
                end={step.go === 'end' ? { onPlayOn: st.phase === 'ended' ? undefined : t.playOn, onRestart: t.restart, onDone: () => { t.next(); toList() } } : undefined} />
            )} />
        </div>
      )}
    </div>
  )
}
