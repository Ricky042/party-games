// Drawn SVG icons on a 24-unit grid (HANDOFF_unified.md Appendix A). No emoji in the UI.
// Final handoff: synced with Direction A's icon sheet (A-Icons) and screens (A-S01..S25, A-Motion).
// Every original name is kept. Changed and added icons carry a comment; see icons-delta.md.
// A's sheets flatten <rect rx>, filled dots and <circle> into bare paths; where another A screen
// (A-Day, A-Play, A-Reveal, A-S14) still draws the original primitives, the original is kept.
export const ICON_PATHS: Record<string, string> = {
  clocktower: "<path d=\"M7 21V9.5L12 3l5 6.5V21\"/><path d=\"M4 21h16\"/><circle cx=\"12\" cy=\"12.5\" r=\"2.6\"/><path d=\"M12 11.2v1.3l.9.6\"/><path d=\"M10.2 21v-3.2a1.8 1.8 0 0 1 3.6 0V21\"/>",
  // ADDED (BMR round, final_A/bmr): Bad Moon Rising's emblem, the pair to `clocktower`: the same tower, a bell where
  // the clock is, and the moon rising beside it.
  badMoonRising: "<path d=\"M5 21V9.5L10 3l5 6.5V21M2.5 21h19M8.2 21v-3.2a1.8 1.8 0 0 1 3.6 0V21M8.4 14h3.2M8.9 14c0-2 .4-3 1.1-3s1.1 1 1.1 3M19.3 2.3A4 4 0 1 0 22.6 9.1a3.2 3.2 0 0 1-3.3-6.8z\"/>",
  // ADDED (7 Wonders Duel, final_A/sevenwonders): two wonders facing each other, a column and a pyramid, on one ground line.
  duel: "<path d=\"M2.5 20.5h19M3.5 5.5h6M4.2 5.5v1.6h4.6V5.5M5.3 7.1v11.4M7.7 7.1v11.4M3.8 18.5h5.4M12 18.5L16.75 6l4.75 12.5M14.3 12.4h4.9M13.1 15.5h7.3\"/>",
  // ADDED (Harmonies, final_A/harmonies): three hexes of a landscape, a peak, waves and a leaf in them.
  harmonies: "<path d=\"M13.9 12.6L11.65 16.5L7.15 16.5L4.9 12.6L7.15 8.7L11.65 8.7zM20.65 16.5L18.4 20.39L13.9 20.39L11.65 16.5L13.9 12.6L18.4 12.6zM20.65 8.7L18.4 12.6L13.9 12.6L11.65 8.7L13.9 4.81L18.4 4.81zM14.3 10.6c0-2.3 1.5-3.7 3.7-3.7 0 2.3-1.5 3.7-3.7 3.7zM14.3 10.6l1.9-1.9M7 14l2.4-3.2 2.4 3.2M13.6 17c.85-.7 1.7.7 2.55 0s1.7-.7 2.55 0\"/>",
  // ADDED (coming soon, a stand-in until design draws it): Wingspan Pocket, a feather.
  wingspan: "<path d=\"M3.5 20.5l4-4M19.5 4.5C11 4.5 7.5 9.5 7.5 16.5c7 0 12-3.5 12-12zM7.5 16.5l8-8M10.2 13.8h3.6M12.4 11.6h3.4\"/>",
  // ADDED (Heat: Pedal to the Metal): a speedometer, the needle in the red.
  heat: "<path d=\"M3.8 17A8.5 8.5 0 1 1 20.2 17M12 15.4l4.2-5.2M12 6.6v1.4M6.6 9.4l1 1M17.4 9.4l-1 1M9 20.5h6\"/>",
  lastLight: "<path d=\"M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 7.6c1.7 1.8 2.4 3.2 2.4 4.4a2.4 2.4 0 0 1-4.8 0c0-1.2.7-2.6 2.4-4.4zM12 19.8v2.2M12 2v2.2\"/>",
  // ADDED (Crucible): an alembic, its round flask, the still-head and the beak dripping.
  crucible: "<path d=\"M7.6 9.6A5.5 5.5 0 1 0 10.4 9.6M7.6 9.6V7M10.4 9.6V7M6.6 7h4.8M6.9 7a2.1 2.1 0 0 1 4.2 0M10.8 5.6l8.4 4.4v1.6M4.4 15.6h9.2M19.2 14.2v.01\"/>",
  // ADDED (Tend): a sprout with two leaves growing from a ruled furrow.
  tend: "<path d=\"M12 20.5V11M12 11c0-3.2-2-5-5.2-5 0 3.2 2 5 5.2 5zM12 14c0-2.6 1.7-4.2 4.6-4.2 0 2.6-1.7 4.2-4.6 4.2zM3.5 20.5h17M6 17.5l1.6 1.6M7.6 17.5L6 19.1\"/>",
  // ADDED (coming soon, a stand-in until design draws it): the DC Deck-Building Game, a comic starburst.
  dc: "<path d=\"M9 5.6L3.6 6.8L6.6 20.6L9 20.1M9 3.5h10.5v17H9zM14.25 7.70L15.05 10.61L17.97 9.85L15.85 12.00L17.97 14.15L15.05 13.39L14.25 16.30L13.45 13.39L10.53 14.15L12.65 12.00L10.53 9.85L13.45 10.61Z\"/>",
  neuromod: "<path d=\"M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z\"/><path d=\"M6.8 12c1.6-2.4 3.3-3.4 5.2-3.4s3.6 1 5.2 3.4c-1.6 2.4-3.3 3.4-5.2 3.4S8.4 14.4 6.8 12z\"/><circle cx=\"12\" cy=\"12\" r=\"1.5\" fill=\"currentColor\"/>",
  brush: "<path d=\"M20 3.5l-8.2 8.2\"/><path d=\"M11.8 11.7c-1.7-.4-3.4.5-3.8 2.3-.3 1.3-.9 2-2.3 2.5 2.6 1.3 5.6.8 6.6-1.3.6-1.2.3-2.6-.5-3.5z\"/><path d=\"M3 20.5c1.4-1 2.8-1 4.2 0M11 20.5c1.4-1 2.8-1 4.2 0\"/>",
  // CHANGED (A-Icons, A-Play): the three window dots under the dome are gone; hull, dome and legs unchanged.
  saucer: "<ellipse cx=\"12\" cy=\"13.5\" rx=\"9.5\" ry=\"3.4\"/><path d=\"M7.3 12.4a4.7 4.7 0 0 1 9.4 0\"/><path d=\"M8 19.5l-1.2 1.8M16 19.5l1.2 1.8M12 17v3.5\"/>",
  pin: "<path d=\"M12 21.2s-6.2-6.4-6.2-11.1a6.2 6.2 0 0 1 12.4 0c0 4.7-6.2 11.1-6.2 11.1z\"/><circle cx=\"12\" cy=\"10\" r=\"2.3\"/>",
  doors: "<rect x=\"3\" y=\"4.5\" width=\"7.5\" height=\"16\" rx=\".8\"/><rect x=\"13.5\" y=\"4.5\" width=\"7.5\" height=\"16\" rx=\".8\"/><circle cx=\"8.6\" cy=\"13\" r=\".7\" fill=\"currentColor\"/><circle cx=\"15.4\" cy=\"13\" r=\".7\" fill=\"currentColor\"/>",
  // CHANGED (A-Icons, A-Play): nose triangle removed; cranium, eyes and teeth unchanged.
  skull: "<path d=\"M5 11.5a7 7 0 0 1 14 0v3l-2 1.2v3.3H7v-3.3l-2-1.2z\"/><circle cx=\"9.3\" cy=\"11.8\" r=\"1.6\"/><circle cx=\"14.7\" cy=\"11.8\" r=\"1.6\"/><path d=\"M10 19v-2M12 19v-2M14 19v-2\"/>",
  // CHANGED (A-S02 Werewolf emblem, = games.ts emblemPath): the two falling strokes under the crescent are gone.
  moon: "<path d=\"M16.5 17.8A7.8 7.8 0 0 1 9.2 4.1a8 8 0 1 0 10.6 10.6 7.7 7.7 0 0 1-3.3 3.1z\"/>",
  bubble: "<path d=\"M4 5.5h16v10H11l-4.5 3.5v-3.5H4z\"/><path d=\"M8.5 10.5h1M12 10.5h1M15.5 10.5h.01\"/>",
  wink: "<path d=\"M3 12s3.3-5.5 9-5.5S21 12 21 12s-3.3 5.5-9 5.5S3 12 3 12z\"/><path d=\"M9 12.3c1.8 1.3 4.2 1.3 6 0\"/>",
  mask: "<path d=\"M5 4.5h14v6.5a7 7 0 0 1-14 0z\"/><path d=\"M8.5 9.5h1.5M14 9.5h1.5\"/><path d=\"M9 14c1.8 1.4 4.2 1.4 6 0\"/>",
  question: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1.1.9-1.1 1.6v.5\"/><circle cx=\"12\" cy=\"16.9\" r=\".5\" fill=\"currentColor\"/>",
  logo: "<path d=\"M6 3.5h8.5l4 4v13H6z\"/><path d=\"M14.5 3.5v4h4\"/><path d=\"M9.3 11.5l2.7 3.6 2.7-3.6\"/>",
  card: "<rect x=\"6\" y=\"3.5\" width=\"12\" height=\"17\" rx=\"2\"/><path d=\"M9 7.5h2\"/>",
  roles: "<rect x=\"8.5\" y=\"3.5\" width=\"11\" height=\"15\" rx=\"2\"/><path d=\"M5.8 6.6l-1.3.4a1.5 1.5 0 0 0-1 1.8l3 11a1.5 1.5 0 0 0 1.8 1l6.2-1.7\"/>",
  book: "<path d=\"M12 6.5c-2-1.6-4.7-2-8-1.5v14c3.3-.5 6 0 8 1.5 2-1.5 4.7-2 8-1.5V5c-3.3-.5-6-.1-8 1.5z\"/><path d=\"M12 6.5v14\"/>",
  sliders: "<path d=\"M4 7h9M17 7h3M4 17h3M11 17h9\"/><circle cx=\"15\" cy=\"7\" r=\"2\"/><circle cx=\"9\" cy=\"17\" r=\"2\"/>",
  back: "<path d=\"M14.5 5.5L8 12l6.5 6.5\"/>",
  share: "<path d=\"M12 3.5v11M8 7.5l4-4 4 4\"/><path d=\"M6 11.5v8h12v-8\"/>",
  check: "<path d=\"M5 12.5l4.5 4.5L19 7.5\"/>",
  close: "<path d=\"M6 6l12 12M18 6L6 18\"/>",
  plus: "<path d=\"M12 5v14M5 12h14\"/>",
  minus: "<path d=\"M5 12h14\"/>",
  person: "<circle cx=\"12\" cy=\"8\" r=\"3.5\"/><path d=\"M5 20c.8-3.7 3.5-5.5 7-5.5s6.2 1.8 7 5.5\"/>",
  leave: "<path d=\"M14 4.5h4.5v15H14\"/><path d=\"M10 8l-4 4 4 4M6 12h9.5\"/>",
  // CHANGED (A-Icons "Dev tools", A-S01/S02): antennae removed; body and legs unchanged.
  bug: "<path d=\"M8.5 9.5a3.5 3.5 0 0 1 7 0v4.5a3.5 3.5 0 0 1-7 0z\"/><path d=\"M4 12.5h4.5M15.5 12.5H20M5 7.5l3.5 2M19 7.5l-3.5 2M5 18l3.5-2M19 18l-3.5-2\"/>",
  flask: "<path d=\"M9.5 3.5h5M10.5 3.5v6L5 19a1.3 1.3 0 0 0 1.1 2h11.8A1.3 1.3 0 0 0 19 19l-5.5-9.5v-6\"/><path d=\"M7.5 15h9\"/>",
  chevron: "<path d=\"M9.5 5.5L16 12l-6.5 6.5\"/>",
  down: "<path d=\"M6 9.5l6 6 6-6\"/>",
  alert: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7.5v6\"/><circle cx=\"12\" cy=\"16.6\" r=\".6\" fill=\"currentColor\"/>",
  good: "<circle cx=\"12\" cy=\"12\" r=\"6.5\"/><circle cx=\"12\" cy=\"12\" r=\"2\" fill=\"currentColor\"/>",
  evil: "<path d=\"M4 6.5l3.5 2.2L12 5l4.5 3.7L20 6.5 12 19.5z\" fill=\"currentColor\" stroke=\"none\"/>",
  hand: "<path d=\"M8 12.5V6.8a1.4 1.4 0 0 1 2.8 0v4.7M10.8 11.2V5.3a1.4 1.4 0 0 1 2.8 0v5.9M13.6 11.2V6.3a1.4 1.4 0 0 1 2.8 0v7.2c0 4-2.3 7-6 7-2.6 0-4-1.3-5.5-3.8l-1.6-2.8a1.4 1.4 0 0 1 2.3-1.5L8 14.5\"/>",
  eye: "<path d=\"M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
  shroud: "<path d=\"M5 4h14v10l-7 6-7-6z\" fill=\"currentColor\" stroke=\"none\"/>",
  rose: "<path d=\"M12 3.5c-3.2 0-5.3 2.2-5.3 5 0 2.8 2.3 4.7 5.3 4.7s5.3-1.9 5.3-4.7c0-2.8-2.1-5-5.3-5z\"/><path d=\"M12 6.4c-1.5 0-2.5 1-2.5 2.2 0 1.2 1 2 2.3 2 1.1 0 1.9-.7 1.9-1.6 0-.8-.6-1.3-1.4-1.3\"/><path d=\"M12 13.2V21\"/><path d=\"M12 17.6c.4-1.9 2-3.1 4.2-3.1-.4 1.9-2 3.1-4.2 3.1z\"/>",

  // ── Direction A small emblems: the 20 px detail level from A-Icons ("read at 20 px in the top strip"). Icon picks these automatically at size <= 20 (see SMALL_VARIANT).
  // ADDED (A-Icons 20 px, A-Components top strip): tower, base and clock ring; no hands, no door.
  clocktowerSmall: "<path d=\"M7 21V9.5L12 3l5 6.5V21\"/><path d=\"M4 21h16\"/><circle cx=\"12\" cy=\"12.5\" r=\"2.6\"/>",
  // ADDED (BMR round): the tower and the moon; no door, no bell.
  badMoonRisingSmall: "<path d=\"M5 21V9.5L10 3l5 6.5V21M2.5 21h19M19.3 2.3A4 4 0 1 0 22.6 9.1a3.2 3.2 0 0 1-3.3-6.8z\"/>",
  // ADDED (A-Icons 20 px): hexagon only.
  // ADDED (7 Wonders Duel): the column and the pyramid, no courses, for 20 px and under
  dcSmall: "<path d=\"M7 3.5h10v17H7zM12.00 7.90L12.80 10.61L15.55 9.95L13.60 12.00L15.55 14.05L12.80 13.39L12.00 16.10L11.20 13.39L8.45 14.05L10.40 12.00L8.45 9.95L11.20 10.61Z\"/>",
  duelSmall: "<path d=\"M2.5 20.5h19M3.5 5.5h6M5.3 5.5v13M7.7 5.5v13M12 20.5L16.75 6l4.75 14.5\"/>",
  // ADDED (Tend): the sprout alone, for 20 px and under
  tendSmall: "<path d=\"M12 20.5V11M12 11c0-3.2-2-5-5.2-5 0 3.2 2 5 5.2 5zM12 14c0-2.6 1.7-4.2 4.6-4.2 0 2.6-1.7 4.2-4.6 4.2zM4 20.5h16\"/>",
  // ADDED (Harmonies): the three hexes alone, for 20 px and under
  harmoniesSmall: "<path d=\"M13.9 12.6L11.65 16.5L7.15 16.5L4.9 12.6L7.15 8.7L11.65 8.7zM20.65 16.5L18.4 20.39L13.9 20.39L11.65 16.5L13.9 12.6L18.4 12.6zM20.65 8.7L18.4 12.6L13.9 12.6L11.65 8.7L13.9 4.81L18.4 4.81z\"/>",
  neuromodSmall: "<path d=\"M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z\"/>",
  // ADDED (A-Icons 20 px): hull and dome, no legs.
  saucerSmall: "<ellipse cx=\"12\" cy=\"13.5\" rx=\"9.5\" ry=\"3.4\"/><path d=\"M7.3 12.4a4.7 4.7 0 0 1 9.4 0\"/>",
  // ADDED (A-Icons 20 px): pin outline, no inner ring.
  pinSmall: "<path d=\"M12 21.2s-6.2-6.4-6.2-11.1a6.2 6.2 0 0 1 12.4 0c0 4.7-6.2 11.1-6.2 11.1z\"/>",
  // ADDED (A-Icons 20 px): brush without the ground strokes.
  brushSmall: "<path d=\"M20 3.5l-8.2 8.2\"/><path d=\"M11.8 11.7c-1.7-.4-3.4.5-3.8 2.3-.3 1.3-.9 2-2.3 2.5 2.6 1.3 5.6.8 6.6-1.3.6-1.2.3-2.6-.5-3.5z\"/>",
  // ADDED (A-Icons 20 px): two doors, no knobs.
  doorsSmall: "<rect x=\"3\" y=\"4.5\" width=\"7.5\" height=\"16\" rx=\".8\"/><rect x=\"13.5\" y=\"4.5\" width=\"7.5\" height=\"16\" rx=\".8\"/>",
  // ADDED (A-Icons 20 px): cranium outline only.
  skullSmall: "<path d=\"M5 11.5a7 7 0 0 1 14 0v3l-2 1.2v3.3H7v-3.3l-2-1.2z\"/>",

  // ── Direction A tier-2 / tier-3 game icons (A-Icons, A-S18..S23).
  // ADDED (A-Icons "The Mole", A-S19 SpyMole): hat brim and dark glasses.
  mole: "<path d=\"M5 10c0-3 3-5 7-5s7 2 7 5M3 10h18\"/><circle cx=\"8\" cy=\"14\" r=\"2\"/><circle cx=\"16\" cy=\"14\" r=\"2\"/><path d=\"M10 14h4\"/>",
  // ADDED (A-Icons, A-S18 SpyCard): Spyfall location.
  submarine: "<path d=\"M3 14c0-2.5 3-4 9-4s9 1.5 9 4-3 4-9 4-9-1.5-9-4z\"/><path d=\"M10 10V7h3\"/><path d=\"M7 14v.01M11 14v.01M15 14v.01\"/>",
  // ADDED (A-Icons): Spyfall location, steaming mug.
  diner: "<path d=\"M5 10h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z\"/><path d=\"M16 11.5h1.5a2 2 0 0 1 0 4H16\"/><path d=\"M9 4c-1 1.5 1 2 0 3.5M13 4c-1 1.5 1 2 0 3.5\"/>",
  // ADDED (A-Icons "Ski lodge"): Spyfall location, peaks and a ski track.
  skiLodge: "<path d=\"M3 19l6-10 3 4 3-5 6 11z\"/><path d=\"M7 13l2 1.5\"/>",
  // ADDED (A-Icons): Spyfall location, square cross.
  hospital: "<path d=\"M4 4h16v16H4z\"/><path d=\"M12 8v8M8 12h8\"/>",
  // ADDED (A-Icons): Spyfall location, big top with pennant.
  circus: "<path d=\"M3 20l9-15 9 15z\"/><path d=\"M12 5v15M12 3v2M12 3h3.5\"/>",
  // ADDED (A-Icons): Spyfall location, paper plane.
  airplane: "<path d=\"M3 13l18-7-5 14-3.5-5.5z\"/><path d=\"M12.5 14.5L21 6\"/>",
  // ADDED (A-Icons): What On Earth team, alien head.
  aliens: "<path d=\"M12 3c4.5 0 7 3 7 7 0 5-4 10-7 10s-7-5-7-10c0-4 2.5-7 7-7z\"/><path d=\"M8 10.5c1 1.5 2.5 2 3 1.5M16 10.5c-1 1.5-2.5 2-3 1.5\"/>",
  // ADDED (A-Icons): What On Earth team, person with speech flag.
  // ADDED (Duel for Middle-earth, final_A/lotr/svg/home/emblem-small.svg): a beacon lit on a peak, filled as design drew it.
  lotr: "<path d=\"M2 21L9 10l3 4 4-6 6 13z\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M16 1c2 2 3 3.5 3 5a3 3 0 0 1-6 0c0-1.3 1-2.3 1.5-3 0 1 .5 1.5 1 1.5 0-1.5-.5-2.5.5-3.5z\" fill=\"currentColor\" stroke=\"none\"/>",
  humans: "<circle cx=\"9\" cy=\"8\" r=\"3\"/><path d=\"M4 20c.5-3.5 2.5-5.5 5-5.5s4.5 2 5 5.5\"/><path d=\"M14 4h7v5h-3l-2 2V9h-2z\"/>",
  // ADDED (A-Icons "The Fake", A-S23 FAFake): question mark over a wavering line.
  fake: "<path d=\"M3 17c2-3 4-3 6-1M14 16c2-2 4-2 6 0\"/><path d=\"M9.5 5.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.4v.8\"/><path d=\"M12 13v.01\"/>",
  // ADDED (A-Icons, tier 3 Two Rooms): star on a plinth; shown in good blue.
  president: "<path d=\"M12 3l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 8.2l5-.7z\"/><path d=\"M6 21h12\"/>",
  // ADDED (A-Icons, tier 3 Two Rooms): bomb with lit fuse; shown in evil red.
  bomber: "<circle cx=\"10\" cy=\"14\" r=\"6\"/><path d=\"M14.5 9.5L17 7M17 7l1-1M19 4l.5-.5M20 6.5h1M18 3V2\"/>",

  // ADDED (What's new): a four-point star with a small spark, for Home's What's new button.
  spark: "<path d=\"M11 3l1.9 5.6L18.5 10.5l-5.6 1.9L11 18l-1.9-5.6L3.5 10.5l5.6-1.9z\"/><path d=\"M19 3v4M17 5h4\"/>",

  // ── Other A additions.
  // ADDED (A-Motion #5 "Locked in. Wait for dawn."): padlock for a locked-in night choice.
  lock: "<path d=\"M6 11h12v9H6z\"/><path d=\"M8.5 11V8a3.5 3.5 0 0 1 7 0v3\"/>",
  // ADDED (alias): same drawing as `bubble`; games.ts PlannedEmblemId uses the id "speech" (Charades).
  speech: "<path d=\"M4 5.5h16v10H11l-4.5 3.5v-3.5H4z\"/><path d=\"M8.5 10.5h1M12 10.5h1M15.5 10.5h.01\"/>",
}

export type IconName = keyof typeof ICON_PATHS

/** Emblems with a lighter 20 px drawing (A-Icons). `Icon` swaps to it at size <= 20 unless detail="full". */
export const SMALL_VARIANT: Record<string, IconName> = {
  clocktower: 'clocktowerSmall', badMoonRising: 'badMoonRisingSmall', neuromod: 'neuromodSmall', saucer: 'saucerSmall', pin: 'pinSmall',
  brush: 'brushSmall', doors: 'doorsSmall', skull: 'skullSmall', harmonies: 'harmoniesSmall', duel: 'duelSmall', dc: 'dcSmall', tend: 'tendSmall',
}

export function Icon({
  name, size = 24, color, strokeWidth = 1.75, style, detail = 'auto',
}: {
  name: IconName
  size?: number
  color?: string          // defaults to currentColor
  strokeWidth?: number
  style?: React.CSSProperties
  /** 'auto' (default): emblems use their SMALL_VARIANT at size <= 20. 'full': always the full drawing. */
  detail?: 'auto' | 'full'
}) {
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size} fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden
      style={{ flex: 'none', display: 'block', color, ...style }}
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[detail === 'auto' && size <= 20 ? (SMALL_VARIANT[name] ?? name) : name] }}
    />
  )
}
