// /#/tutorials/<game>[/<part>]: finds the part in the registry, loads the game's kit, and runs it in the shared host.
// An unknown game or part goes back to the list.
import { useEffect, useState } from 'react'
import { parseTutorialHash, tutorialFor } from './registry'
import { TutorialHost, toTutorialList } from './TutorialHost'
import type { TutorialKit } from './kit'

export default function TutorialRoute() {
  const [where] = useState(() => parseTutorialHash(window.location.hash))
  const entry = where ? tutorialFor(where.id) : undefined
  const part = entry && where ? entry.parts[where.part - 1] : undefined
  const [kit, setKit] = useState<TutorialKit<unknown> | null>(null)
  useEffect(() => {
    if (!entry || !part) { toTutorialList(); return }
    let live = true
    void entry.kit().then(m => { if (live) setKit(m.default) })
    return () => { live = false }
  }, [entry, part])
  if (!entry || !part || !kit) return null
  return <TutorialHost key={part.def.game} def={part.def} rules={entry.rules} kit={kit} />
}
