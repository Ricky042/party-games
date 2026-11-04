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
  /** a move step's hint under the text, in place of a Next button */
  hint?: string
  /** a move on the screen only (opening a view): done once this selector is on screen */
  until?: string
  /** a new table as the step begins (the next part of a tutorial, another set) */
  table?: () => S
  /** where the panel sits when it points at nothing (the default: the foot), e.g. clear of an end screen's words */
  place?: 'top' | 'bottom'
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
