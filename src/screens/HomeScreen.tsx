import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { storeName, sanitizeName } from '../utils/roomCode'
import { GoldCTA, BG_BOTC } from '../components/shared'
import { IssuesPanel } from '../components/IssuesPanel'
import { PokerScreen } from './PokerScreen'
import type { BotcScript } from '../types/game'

type GameHook = ReturnType<typeof useGame>
type GameType = 'botc' | 'fakeArtist' | 'skull' | 'whatOnEarth' | 'spyfall' | 'twoRooms'

function GenreBadge({ label, color }: { label: string; color: string }) {
  return (
    <span
      className="absolute top-3 right-3"
      style={{
        fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase',
        color, padding: '3px 8px', borderRadius: 6,
        background: 'rgba(10,6,20,.55)', border: '1px solid rgba(255,255,255,.1)',
      }}
    >
      {label}
    </span>
  )
}

// PokerCard hidden for now — kept for easy re-enable
// function PokerCard ...

interface GameCardSpec {
  key: string
  gameType?: GameType   // omitted for non-game cards (e.g. Development Tools)
  initialScript?: BotcScript  // pre-selects a BotC script (e.g. Prey) without a separate GameType
  title: string
  subtitle: string
  badge: string
  badgeColor: string
  gradient: string
  glow: string
  iconGradient: string
  iconGlow?: string
  iconFill: string
  titleColor: string
  featured?: boolean   // spans both grid columns, slightly taller, glowing icon
}

const DEV_TOOLS_CARD: GameCardSpec = {
  key: 'devTools', title: 'Development Tools', subtitle: 'Report issues · Solo test mode',
  badge: 'Tools', badgeColor: '#a0a8c0',
  gradient: 'linear-gradient(145deg, #14141c 0%, #1a1a26 55%, #0c0c12 100%)',
  glow: 'radial-gradient(ellipse 80% 80% at 25% 40%, rgba(136,144,192,.22), transparent 65%)',
  iconGradient: 'linear-gradient(145deg, #a0a8c0, #5a6080)',
  iconFill: '#0c0c12', titleColor: '#d4d8e8',
}

// Non-game card that opens the "More Games" sub-view — the home for anything past the main
// lineup. Every game added from now on goes into MORE_GAMES_CARDS, not GAME_CARDS.
const MORE_GAMES_CARD: GameCardSpec = {
  key: 'moreGames', title: 'More Games', subtitle: 'The rest of the catalog',
  badge: 'More', badgeColor: '#c2a8e0',
  gradient: 'linear-gradient(145deg, #1c1428 0%, #140c20 55%, #0b0812 100%)',
  glow: 'radial-gradient(ellipse 80% 80% at 25% 40%, rgba(168,120,220,.26), transparent 65%)',
  iconGradient: 'linear-gradient(145deg, #c2a8e0, #7a58a8)',
  iconFill: '#140c20', titleColor: '#e4d8f0',
}

const GAME_CARDS: GameCardSpec[] = [
  {
    key: 'botc', gameType: 'botc', title: 'Blood on the Clocktower', subtitle: '5–15 players · Social deduction',
    badge: 'Tabletop', badgeColor: '#f0dca0',
    gradient: 'linear-gradient(145deg, #2a0a14 0%, #1c0a2e 55%, #0d0820 100%)',
    glow: 'radial-gradient(ellipse 80% 80% at 25% 40%, rgba(139,26,26,.35), transparent 65%)',
    iconGradient: 'linear-gradient(145deg, #e2c97e, #c9a84c)', iconGlow: 'animate-glow-gold',
    iconFill: '#16101f', titleColor: '#f0dca0', featured: true,
  },
  {
    key: 'fakeArtist', gameType: 'fakeArtist', title: 'A Fake Artist Goes to New York', subtitle: '4–10 players · One imposter',
    badge: 'Drawing', badgeColor: '#9fc3ee',
    gradient: 'linear-gradient(145deg, #0a1628 0%, #0d1c3a 50%, #080c20 100%)',
    glow: 'radial-gradient(ellipse 80% 80% at 25% 40%, rgba(46,125,212,.3), transparent 65%)',
    iconGradient: 'linear-gradient(145deg, #9fc3ee, #4a90d9)',
    iconFill: '#0d1428', titleColor: '#dce9fb',
  },
  {
    key: 'whatOnEarth', gameType: 'whatOnEarth', title: 'What On Earth Are You Talking About?', subtitle: '4–8+ players · Aliens & translators',
    badge: 'Party', badgeColor: '#7ee0a8',
    gradient: 'linear-gradient(145deg, #0a1f14 0%, #0d2c1a 50%, #08150f 100%)',
    glow: 'radial-gradient(ellipse 80% 80% at 25% 40%, rgba(34,197,94,.3), transparent 65%)',
    iconGradient: 'linear-gradient(145deg, #7ee0a8, #3fae6f)',
    iconFill: '#08140f', titleColor: '#d8f5e2',
  },
  {
    key: 'spyfall', gameType: 'spyfall', title: 'Spyfall', subtitle: '3–10 players · Build your own locations',
    badge: 'Deduction', badgeColor: '#c2a76e',
    gradient: 'linear-gradient(145deg, #2e2415 0%, #1c150c 55%, #0b0904 100%)',
    glow: 'radial-gradient(ellipse 80% 80% at 25% 40%, rgba(156,43,46,.28), transparent 65%)',
    iconGradient: 'linear-gradient(145deg, #cbb98d, #9c8558)',
    iconFill: '#241f16', titleColor: '#e8d9b0',
  },
  {
    key: 'twoRooms', gameType: 'twoRooms', title: 'Two Rooms and a Boom', subtitle: '6+ players · Split into two rooms',
    badge: 'Social', badgeColor: '#e2a83f',
    gradient: 'linear-gradient(145deg, #241a08 0%, #0c1420 55%, #080a14 100%)',
    glow: 'radial-gradient(ellipse 80% 80% at 25% 40%, rgba(226,168,63,.26), transparent 65%)',
    iconGradient: 'linear-gradient(145deg, #e2a83f, #4a90d9)',
    iconFill: '#0c1420', titleColor: '#f0dca0',
  },
]

// Everything past the main lineup lives here instead of GAME_CARDS, reachable via the
// "More Games" card. Add every new game to this array from now on.
const MORE_GAMES_CARDS: GameCardSpec[] = [
  {
    key: 'prey', gameType: 'botc', initialScript: 'prey', title: 'Prey', subtitle: '5–15 players · Social deduction',
    badge: 'Neo-Deco', badgeColor: '#e8c766',
    gradient: 'linear-gradient(145deg, #1a1712 0%, #16241f 55%, #07080a 100%)',
    glow: 'radial-gradient(ellipse 80% 80% at 25% 40%, rgba(47,111,111,.35), transparent 65%)',
    iconGradient: 'linear-gradient(145deg, #e8c766, #8a6f1c)',
    iconFill: '#12100c', titleColor: '#e8c766',
  },
  {
    key: 'skull', gameType: 'skull', title: 'Skull', subtitle: '2–6 players · Roses & Skulls',
    badge: 'Bluffing', badgeColor: '#f5e6c8',
    gradient: 'linear-gradient(145deg, #1a0808 0%, #120610 55%, #0c0b10 100%)',
    glow: 'radial-gradient(ellipse 80% 80% at 25% 40%, rgba(180,20,20,.28), transparent 65%)',
    iconGradient: 'linear-gradient(145deg, #6b2121, #3d0d0d)',
    iconFill: 'rgba(239,68,68,.8)', titleColor: '#f5e6c8',
  },
]

function GameCard({ spec, onClick }: { spec: GameCardSpec; onClick: () => void }) {
  const featured = spec.featured ?? false
  return (
    <button
      className={`relative overflow-hidden active:scale-[.98] transition-transform touch-manipulation ${featured ? 'col-span-2' : ''}`}
      style={{ height: featured ? 128 : 158, borderRadius: 20, boxShadow: '0 10px 26px rgba(0,0,0,.45)' }}
      onClick={onClick}
    >
      <div className="absolute inset-0" style={{ background: spec.gradient }} />
      <div className="absolute inset-0" style={{ background: spec.glow }} />
      <GenreBadge label={spec.badge} color={spec.badgeColor} />
      <div className={`absolute inset-0 flex ${featured ? 'items-end justify-between p-4' : 'flex-col justify-between p-3.5'}`}>
        <div className="text-left" style={{ minWidth: 0, marginTop: featured ? 0 : 22 }}>
          <p style={{
            fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, color: spec.titleColor,
            letterSpacing: 0.3, lineHeight: 1.25, fontSize: featured ? 19 : 13,
          }}>
            {spec.title}
          </p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: featured ? 12 : 10.5, color: 'rgba(136,120,168,.8)', marginTop: 4 }}>
            {spec.subtitle}
          </p>
        </div>
        <div
          className={`flex-shrink-0 flex items-center justify-center ${spec.iconGlow ?? ''}`}
          style={{
            width: featured ? 44 : 34, height: featured ? 44 : 34, borderRadius: '50%',
            background: spec.iconGradient,
            boxShadow: spec.iconGlow ? undefined : `0 0 16px ${spec.badgeColor}55`,
            alignSelf: featured ? undefined : 'flex-end',
          }}
        >
          <svg width={featured ? 14 : 11} height={featured ? 14 : 11} viewBox="0 0 14 14" fill={spec.iconFill}><polygon points="2,1 13,7 2,13" /></svg>
        </div>
      </div>
    </button>
  )
}

function DSInput({
  value, onChange, placeholder, maxLength, autoFocus, onKeyDown, mono,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  maxLength?: number
  autoFocus?: boolean
  onKeyDown?: (e: React.KeyboardEvent) => void
  mono?: boolean
}) {
  return (
    <input
      className="input-ds"
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      autoFocus={autoFocus}
      onKeyDown={onKeyDown}
      style={mono ? { fontFamily: '"Courier New", monospace', letterSpacing: 6, fontSize: 22 } : undefined}
    />
  )
}

export function HomeScreen({ game }: { game: GameHook }) {
  const [pokerOpen, setPokerOpen] = useState(false) // eslint-disable-line @typescript-eslint/no-unused-vars
  const [view, setView]      = useState<'home' | 'create' | 'join' | 'solo' | 'devtools' | 'moreGames'>('home')
  const [gameType, setGameType] = useState<GameType>('botc')
  const [initialScript, setInitialScript] = useState<BotcScript | undefined>(undefined)
  const [name, setName]      = useState('')
  const [code, setCode]      = useState('')
  const [soloCount, setSoloCount] = useState(5)
  const [busy, setBusy]      = useState(false)
  const [localErr, setLocalErr] = useState('')

  async function handleCreate() {
    const clean = sanitizeName(name)
    if (!clean) { setLocalErr('Name can only contain letters, numbers, spaces, hyphens, apostrophes, or periods (no emojis or symbols).'); return }
    setBusy(true)
    storeName(clean)
    try {
      if (gameType === 'fakeArtist') await game.createFAGame(clean)
      else if (gameType === 'skull') await game.createSkullGame(clean)
      else if (gameType === 'whatOnEarth') await game.createWOEGame(clean)
      else if (gameType === 'spyfall') await game.createSpyfallGame(clean)
      else if (gameType === 'twoRooms') await game.createTRBGame(clean)
      else await game.createGame(clean, initialScript)
    } catch (e) {
      setLocalErr((e as Error).message)
    } finally { setBusy(false) }
  }

  async function handleSolo() {
    setBusy(true)
    try {
      if (gameType === 'whatOnEarth') await game.createWOESoloGame(soloCount)
      else if (gameType === 'spyfall') await game.createSpyfallSoloGame(soloCount)
      else if (gameType === 'twoRooms') await game.createTRBSoloGame(soloCount)
      else await game.createSoloGame(soloCount)
    }
    catch (e) { setLocalErr((e as Error).message) }
    finally { setBusy(false) }
  }

  async function handleJoin() {
    const clean = sanitizeName(name)
    if (!clean) { setLocalErr('Name can only contain letters, numbers, spaces, hyphens, apostrophes, or periods (no emojis or symbols).'); return }
    if (code.trim().length < 4) { setLocalErr('Enter the room code'); return }
    setBusy(true)
    storeName(clean)
    try {
      const ok = await game.joinGame(code.trim().toUpperCase(), clean)
      if (!ok) setLocalErr(game.error ?? 'Failed to join')
    } catch (e) {
      setLocalErr((e as Error).message)
    } finally { setBusy(false) }
  }

  if (pokerOpen) return <PokerScreen onBack={() => setPokerOpen(false)} /> // hidden for now

  // ── Sub-views (create / join / solo) ────────────────────────────────────────
  if (view !== 'home') {
    return (
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_BOTC, paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="starfield absolute inset-0 pointer-events-none" />
        <div className="flex-1 flex flex-col z-10 px-[18px] pt-4 pb-6 gap-5 overflow-y-auto">
          <button
            className="self-start touch-manipulation"
            style={{ color: 'rgba(201,168,76,.8)', fontFamily: 'Georgia, serif', fontSize: 18 }}
            onClick={() => { setView('home'); setLocalErr('') }}
          >
            ← Back
          </button>

          {view === 'create' && (
            <>
              <div className="text-center">
                <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 20, color: '#f0dca0', letterSpacing: 2 }}>
                  {gameType === 'fakeArtist' ? 'Fake Artist' : gameType === 'skull' ? 'Skull' : gameType === 'whatOnEarth' ? 'What On Earth' : gameType === 'spyfall' ? 'Spyfall' : gameType === 'twoRooms' ? 'Two Rooms and a Boom' : initialScript === 'prey' ? 'Prey' : 'Blood on the Clocktower'}
                </p>
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', marginTop: 4, textTransform: 'uppercase' }}>
                  Create a Room
                </p>
              </div>
              <div>
                <label style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase' }}>
                  Your Name
                </label>
                <div className="mt-2">
                  <DSInput
                    value={name} onChange={setName} placeholder="Enter your name"
                    maxLength={20} autoFocus onKeyDown={e => e.key === 'Enter' && handleCreate()}
                  />
                </div>
              </div>
              {localErr && <p style={{ color: '#ef4444', fontFamily: 'Georgia, serif', fontSize: 13 }}>{localErr}</p>}
              <GoldCTA label={busy ? 'Connecting…' : 'Create Game'} onClick={handleCreate} disabled={busy} />
            </>
          )}

          {view === 'join' && (
            <>
              <div className="text-center">
                <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 20, color: '#f0dca0', letterSpacing: 2 }}>
                  Join a Game
                </p>
              </div>
              <div className="flex flex-col gap-4">
                <div>
                  <label style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase' }}>
                    Your Name
                  </label>
                  <div className="mt-2">
                    <DSInput value={name} onChange={setName} placeholder="Enter your name" maxLength={20} autoFocus />
                  </div>
                </div>
                <div>
                  <label style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase' }}>
                    Room Code
                  </label>
                  <div className="mt-2">
                    <DSInput
                      value={code} onChange={v => setCode(v.toUpperCase())}
                      placeholder="ABC123" maxLength={6} mono
                      onKeyDown={e => e.key === 'Enter' && handleJoin()}
                    />
                  </div>
                </div>
              </div>
              {localErr && <p style={{ color: '#ef4444', fontFamily: 'Georgia, serif', fontSize: 13 }}>{localErr}</p>}
              <GoldCTA label={busy ? 'Connecting…' : 'Join Game'} onClick={handleJoin} disabled={busy} />
            </>
          )}

          {view === 'solo' && (() => {
            const soloMin = gameType === 'whatOnEarth' ? 4 : gameType === 'spyfall' ? 3 : gameType === 'twoRooms' ? 6 : 5
            const soloMax = gameType === 'whatOnEarth' ? 10 : gameType === 'spyfall' ? 10 : gameType === 'twoRooms' ? 16 : 15
            return (
            <>
              <div className="text-center">
                <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 20, color: '#f0dca0', letterSpacing: 2 }}>
                  Solo Test Mode
                </p>
              </div>
              <div className="flex gap-2 flex-wrap">
                {(['botc', 'whatOnEarth', 'spyfall', 'twoRooms'] as GameType[]).map(gt => (
                  <button
                    key={gt}
                    className="flex-1 touch-manipulation"
                    style={{
                      height: 40, borderRadius: 10, minWidth: 90,
                      border: `1px solid ${gameType === gt ? 'rgba(201,168,76,.6)' : 'rgba(136,120,168,.25)'}`,
                      background: gameType === gt ? 'rgba(201,168,76,.15)' : 'transparent',
                      fontFamily: 'Georgia, serif', fontSize: 12,
                      color: gameType === gt ? '#c9a84c' : '#8878a8',
                    }}
                    onClick={() => { setGameType(gt); setSoloCount(gt === 'whatOnEarth' ? 4 : gt === 'spyfall' ? 3 : gt === 'twoRooms' ? 6 : 5) }}
                  >
                    {gt === 'whatOnEarth' ? 'What On Earth' : gt === 'spyfall' ? 'Spyfall' : gt === 'twoRooms' ? 'Two Rooms' : 'Blood on the Clocktower'}
                  </button>
                ))}
              </div>
              <div className="rounded-[16px] p-4" style={{ background: 'rgba(28,18,56,.5)', border: '1px solid rgba(201,168,76,.2)' }}>
                <label style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: '#8878a8' }}>
                  Players: <span style={{ color: '#c9a84c', fontWeight: 700 }}>{soloCount}</span>
                </label>
                <input
                  type="range" min={soloMin} max={soloMax} step={1} value={soloCount}
                  onChange={e => setSoloCount(Number(e.target.value))}
                  className="w-full mt-3 accent-yellow-500"
                />
                <div className="flex justify-between mt-1" style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>
                  <span>{soloMin}</span><span>{soloMax}</span>
                </div>
              </div>
              <div className="rounded-[16px] p-4" style={{ background: 'rgba(28,18,56,.3)', border: '1px solid rgba(136,120,168,.2)', fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.7)', lineHeight: 1.6 }}>
                Creates a local game with {soloCount} fake players. Use the switcher bar to act as each player.
              </div>
              {localErr && <p style={{ color: '#ef4444', fontFamily: 'Georgia, serif', fontSize: 13 }}>{localErr}</p>}
              <GoldCTA label={busy ? 'Setting up…' : `Start with ${soloCount} players`} onClick={handleSolo} disabled={busy} />
            </>
            )
          })()}

          {view === 'moreGames' && (
            <>
              <div className="text-center">
                <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 20, color: '#f0dca0', letterSpacing: 2 }}>
                  More Games
                </p>
              </div>
              <div className="grid grid-cols-2 gap-[10px]">
                {MORE_GAMES_CARDS.map(spec => (
                  <GameCard
                    key={spec.key}
                    spec={spec}
                    onClick={() => { setGameType(spec.gameType!); setInitialScript(spec.initialScript); setView('create'); setLocalErr('') }}
                  />
                ))}
              </div>
            </>
          )}

          {view === 'devtools' && (
            <>
              <div className="text-center">
                <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 20, color: '#f0dca0', letterSpacing: 2 }}>
                  Development Tools
                </p>
              </div>
              <IssuesPanel />
              <button
                className="w-full touch-manipulation active:scale-[.97] transition-transform"
                style={{
                  height: 52, borderRadius: 14, border: '1px solid rgba(136,120,168,.25)',
                  background: 'rgba(136,120,168,.08)', color: '#c9c0e0',
                  fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 15, letterSpacing: 1,
                }}
                onClick={() => { setView('solo'); setLocalErr('') }}
              >
                🧪 Solo Test Mode
              </button>
            </>
          )}
        </div>

      </div>
    )
  }

  // ── Home view ────────────────────────────────────────────────────────────────
  return (
    <div
      className="min-h-dvh flex flex-col relative overflow-hidden"
      style={{ background: 'radial-gradient(ellipse 120% 55% at 50% -5%, #1d1138 0%, #0a0614 55%)', paddingTop: 'env(safe-area-inset-top)' }}
    >
      {/* Starfield */}
      <div className="starfield absolute inset-0 pointer-events-none animate-twinkle" />
      {/* Gold top glow */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(201,168,76,.13), transparent 70%)',
      }} />

      {/* App header */}
      <div className="flex flex-col items-center pt-3 pb-1 z-10 flex-shrink-0">
        {/* Diamond icon */}
        <div className="flex items-center justify-center mb-2" style={{
          width: 36, height: 36, borderRadius: '50%',
          border: '1.5px solid rgba(201,168,76,.6)',
          boxShadow: '0 0 18px rgba(201,168,76,.25)',
        }}>
          <div style={{
            width: 11, height: 11,
            transform: 'rotate(45deg)',
            background: 'linear-gradient(145deg, #e2c97e, #c9a84c)',
          }} />
        </div>
        <h1
          className="text-gold-gradient"
          style={{ fontFamily: '"Cinzel Decorative", Georgia, serif', fontWeight: 700, fontSize: 26, letterSpacing: 5 }}
        >
          PARTY GAMES
        </h1>
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', marginTop: 2 }}>
          GAME NIGHT · FULLY AUTOMATED
        </p>
        <p style={{ fontFamily: '"Courier New", monospace', fontSize: 10, color: 'rgba(136,120,168,.4)', marginTop: 6, letterSpacing: 1 }}>
          {__BUILD_HASH__} · {__BUILD_DATE__}
        </p>
      </div>

      {/* Game cards */}
      <div className="flex-1 grid grid-cols-2 gap-[10px] px-[18px] py-2 overflow-y-auto z-10 auto-rows-min">
        {GAME_CARDS.map(spec => (
          <GameCard
            key={spec.key}
            spec={spec}
            onClick={() => { setGameType(spec.gameType!); setInitialScript(spec.initialScript); setView('create'); setLocalErr('') }}
          />
        ))}
        <GameCard spec={MORE_GAMES_CARD} onClick={() => { setView('moreGames'); setLocalErr('') }} />
        <GameCard spec={DEV_TOOLS_CARD} onClick={() => setView('devtools')} />
      </div>

      {/* CTA bar */}
      <div className="px-[18px] pb-[14px] pt-2 z-10 flex-shrink-0">
        <GoldCTA label="Join Room" onClick={() => { setView('join'); setLocalErr('') }} />
      </div>
    </div>
  )
}
