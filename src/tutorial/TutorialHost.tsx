// One host for every game's tutorial: the engine (useTutorial), the fake `game` the screen reads, where the guide
// points and how it lets taps through, and the end's buttons. A game brings its rules (registry.ts) and its kit
// (the screen, the layer, the panel). Nothing is written to Firebase. docs/tutorials.md.

import { useMemo, useState } from 'react'
import { Guide } from './Guide'
import { useTutorial } from './useTutorial'
import { applyPaths } from '../screens/labPaths'
import type { TutorialDef, TutorialRules } from './types'
import type { TutorialKit } from './kit'

export const toTutorialList = () => { window.location.hash = '#/tutorials' }

export function TutorialHost<S>({ def, rules, kit }: { def: TutorialDef<S>; rules: TutorialRules<S>; kit: TutorialKit<S> }) {
  const t = useTutorial({ def, bot: rules.bot, freeBot: rules.freeBot, myMove: rules.myMove })
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const steps = def.steps
  const step = steps[t.k]
  const { st, apply, stRef } = t
  // the screen saves a move as a patch: rebuilt here into the table it makes, and offered to the tutorial
  const game = useMemo(
    () => kit.fakeGame(st, paths => { apply(applyPaths(stRef.current as object, paths, rules.normalize as (raw: unknown) => object) as S) }, toTutorialList),
    [st, apply, stRef, kit, rules],
  )
  const aims = useMemo(() => step.aim?.(st) ?? null, [step, st])
  const mode = step.go === 'move' ? (aims ? 'hole' : 'open') : 'block'
  const { Panel, Table } = kit
  const guide = t.showGuide
    ? (
      <Guide root={root} aims={aims} mode={mode} ring={kit.ring(st)} onBlocked={t.nudge} aimKey={step.id} rest={step.place}
        panel={(place, aim) => (
          <Panel st={st} place={place} slim={mode === 'open'} k={t.k} n={steps.length} title={step.title} text={aim?.text ?? step.text}
            hint={step.go === 'move' ? aim?.hint ?? step.hint : step.go === 'watch' ? rules.watchHint : undefined}
            onNext={step.go === 'next' ? t.next : undefined} onBack={t.back} onExit={toTutorialList} nudges={t.nudges}
            end={step.go === 'end' ? { onPlayOn: rules.ended(st) ? undefined : t.playOn, onRestart: t.restart, onDone: () => { t.next(); toTutorialList() } } : undefined} />
        )} />
    )
    : null
  return <Table st={st} game={game} round={t.round} onSettled={t.onSettled} setRoot={setRoot} guide={guide} />
}
