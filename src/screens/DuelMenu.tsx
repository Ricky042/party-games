import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { MenuPanel, RulesPanel, SoundPanel } from '../components/duel/Views'

type GameHook = ReturnType<typeof useGame>

/**
 * 7 Wonders Duel's menu once the game has begun (the draft and the table): How to play and Leave the room. Leaving
 * mid-game keeps the seat (the room code or Home's Rejoin brings you back), so it's always "leave", even for the host.
 * `open` / `setOpen` come from the screen, whose bar has the menu button.
 */
export function DuelMenu({ game, open, setOpen }: { game: GameHook; open: boolean; setOpen: (v: boolean) => void }) {
  const [rules, setRules] = useState(false)
  const [sound, setSound] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const code = game.duelGameState?.roomCode ?? ''
  return (
    <>
      {open && <MenuPanel code={code} onClose={() => setOpen(false)}
        onRules={() => { setOpen(false); setRules(true) }} onSound={() => { setOpen(false); setSound(true) }} onLeave={() => { setOpen(false); setLeaving(true) }} />}
      {sound && <SoundPanel onClose={() => setSound(false)} />}
      {rules && <RulesPanel onClose={() => setRules(false)} />}
      {leaving && (
        <ConfirmRoomExit kind="leave" onCancel={() => setLeaving(false)}
          onConfirm={async () => { setLeaving(false); await game.leaveGame() }} />
      )}
    </>
  )
}
