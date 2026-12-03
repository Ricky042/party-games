// The lamp games' set situations (Fake Artist, Spyfall, Skull, Two Rooms, What On Earth): a table played to a known
// moment through each game's rules, for Claude Design's previews of the real play screens (design-system/). Local
// only: nothing is written to Firebase. Rule (#140): only the moves the screens make; Math.random is seeded so the
// engine's shuffles are repeatable (withSeed), which changes nothing else.
//
// The table: Sam (you, the host), Priya, Dela, Marcus, Jo, Kit.
import type { FAGameState } from '../types/fakeArtist'
import type { SpyfallGameState } from '../types/spyfall'
import type { WOEGameState } from '../types/whatOnEarth'
import { GAME_DEFS } from '../hooks/gameDefs'
import { normalizeFAGame, normalizeSkullGame, normalizeSpyfallGame, normalizeTRBGame, normalizeWOEGame } from '../hooks/normalize'
import { flattenForFirebase } from '../utils/firebasePaths'
import { resolveFAGuessPhase, startFADrawing, startFAGame, submitFADecoy, submitFAGuess, submitFAStroke } from '../utils/faGameLogic'
import { beginSpyfallSetup, callSpyfallVote, castSpyfallVote, resolveSpyfallRoundTimeout } from '../utils/spyfallLogic'
import { startRound } from '../utils/skullLogic'
import { advanceTRBRound, startTRBGame } from '../utils/twoRoomsLogic'
import { WOE_REVEAL_MS, markWOEGuess, resolveWOETurn, startWOEGame, startWOETeamGame } from '../utils/woeGameLogic'
import { applyPaths } from './labPaths'
import { withSeed } from './botcLabScenarios'

export { withSeed }

export const LAMP_LAB_ME = 'sam'
const TABLE: [string, string][] = [['sam', 'Sam'], ['priya', 'Priya'], ['dela', 'Dela'], ['marcus', 'Marcus'], ['jo', 'Jo'], ['kit', 'Kit']]
type Key = 'fakeArtist' | 'spyfall' | 'skull' | 'twoRooms' | 'whatOnEarth'

/** What useGame's updateRoom does (Firebase update() of the flattened paths), on a local copy. */
export function applyRoom<T>(st: T, updates: Record<string, unknown>, normalize: (raw: unknown) => T): T {
  return applyPaths(st, flattenForFirebase(updates), normalize)
}

/** A lobby of the table, built by the game's own room and player definitions (as creating and joining do). */
export function lobby<T>(key: Key, normalize: (raw: unknown) => T): T {
  const def = GAME_DEFS[key] as unknown as { initial: (c: string, id: string, n: string) => T; player: (id: string, n: string, h: boolean, i: number) => unknown }
  let st = normalize({ ...(def.initial('K7QM2X', TABLE[0][0], TABLE[0][1]) as object), createdAt: 0 })
  TABLE.slice(1).forEach(([id, name], i) => {
    const seats = (st as unknown as { seatOrder: string[] }).seatOrder
    st = applyRoom(st, { players: { [id]: def.player(id, name, false, i + 1) }, seatOrder: [...seats, id] }, normalize)
  })
  return st
}

/** What On Earth: the clock past the turn's "Get ready" screen (WOE_REVEAL_MS), so the turn itself shows. Time
 *  passing, not a move: the turn ends no later than it would by waiting. */
function revealOver(st: WOEGameState): WOEGameState {
  return st.turnTimerEndsAt == null ? st : { ...st, turnTimerEndsAt: st.turnTimerEndsAt - WOE_REVEAL_MS }
}

// ── Fake Artist ────────────────────────────────────────────────────────────────────────────────────────────
// What the table draws: a penguin, a stroke at a time (the players' own input, 400 × 400 canvas).
const PENGUIN = [
  'M 200 70 C 150 70 130 120 140 170 C 120 230 125 300 160 330',
  'M 200 70 C 250 70 270 120 260 170 C 280 230 275 300 240 330',
  'M 175 120 L 180 125 M 220 120 L 225 125',
  'M 190 140 L 200 155 L 210 140',
  'M 165 180 C 150 230 160 290 200 300 C 240 290 250 230 235 180',
  'M 140 190 C 115 220 110 250 120 270',
  'M 260 190 C 285 220 290 250 280 270',
  'M 160 330 L 140 345 L 185 340',
  'M 240 330 L 260 345 L 215 340',
  'M 150 345 L 260 350',
]
const faApply = (st: FAGameState, u: Record<string, unknown>) => applyRoom(st, u, normalizeFAGame)
function faStarted(seed: number): FAGameState {
  return withSeed(seed, () => faApply(lobby('fakeArtist', normalizeFAGame), startFAGame(lobby('fakeArtist', normalizeFAGame), 'Animals', 'Penguin')))
}
/** Draw until `strokes` strokes are down (the screen's moves: "I've seen my word", then each turn's stroke). */
function faDrawn(seed: number, strokes: number): FAGameState {
  return withSeed(seed, () => {
    let st = faStarted(seed)
    st = faApply(st, startFADrawing(st))
    for (let k = 0; k < strokes && st.phase === 'drawing'; k++) {
      const pid = st.drawOrder[st.drawStep % st.drawOrder.length]
      st = faApply(st, submitFAStroke(st, pid, PENGUIN[k % PENGUIN.length]))
    }
    return st
  })
}

// ── Spyfall ─────────────────────────────────────────────────────────────────────────────────────────────────
const spApply = (st: SpyfallGameState, u: Partial<SpyfallGameState>) => applyRoom(st, u as Record<string, unknown>, normalizeSpyfallGame)
/** The host starts with the built-in locations: the round begins straight away. */
function spyfallRound(seed: number): SpyfallGameState {
  return withSeed(seed, () => {
    const st = spApply(lobby('spyfall', normalizeSpyfallGame), { locationMode: 'preset' })
    return spApply(st, beginSpyfallSetup(st))
  })
}

export interface LampSituation { game: Key; id: string; title: string; note: string; build: () => unknown }

const me = LAMP_LAB_ME
export const LAMP_SITUATIONS: LampSituation[] = [
  { game: 'fakeArtist', id: 'faWord', title: 'Fake Artist: your word', note: 'Sam is an artist: the word is Penguin.',
    build: () => faStarted(FA_SEEDS.artist) },
  { game: 'fakeArtist', id: 'faFake', title: 'Fake Artist: the Fake Artist', note: 'Sam is the Fake Artist: he only knows the category.',
    build: () => faStarted(FA_SEEDS.fake) },
  { game: 'fakeArtist', id: 'faDrawing', title: 'Fake Artist: drawing', note: 'Five strokes down; whoever is next draws.',
    build: () => faDrawn(FA_SEEDS.artist, 5) },
  { game: 'fakeArtist', id: 'faGuess', title: 'Fake Artist: the guess', note: 'The drawing done: the Fake Artist guesses the word, everyone else types a decoy.',
    build: () => faDrawn(FA_SEEDS.artist, 40) },
  { game: 'fakeArtist', id: 'faVote', title: 'Fake Artist: the vote', note: 'The Fake Artist guessed wrong: everyone votes for who it was.',
    build: () => withSeed(FA_SEEDS.artist, () => {
      let st = faDrawn(FA_SEEDS.artist, 40)
      for (const id of st.seatOrder) st = faApply(st, id === st.fakeArtistId ? submitFAGuess(id, 'Duck') : submitFADecoy(id))
      return faApply(st, resolveFAGuessPhase(st))
    }) },
  { game: 'spyfall', id: 'spyLocation', title: 'Spyfall: your location', note: 'A round under way: Sam knows the location.',
    build: () => spyfallRound(SPY_SEEDS.notSpy) },
  { game: 'spyfall', id: 'spySpy', title: 'Spyfall: you are the Spy', note: 'Sam is the Spy: he must work out where they are.',
    build: () => spyfallRound(SPY_SEEDS.spy) },
  { game: 'spyfall', id: 'spyVote', title: 'Spyfall: a vote', note: 'Priya has called a vote; some have voted.',
    build: () => withSeed(SPY_SEEDS.notSpy, () => {
      let st = spyfallRound(SPY_SEEDS.notSpy)
      st = spApply(st, callSpyfallVote(st, 'priya'))
      const suspect = st.seatOrder.find(id => id !== me && id !== 'priya')!
      st = spApply(st, castSpyfallVote(st, 'priya', suspect))
      return spApply(st, castSpyfallVote(st, 'jo', suspect))
    }) },
  { game: 'spyfall', id: 'spyResult', title: 'Spyfall: the round ends', note: 'Time ran out: the Spy escapes, the scores.',
    build: () => { const st = spyfallRound(SPY_SEEDS.notSpy); return spApply(st, resolveSpyfallRoundTimeout(st)) } },
  { game: 'skull', id: 'skullPlacing', title: 'Skull: placing', note: 'A round begins: everyone puts down a coaster.',
    build: () => { const st = lobby('skull', normalizeSkullGame); return applyRoom(st, startRound(st, me) as Record<string, unknown>, normalizeSkullGame) } },
  { game: 'twoRooms', id: 'trbPlaying', title: 'Two Rooms: the deal', note: 'Roles and rooms dealt: go to your room, then the host starts round 1.',
    build: () => withSeed(TRB_SEED, () => { const st = lobby('twoRooms', normalizeTRBGame); return applyRoom(st, startTRBGame(st) as Record<string, unknown>, normalizeTRBGame) }) },
  { game: 'twoRooms', id: 'trbRound2', title: 'Two Rooms: round 1', note: 'Round 1 under way: the clock runs, the leader picks the hostages.',
    build: () => withSeed(TRB_SEED, () => {
      const lb = lobby('twoRooms', normalizeTRBGame)
      const st = applyRoom(lb, startTRBGame(lb) as Record<string, unknown>, normalizeTRBGame)
      return applyRoom(st, advanceTRBRound(st) as Record<string, unknown>, normalizeTRBGame)
    }) },
  { game: 'whatOnEarth', id: 'woeFfa', title: 'What On Earth: free-for-all', note: 'Sam and his neighbour are the aliens this turn.',
    build: () => withSeed(WOE_SEED, () => { const st = lobby('whatOnEarth', normalizeWOEGame); return applyRoom(st, startWOEGame(st, 20, 150) as Record<string, unknown>, normalizeWOEGame) }) },
  { game: 'whatOnEarth', id: 'woeLater', title: 'What On Earth: a few turns in', note: 'Points scored, the saucers moved round the orbit.',
    build: () => withSeed(WOE_SEED, () => {
      let st = lobby('whatOnEarth', normalizeWOEGame)
      st = applyRoom(st, startWOEGame(st, 20, 150) as Record<string, unknown>, normalizeWOEGame)
      for (let t = 0; t < 4 && st.phase === 'playing'; t++) {
        const alien = st.alienIds?.[0]
        if (alien) for (let g = 0; g < 2; g++) st = applyRoom(st, markWOEGuess(st, alien) as Record<string, unknown>, normalizeWOEGame)
        st = applyRoom(st, resolveWOETurn(st) as Record<string, unknown>, normalizeWOEGame)
      }
      return revealOver(st)
    }) },
  { game: 'whatOnEarth', id: 'woeTeams', title: 'What On Earth: teams', note: 'Green against blue.',
    build: () => withSeed(WOE_SEED, () => {
      const st = lobby('whatOnEarth', normalizeWOEGame)
      const ids = st.seatOrder
      return revealOver(applyRoom(st, startWOETeamGame(st, ids.filter((_, i) => i % 2 === 0), ids.filter((_, i) => i % 2 === 1), false) as Record<string, unknown>, normalizeWOEGame))
    }) },
]

// Seeds found once by searching (lampLabScenarios.test.ts checks each still gives Sam the part it was chosen for).
export const FA_SEEDS = { artist: 1, fake: 12 }
export const SPY_SEEDS = { notSpy: 2, spy: 1 }
export const TRB_SEED = 1
export const WOE_SEED = 3

export function lampSituation(id: string): unknown {
  const s = LAMP_SITUATIONS.find(x => x.id === id)
  if (!s) throw new Error(`no situation ${id}`)
  return s.build()
}
