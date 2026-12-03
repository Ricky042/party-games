// Learn to play (/#/tutorials): a short game on a local table, on the game's real screens, with a guide over it.
// A tutorial is a list of steps; each says what to read, where it points, and how it moves on. docs/tutorials.md.

/** Where the guide points: the first selector found on screen wins, with its own words if it has some. */
export interface Aim { sel: string[]; text?: string; hint?: string }

export type StepGo =
  /** read it, then Next */
  | 'next'
  /** the player makes the move asked for: only the aim can be tapped (no aim: the open choice sheet) */
  | 'move'
  /** the other player moves, scripted; the guide shows before their move and moves on once it has played */
  | 'watch'
  /** the last step: play on, start again, or back to the list */
  | 'end'

export interface TutorialStep<S> {
  id: string
  title: string
  text: string
  go: StepGo
  /** what to point at, in this state; several selectors are drawn as one box round them all */
  aim?: (st: S) => Aim[]
  /** a move step: is this change the move asked for? Anything else is put back, with a nudge */
  accept?: (prev: S, next: S) => boolean
  /** a move step: the move is made (it may still have a choice to come, which is the next step) */
  done?: (st: S) => boolean
  /** a move step the move before may already have made in the same write (DC's Rise pay page asks and answers at
   *  once): true, and it's passed straight over */
  passed?: (st: S) => boolean
  /** a move step's hint under the text, in place of a Next button */
  hint?: string
  /** a move on the screen only (opening a view): done once this selector is on screen */
  until?: string
  /** a new table as the step begins (the next part of a tutorial, another set) */
  table?: () => S
  /** where the panel sits when it points at nothing (the default: the foot), e.g. clear of an end screen's words */
  place?: 'top' | 'bottom'
  /** a move step: the move a player following the guide makes, through the rules (the replayer plays it; the screen never
   *  calls it). Every new script gives each move step one, so registry.test.ts plays the whole script. */
  play?: (st: S) => S | null
}

export interface TutorialDef<S> {
  game: string
  title: string
  steps: TutorialStep<S>[]
  start: () => S
  /** a write that's the screen tidying up, not a move (the DC screen settling a question everyone has answered): kept
   *  at any step, never turned away */
  passes?: (prev: S, next: S) => boolean
  /** something of the screen's own that the player taps away (a recap, a takeover's OK): while it's on screen the guide
   *  waits, and lets every tap through */
  hold?: string
}

/** The pure side of a game's tutorial (no React): the scripted opponent and what the host and the replayer need.
 *
 *  Games where everyone moves at once (the lamp games, Clocktower): `myMove(st)` must be false while any bot still has
 *  something to do (a night choice, a vote, a stroke), and `bot` returns the next move of whichever bot is due, so a
 *  watch step ends only when it is truly your turn. Games with host-run timers set `kit.clock` and normalize with
 *  `raw => freeze(normalizeX(raw))`; bots and plays that call the game's logic wrap it in `onClock` (clock.ts). */
export interface TutorialRules<S> {
  /** the other player's scripted move or choice; null when it's yours */
  bot: (st: S) => S | null
  /** the other player once the tutorial's done (Play on) */
  freeBot: (st: S) => S | null
  /** your move, nothing left for them to do: a watch step is over */
  myMove: (st: S) => boolean
  /** rebuilds a table from what the database would hold (the screen's patches go through it) */
  normalize: (raw: unknown) => S
  /** the game is over: the end step hides Play on */
  ended: (st: S) => boolean
  /** the hint under a watch step ('Priya is about to move.'); a step's own `hint` wins */
  watchHint: string | ((st: S) => string)
  /** the screen's own write after a move (DC: settling an answered question); the replayer applies it, judged by def.passes */
  tidy?: (st: S) => S | null
}

/** What every game's guide panel is given; each game draws it in its own look. */
export interface GuidePanelProps {
  place: 'top' | 'bottom'
  slim: boolean
  k: number
  n: number
  title: string
  text: string
  hint?: string
  onNext?: () => void
  onBack: (() => void) | null
  onExit: () => void
  nudges: number
  end?: { onPlayOn?: () => void; onRestart: () => void; onDone: () => void }
}
