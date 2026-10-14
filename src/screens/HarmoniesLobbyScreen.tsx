import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { BoardSide, BotLevel } from '../types/harmonies'
import { startHarmonies, harmoniesPatch, buildHarmoniesBot, bagSizeFor, HARMONIES_MAX_PLAYERS } from '../utils/harmoniesLogic'
import { ConfirmRoomExit } from '../components/shared'
import { LobbyLayout, SettingsStrip, Segmented, Sheet, DangerButton } from '../design/components'
import { C, T } from '../design/tokens'
import { initialsFor } from '../design/utils'
import { HarmoniesLobbyScene } from '../components/harmonies/Lobby'
import type { LobbySeat } from '../components/harmonies/Lobby'
import { HowToPlay } from '../components/harmonies/Help'
import { BOT_NAMES } from '../components/harmonies/art'

type GameHook = ReturnType<typeof useGame>

/**
 * Harmonies' lobby (HANDOFF_HARMONIES §4): the open game box, with the room code on the insert and board
 * slots as the seats. One to six seats (five and six since #127): the host taps an empty slot to add a bot, or a bot to change its level or
 * remove it.
 */
export function HarmoniesLobbyScreen({ game }: { game: GameHook }) {
  const { harmoniesGameState: st, harmoniesAmHost: amHost, myPlayerId, updateRoomPaths, leaveGame, closeRoom } = game
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [sheet, setSheet] = useState<'settings' | 'rules' | null>(null)
  const [botSheet, setBotSheet] = useState<string | null>(null)   // the bot whose sheet is open
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!st) return null
  const ordered = st.seatOrder.filter(id => st.players[id])
  const host = Object.values(st.players).find(p => p.isHost)
  const initials = initialsFor(ordered.map(id => st.players[id].name))
  const seats: LobbySeat[] = Array.from({ length: HARMONIES_MAX_PLAYERS }, (_, i) => {
    const id = ordered[i]
    if (!id) return { id: `open-${i}`, name: '', initials: '', empty: true }
    const p = st.players[id]
    return {
      id, name: p.name, initials: initials[i] ?? p.name.charAt(0), you: id === myPlayerId,
      ...(p.bot ? { bot: p.bot } : { away: p.connected === false }),
    }
  })
  const bot = botSheet ? st.players[botSheet] : null

  function tapSeat(index: number) {
    if (!st || !amHost) return
    const id = ordered[index]
    if (!id) {
      // an empty slot: a new bot sits down (the first name not in use), at medium
      const used = new Set(Object.values(st.players).map(p => p.name))
      const name = BOT_NAMES.find(n => !used.has(n)) ?? `Bot ${ordered.length}`
      const botId = `bot${Date.now().toString(36)}`
      updateRoomPaths({ [`players/${botId}`]: buildHarmoniesBot(botId, name, 'medium', ordered.length), seatOrder: [...ordered, botId] })
    } else if (st.players[id].bot) {
      setBotSheet(id)
    }
  }

  function removeBot(id: string) {
    if (!st) return
    setBotSheet(null)
    updateRoomPaths({ [`players/${id}`]: null, seatOrder: ordered.filter(x => x !== id) })
  }
  const summary = `Side ${st.side} · ${st.side === 'A' ? 'rivers' : 'islands'} · Spirits ${st.spirits ? 'on' : 'off'} · Scores ${st.runningScores ? 'shown' : 'hidden'}`

  async function handleStart() {
    if (!st || starting) return
    setStarting(true)
    setError(null)
    try {
      const next = startHarmonies(st)
      if (!next) throw new Error('Couldn’t start the game. Check everyone’s still here and try again.')
      await updateRoomPaths(harmoniesPatch(st, next))
    } catch (e) {
      setError((e as Error).message)
    } finally { setStarting(false) }
  }

  return (
    <>
      <LobbyLayout
        code={st.roomCode}
        joined={ordered.length}
        rangeText="1 to 6 players"
        isHost={amHost}
        hostName={host?.name}
        onExit={() => setConfirming(amHost ? 'close' : 'leave')}
        scene={
          <HarmoniesLobbyScene code={st.roomCode} joined={ordered.length} note={amHost ? 'You’re the host.' : undefined}
            seats={seats} side={st.side} isHost={amHost} onSeat={amHost ? tapSeat : undefined} bagCount={bagSizeFor(ordered.length)} />
        }
        strip={<SettingsStrip summary={summary} onOpen={amHost ? () => setSheet('settings') : undefined} extra={{ label: 'Rules', onClick: () => setSheet('rules') }} />}
        start={{
          label: starting ? 'Starting…' : ordered.length === 1 ? 'Play alone' : 'Start game',
          onClick: handleStart,
          disabled: starting,
        }}
        error={error}
      />

      {sheet === 'settings' && (
        <Sheet title="Game settings" onClose={() => setSheet(null)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 8 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <Segmented<BoardSide> label="Board side (everyone)" value={st.side}
                options={[{ value: 'A', label: 'A · rivers' }, { value: 'B', label: 'B · islands' }]}
                onChange={side => updateRoomPaths({ side })} />
              <p style={{ ...T.small, color: C.smoke, margin: 0 }}>
                {st.side === 'A'
                  ? 'Side A: 23 spaces. Water scores for your longest river.'
                  : 'Side B: 25 spaces. Water scores for each island it cuts off.'}
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <Segmented<'off' | 'on'> label="Nature’s Spirits" value={st.spirits ? 'on' : 'off'}
                options={[{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }]}
                onChange={v => updateRoomPaths({ spirits: v === 'on' })} />
              <p style={{ ...T.small, color: C.smoke, margin: 0 }}>
                {st.spirits
                  ? 'Everyone is dealt two spirits and keeps one. It’s held like an animal card with one cube; once that’s on your board, its bonus scores at the end.'
                  : 'Off: no one gets a spirit card this game.'}
              </p>
            </div>
            <Segmented<'shown' | 'hidden'> label="Running scores" value={st.runningScores ? 'shown' : 'hidden'}
              options={[{ value: 'shown', label: 'Shown' }, { value: 'hidden', label: 'Hidden' }]}
              onChange={v => updateRoomPaths({ runningScores: v === 'shown' })} />
          </div>
        </Sheet>
      )}
      {bot && bot.bot && (
        <Sheet title={`${bot.name}, a bot`} onClose={() => setBotSheet(null)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 8 }}>
            <p style={{ ...T.small, color: C.smoke, margin: 0 }}>
              Bots play on your phone (the host’s) and take their turns where everyone can watch.
            </p>
            <Segmented<BotLevel> label="Level" value={bot.bot}
              options={[{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }]}
              onChange={level => updateRoomPaths({ [`players/${bot.id}/bot`]: level })} />
            <DangerButton compact label={`Remove ${bot.name}`} onClick={() => removeBot(bot.id)} />
          </div>
        </Sheet>
      )}
      {sheet === 'rules' && (
        <Sheet title="How to play" onClose={() => setSheet(null)}>
          <HowToPlay side={st.side} />
        </Sheet>
      )}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}
