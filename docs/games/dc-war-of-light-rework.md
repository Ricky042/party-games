# War of Light: the keyword rework (built in Balanced only)

Settled with the user in one long talk on 2026-12-08. **Built the same day in War of Light Balanced only** (#604, #605; see `dc-wol-balanced.md`); original War of Light is untouched (`dc-war-of-light.md`). Since 2026-12-09 (#606) Balanced also has 18 new Super-Villains (owned in the Battery, Menace) and 12 remade commanders, which supersede the villain and commander parts of this rework there.
The aim: the set runs on discarding and destroying, but destroying was rare, one-way and felt bad on good cards,
Madness was the only way to have a long combo turn (fed by draw-and-discard), and the Crypt keywords (Tithe,
Delirium) switched on for good and fed the runaway leader.

## Two sides of three colours

| Side | Colours | Shared keywords |
| --- | --- | --- |
| Discard | Yellow, Blue, Black | Surveil |
| Destroy | Red, Green, White | Entomb, Ember |

Green replaces Violet (Star Sapphires leave the set). One main keyword per colour; the shared ones are the side's
way in (and, on the destroy side, its payoff and slow way back).

| Colour | Main keyword |
| --- | --- |
| Yellow | Madness (kept) |
| Blue | Recall (new) |
| Black | Undying (updated) |
| Red | Delve (new) |
| Green | Will (new) |
| White | Resurrect (kept) |

## Keywords

- **Madness** (kept). Madness set off while you draw your new hand at the end of your turn waits and happens at the
  start of your next turn (so Recall's discards aren't wasted).
- **Surveil N** (kept), on Yellow, Blue and Black.
- **Recall N** (Blue; the old Dredge, moved and turned into a discard). When you draw your new hand at the end of your
  turn, you may discard the top N cards of your deck instead of drawing one card; if you do, put this card from your
  discard pile into your hand. Asked once a turn, at that draw only.
- **Undying** (Black, updated). Once each turn you may play this from your discard pile, as now. Each time you
  discard a card on your turn, you may also play one more Undying card from your pile. Each Undying card plays at
  most once a turn.
- **Delve** (Red). Choose one: the card's plain effect, or Delve. Delve: destroy any number of cards costing 1 or more
  from your discard pile; the effect goes by their total cost, in steps printed on the card (e.g. 4+ / 8+), the top
  step the most it can give. Starters and Weaknesses can't be Delved. Never lowers a cost (so no cheap
  Super-Villains); Power from it is small.
- **Will** (Green). Each time one or more of your cards are destroyed, gain 1 Will (at most 10). It stays from turn to
  turn. Green cards are a plain effect, or spend Will for a bigger one (*Will 3: +4 Power*). One per destroy, not per
  card.
- **Resurrect N** (White, kept): put a card costing N or less from a Crypt into your hand.
- **Entomb N** (shared, destroy side). Put a card costing N or less from the Line-Up into your Crypt; it counts as
  destroyed (Will, Ember). Keep N low (2 to 4) and the keyword not too common: it is a gain without Power.
- **Ember** (shared, destroy side). When this is destroyed, its effect happens. When you reshuffle, you may shuffle it
  back from your Crypt into your deck. An Entombed Ember card goes off at once and can join your deck at the next
  reshuffle.
- **Black Lanterns** (every colour). The first time one is destroyed it flips and stays in your Crypt; it gains Evolve
  as it enters the Crypt (so Resurrect takes it with its counters). At your next reshuffle you may shuffle it back.
  Every later destruction the same, +1 Evolve each time.

Cut: Mill (Tide), Delirium, Devour, Dredge (as it was), Tithe. Rejected along the way: Vigil, Rebound, Longing,
Crystal, Channel, Casualty, Afterglow, Ghosts, Kindling, Vow, Conjure tokens, Cull, Dismantle, "only destroyed cards
score", paying 1 Power to clear a Weakness, twist cards (for now).

## Card types and rules

- **Constructs**: Ongoing cards on every colour; they stay in play and work every turn. 3 slots: playing a 4th
  destroys one of the three (a destroy: Will, Ember). No Dismantle text.
- **Locations** stay separate, permanent, not destroyable, outside the slots.
- **The Battery**: each card is played or charged into the Battery, nothing more.
- **No reshuffle in the middle of a turn** (as Saltroad, Crucible and Gotham): an empty deck draws nothing until
  your new hand. No loops inside a turn.
- **Less draw-and-discard** across the set; long turns come from Constructs, Undying and saved Will instead.
- **Every card of a colour carries its keyword** where it can.
- **Scoring** stays as it is.

## Commanders

- Unlocked by what is in your deck (every card you own outside the Crypt), e.g. *Sinestro: 3 Madness cards*. The
  screen shows progress.
- Several players may have the same commander; each still pays the call cost.
- Calling clears all your Punches and Vulnerabilities from the game (not to the Crypt). Weaknesses stay.

## Open

- Built (#604, #605): the cards (every colour, Green from scratch), the step numbers, Entomb's N, the keyword counts, which commander unlocks from what.
- Still open: bots (encoder ready, not training: the user will tweak numbers first); play on phones; twist cards per keyword (later, the user's call).

## Next: Brightest Day (2026-12-11, a proposal)

The user's next rulings, drawn up as a brand new set to vote on (`tools/wol/brightest.mjs`, the artifact's Brightest Day tab, decision 646); not built:

- **Mid-turn reshuffles come back** ("it just makes the game more fun; we'll balance more later").
- **Recall N, reworded:** at your end-of-turn draw you may put this from your discard pile into your hand instead of drawing one card; if you do, at the **start of your next turn** discard the top N of your deck. (Madness no longer needs to wait.)
- **Each colour self-contained:** the same kit of roles in every colour (Enabler, Outlet, Payoff, Fuel, Engine, Finisher), each filled its own way; **Fuel feeds the keyword** (Delve wants a full pile, Will wants destroys), not plain draw. Payoffs count this turn only.
