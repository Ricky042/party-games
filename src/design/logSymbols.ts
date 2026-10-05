// The log's symbols (final_A/log/HANDOFF_LOG.md §2). One per kind of event, drawn like the app's icons and the
// role glyphs: a 24-unit grid, one `d` string each, stroke only, round caps and joins. They're read at 16 to 24 px:
// LogSymbol picks the stroke for the size (2.25 / 2 / 1.75 units, about 1.5–1.75 rendered px).
//
// Families (the shape of the badge a row starts with, and the colour, carry the kind; colour is never alone):
//   death  — a dark disc            (died, executed)
//   vote   — the day's outlined tile (nominated, voted, the Slayer's shot, the Moonchild's curse)
//   act    — no badge: it sits between the actor and the target      (what someone did at night)
//   info   — the accent "note" tile  (what you learned)
//   mark   — small marks inside a line: yes / no / is / none / false
//   prey   — Prey's own acts, on its lamp; it shares death, vote, poison, protect, attack, block and the marks

export type LogFamily = 'death' | 'vote' | 'act' | 'info' | 'mark' | 'prey'

export const LOG_SYMBOLS = {
  died: { family: 'death', label: 'Died', d: 'M6.5 21V10a5.5 5.5 0 0 1 11 0v11M4 21h16M12 9.5v6M9.5 12h5' }, // a gravestone
  executed: { family: 'death', label: 'Executed', d: 'M3.5 21h9M7 21V3.5h10.5M7 8l4.5-4.5M17.5 3.5v3.3M15.5 8.8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0' }, // the gallows
  nominate: { family: 'vote', label: 'Nominated', d: 'M3 8.5h7.5v9.5H3zM10.5 8.5h9.5a1.6 1.6 0 0 1 0 3.2h-9.5M5.5 12h3M5.5 15h3' }, // a pointing hand
  vote: { family: 'vote', label: 'Voted yes', d: 'M8 13V5.5a1.5 1.5 0 0 1 3 0V11V3.5a1.5 1.5 0 0 1 3 0V11V5a1.5 1.5 0 0 1 3 0v8l1-2.2a1.5 1.5 0 0 1 2.7 1.2L18 17.6A6 6 0 0 1 12.6 21H12a5 5 0 0 1-5-5v-3a1.5 1.5 0 0 1 3 0' }, // a raised hand
  shot: { family: 'vote', label: 'The Slayer’s shot', d: 'M5 12a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M12 2v4M12 18v4M2 12h4M18 12h4M12 12v.01' }, // a target
  curse: { family: 'vote', label: 'Cursed', d: 'M13.5 2.5L5.5 13h6l-1.5 8.5 8.5-11h-6z' }, // a lightning bolt
  poison: { family: 'act', label: 'Poisoned', d: 'M12 3c-3.2 4.6-5.5 7.7-5.5 10.5a5.5 5.5 0 0 0 11 0C17.5 10.7 15.2 7.6 12 3zM9 14.2c1-1 2-1 3 0s2 1 3 0' }, // a drop with a ripple
  protect: { family: 'act', label: 'Protected', d: 'M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V6z' }, // a shield
  attack: { family: 'act', label: 'Attacked', d: 'M8.5 3.5c-1 5.5-2.5 10.5-4.5 15.5M13.5 3.5c-.8 6-2 11.5-3.5 17M18.5 4c-.6 5-1.6 9.5-3 14' }, // claw marks
  master: { family: 'act', label: 'Chose a master', d: 'M4 17.5l1-10 4.5 4.5L12 5l2.5 7L19 7.5l1 10zM4 20.5h16' }, // a crown
  drink: { family: 'act', label: 'Drank with', d: 'M5.8 7.42L11.62 8.87L9.2 18.58L3.38 17.13zM5.31 9.36L3.06 9.32L2.09 13.2L4.11 14.21M12.38 8.87L18.2 7.42L20.62 17.13L14.8 18.58zM18.69 9.36L20.94 9.32L21.91 13.2L19.89 14.21M12 3.5v2M9.5 4.5l.8 1.5M14.5 4.5l-.8 1.5' }, // two tankards
  block: { family: 'act', label: 'Blocked', d: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M6.4 6.4l11.2 11.2' }, // a stop sign
  watch: { family: 'act', label: 'Watched', d: 'M5 13a7 7 0 1 0 14 0a7 7 0 1 0-14 0M12 9.5v3.5l2.5 1.5M4 6.5L7.5 3.5M20 6.5l-3.5-3M7.5 19.5l-1.5 2M16.5 19.5l1.5 2' }, // an alarm clock: who woke
  guess: { family: 'act', label: 'Guessed', d: 'M8.5 8.5a3.5 3.5 0 1 1 5.2 3.1c-1.2.7-1.7 1.5-1.7 2.9v.5M12 19v.01' }, // a question mark
  drunk: { family: 'act', label: 'Made drunk', d: 'M3.5 13c2.2-2.4 4.3 2.4 6.5 0s4.3 2.4 6.5 0 2.5-1.2 4 0M3.5 18c2.2-2.4 4.3 2.4 6.5 0s4.3 2.4 6.5 0 2.5-1.2 4 0M6.8 7a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0M10.9 5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0M16 7.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' }, // waves and bubbles
  resurrect: { family: 'act', label: 'Resurrected', d: 'M12 18V4M7 9l5-5 5 5M3.5 21c2.8-2 5.6-3 8.5-3s5.7 1 8.5 3' }, // rising from the ground
  wait: { family: 'act', label: 'Waited', d: 'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9' }, // an hourglass
  team: { family: 'info', label: 'The evil team', d: 'M5.5 14a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0M7.5 9.5L5 3.5l5 4M16.5 9.5L19 3.5l-5 4' }, // horns
  mask: { family: 'info', label: 'Appears as', d: 'M5 4.5h14v6.5a7 7 0 0 1-14 0zM8.5 9.5h1.5M14 9.5h1.5M9 14c1.8 1.4 4.2 1.4 6 0' }, // a mask: bluffs, registers as, disguised
  grimoire: { family: 'info', label: 'The Grimoire', d: 'M6 5.5c0-1.1.9-2 2-2h11v15H8a2 2 0 0 0-2 2zM6 20.5a2 2 0 0 1 2-2h11v3H8M12.5 7l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z' }, // the Storyteller’s book
  become: { family: 'info', label: 'Became', d: 'M5 12a7 7 0 0 1 12-4.9L19 9M19 4v5h-5M19 12a7 7 0 0 1-12 4.9L5 15M5 20v-5h5' }, // turning arrows
  yes: { family: 'mark', label: 'Yes', d: 'M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M8 12.3l2.7 2.7 5.3-5.5' }, // a tick
  no: { family: 'mark', label: 'No', d: 'M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M9 9l6 6M15 9l-6 6' }, // a cross
  is: { family: 'mark', label: 'Is', d: 'M6 9.5h12M6 14.5h12' }, // equals
  none: { family: 'mark', label: 'No one, nothing', d: 'M19.92 13.11A8 8 0 0 1 18.39 16.81M16.81 18.39A8 8 0 0 1 13.11 19.92M10.89 19.92A8 8 0 0 1 7.19 18.39M5.61 16.81A8 8 0 0 1 4.08 13.11M4.08 10.89A8 8 0 0 1 5.61 7.19M7.19 5.61A8 8 0 0 1 10.89 4.08M13.11 4.08A8 8 0 0 1 16.81 5.61M18.39 7.19A8 8 0 0 1 19.92 10.89' }, // a broken ring
  false: { family: 'mark', label: 'False information', d: 'M12 3l9 9-9 9-9-9zM12.5 6.5l-2 4 3 2-2.5 3.5 1 2' }, // a cracked diamond
  install: { family: 'prey', label: 'Installed', d: 'M12 21L4.21 16.5L4.21 7.5L12 3L19.79 7.5L19.79 16.5zM12 16V8M8.8 11.2L12 8l3.2 3.2' }, // a neuromod, up
  mint: { family: 'prey', label: 'Minted', d: 'M12 21L4.21 16.5L4.21 7.5L12 3L19.79 7.5L19.79 16.5zM12 8v8M8 12h8' }, // a neuromod, plus
  audit: { family: 'prey', label: 'Audited', d: 'M12 21L4.21 16.5L4.21 7.5L12 3L19.79 7.5L19.79 16.5zM8.5 9.5h7M8.5 12h7M8.5 14.5h4' }, // a neuromod, read
  link: { family: 'prey', label: 'Linked', d: 'M10 14l4-4M8.5 11.5l-2 2a3 3 0 0 0 4.2 4.2l2-2M15.5 12.5l2-2a3 3 0 0 0-4.2-4.2l-2 2' }, // a chain
  lock: { family: 'prey', label: 'Locked out', d: 'M6 11h12v9.5H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2.5' }, // a padlock
} as const satisfies Record<string, { family: LogFamily; label: string; d: string }>

export type LogSymbolId = keyof typeof LOG_SYMBOLS

/** Stroke width in grid units for a rendered size: 16 → 2.25, 20 → 2, 24+ → 1.75. */
export function logStroke(size: number): number {
  return size <= 16 ? 2.25 : size <= 20 ? 2 : 1.75
}
