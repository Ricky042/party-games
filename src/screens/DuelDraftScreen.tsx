import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { Wonder } from '../types/duel'
import { DraftView } from '../components/duel/Views'
import { WonderReadPanel } from '../components/duel/Lift'
import { WONDERS } from '../data/duelCards'
import { duelPatch, opponentOf, pickWonder } from '../utils/duelLogic'
import { DuelMenu } from './DuelMenu'

type GameHook = ReturnType<typeof useGame>

/**
 * 7 Wonders Duel's Wonder draft (HANDOFF_SEVENWONDERS.md §4 D1–D4, §9 step 5). Four Wonders face up; round 1 goes
 * you, them twice, you (the last is taken without choosing), round 2 the other way round. Choosing two selects both
 * before the button takes them, in one write. The last pick of round 2 deals Age I.
 */
export function DuelDraftScreen({ game }: { game: GameHook }) {
  const { duelGameState: gs, myPlayerId, updateRoomPaths } = game
  const [picked, setPicked] = useState<string[]>([])
  const [menu, setMenu] = useState(false)
  const [busy, setBusy] = useState(false)
  // a Wonder read in full (the "i" on a plaque, or a taken one)
  const [reading, setReading] = useState<string | null>(null)
  if (!gs?.draft) return null
  const d = gs.draft
  const themId = opponentOf(gs, myPlayerId)
  const them = gs.players[themId]
  const me = gs.players[myPlayerId]
  const wondersOf = (ids: { wonderId: string }[]) => ids.map(w => WONDERS[w.wonderId]).filter(Boolean) as Wonder[]
  const yourPick = d.picker === myPlayerId
  const pick = (d.round - 1) * 3 + (4 - d.offer.length)
  const choosing = picked.filter(id => d.offer.includes(id))

  function toggle(id: string) {
    setPicked(prev => prev.includes(id) ? prev.filter(x => x !== id)
      : d.picksLeft === 2 ? [...prev.filter(x => d.offer.includes(x)), id].slice(-2) : [id])
  }

  async function take() {
    if (!gs || busy) return
    let next = gs
    for (const id of choosing) {
      const after = pickWonder(next, myPlayerId, id, Math.random)
      if (!after) return
      next = after
    }
    setBusy(true)
    try { await updateRoomPaths(duelPatch(gs, next)); setPicked([]) } finally { setBusy(false) }
  }

  return (
    <>
      <DraftView
        round={d.round} pick={pick} offer={d.offer.map(id => WONDERS[id]).filter(Boolean)} picked={choosing}
        yours={wondersOf(me?.wonders ?? [])} theirs={wondersOf(them?.wonders ?? [])} theirName={them?.name ?? 'They'}
        yourPick={yourPick} picks={d.picksLeft} code={gs.roomCode}
        onPick={toggle} onTake={take} onMenu={() => setMenu(true)} onRead={setReading} theirAway={them?.connected === false}
      >
        {reading && WONDERS[reading] && <WonderReadPanel wonder={WONDERS[reading]} theirName={them?.name}
          owner={me?.wonders.some(w => w.wonderId === reading) ? 'Yours' : them?.wonders.some(w => w.wonderId === reading) ? `${them.name}’s` : undefined}
          onClose={() => setReading(null)} />}
      </DraftView>
      <DuelMenu game={game} open={menu} setOpen={setMenu} />
    </>
  )
}

