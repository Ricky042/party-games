# Prey-Themed BotC Script — Design Doc

Status: **brainstorming**, no code written yet. Third script alongside Trouble Brewing and Bad
Moon Rising. This file is the living record — update it as decisions get made, don't let it drift
from the conversation.

---

## Core mechanic: Neuromods

A resource/upgrade layer that sits on top of normal roles and abilities (every player still has a
role with a base ability, same as TB/BMR).

- Every player starts with **1 neuromod** and at **upgrade tier 0**.
- During the day, a player may spend neuromods to install upgrades, climbing tier 0 → 1 → 2 → 3.
- Each role has its own **bespoke 3-tier upgrade path** (tier 1/2/3 each extend that role's
  specific ability — decided over "universal tree" after discussion; see Decisions Log).
- **Supply is scarce by design.** Total neuromods in the game = starting 1-per-player, plus
  whatever gets minted. Nothing regenerates on a timer.
  - **Death transfer**: a dying player may will any unspent neuromod(s) to a living player of
    their choice.
  - **Minting**: exactly one Townsfolk role and one Minion role can create a brand-new neuromod
    (for themselves or as a gift). This makes minters a high-value kill/protect target.
- **The demon scales with a global tally** of every neuromod installed by anyone, good or evil —
  not just evil's installs. This is deliberate tragedy-of-the-commons tension: town's own
  power-ups feed the thing hunting them. Thematically: "Typhon activity draws the Nightmare,"
  matching Prey's own escalating-threat logic.
- **The tally is a visible counter** everyone can see, so town can make informed trade-offs about
  when it's worth upgrading vs. holding back.

## Decisions log

| Question | Decision |
|---|---|
| Universal power tree vs. per-role bespoke trees | **Full bespoke** — every role gets unique tier 1/2/3, tied to its own ability. Biggest content lift of the options discussed, but most authentic to how BotC roles normally work. |
| How is new supply created (beyond starting 1 each + death transfer) | **Minting** — one Townsfolk role + one Minion role can mint new neuromods. No flat per-cycle drip. |
| What feeds demon strength | **Global tally** — every install, any alignment, counts. |
| Is the tally visible to players | **Yes**, visible counter. |

## Decisions log (continued)

| Question | Decision |
|---|---|
| Roster size for v1 | **Full TB-sized**: 13 Townsfolk / 4 Outsiders / 4 Minions / 1 Demon (~22 roles). |
| Reuse TB/BMR roles at all | **No.** No role is a reskin of any TB/BMR role (no Empath/Monk/Chef-with-new-flavor-text). Broad genre shapes (protection, info-gathering, one-shot) may still appear, but the specific trigger/mechanism/cost must be original — and **at least half the roster** must use mechanisms with no equivalent in TB/BMR at all (leaning on the neuromod economy itself, mimicry-as-targeting-redirection, memory alteration, etc.). This superseded the first "archetype equivalent" skeleton draft below it. |
| How much of the roster should directly touch the neuromod economy | **A minority, deliberately.** v2/v3 drifted into 7+ of 13 Townsfolk reading/writing tiers or the tally directly — too homogeneous compared to BMR's model (many "prevent death" roles, each via a genuinely different mechanism). Fixed in v4: only **4 Townsfolk** stay neuromod-core (each doing something distinct with it — mint/audit, passive targeting-softener, one-shot decoy, one-shot tier-strip), the other 9 use classic BotC verbs (info/protection/nomination effects) via original triggers, and **no two roles share a mechanism**, mirroring BMR's variety-within-a-theme discipline. |
| What do Outsider upgrade tiers actually do | **They remove the drawback, they don't grant power.** An Outsider's base ability *is* their flaw (same as vanilla BotC); tier 1/2/3 each peel back one layer of that specific flaw, until tier 3 leaves them a plain good player with no special ability — same ceiling as any vanilla Outsider, just without the liability. The reason it's a real choice, not a freebie: every install feeds the shared tally *and* raises their own tier, which is what makes The Nightmare target you. Fixing yourself costs the table a step toward the next strength band, and paints a bigger target on your own back. |
| Townsfolk/Outsider naming convention | **BotC-style descriptive nouns** (Empath/Recluse/Chef-style), not character names — renamed in v4. Minions/Demon keep evocative names since they were never personal names to begin with. The "Morgan Yu" outsider was renamed to **Amnesiac** in v5 to match. |
| Minion-side minting, post-Weaver-redesign | **Reverted in v6.** v5 tried replacing Weaver's force-install/mint with a conversion effect, which dropped evil's minter. User asked to revert Weaver back to the v4 force-install/mint version, so Weaver is the Minion minter again — symmetric with Handler. |
| Outsider redesign (v6 → v7 → v8) | v6 replaced Test Subject/Contaminated/Liability with Static/Silencer/Flatline (personal inconveniences, not team-wide costs). v7 replaced those with Overload/Fallout/Sabotage (severe, structural, Klutz/Plague-Doctor-style). v8 replaced **Fallout** once more, with **Blindspot** — Fallout's flaw only existed if she chose to install, so never upgrading (becoming a powerless plain townsfolk) fully neutralized it; Blindspot's downside is tied to being alive, not to her choices, so there's no opt-out. |
| What "hard confirm" actually means | **Clarified in v8.** It specifically means a public, unbluffable proof of alignment (Virgin is the reference case — costs a death, but the result is a guaranteed-good reveal to the whole table). It does **not** mean any ability that yields a solid, concrete fact — private info like "who visited this player" or "swap who's targeted" is fine, and is preferred over vague/fuzzy reads (the earlier Hunch attempt was rejected for being mushy, not for being too informative). Scanner and Profiler's yes/no facts don't publicly prove alignment, so under this clarified rule they likely don't need changing — flagged as still-open rather than assumed fine. |
| Amnesiac rework (v7 → v8) | v7 let her become any role not held by a living player. v8 simplified to the exact spec given: once per game, at night, choose a **dead** player and become their role and alignment (fresh at tier 0). No Demon exclusion — becoming the new Demon via a dead Demon's identity is an intended possibility. |
| Prey-themed renaming pass (v10) | Renamed the 13 Townsfolk + 4 Outsiders to Prey-specific terminology (Technician, Escort, Psychologist, Overseer, Psychoscope, Cloak, Volunteer, Surveyor, Analyst, Recycler, Nullwave, Uplink; Transfusion, Malfunction, Cryptographer, Recoded) — mechanisms unchanged, names only. Minions (Weaver/Mimic/Telepath/Phantom) and the Demon (The Nightmare) were left alone since they're already real Prey Typhon names. This is for the in-app implementation — bench candidates are untouched since they aren't part of the official roster. |
| Townsfolk roster locked (v11) | Promoted Custodian/Bulwark/Cartographer/Distiller, cut Cloak/Escort/Psychoscope/Analyst to stay at 13. Distiller's base ability lost its free neuromod-on-drunk (deferred to a future tier upgrade) since it out-produced Technician's own minting. |
| Recycler buffed | Was: strip one tier, refund the neuromod. Now: strip **all** installed tiers, no refund — a much stronger tally-cooldown lever, at the cost of being a harsher, more punishing once-per-game tool rather than a gentle nudge. |

## Open questions (not yet decided)

- Death-transfer edge case: if a player dies holding multiple unspent neuromods, do they all go to
  one chosen heir, or can they be split across multiple heirs? Default assumption until decided:
  all unspent neuromods bundle to a single chosen heir.
- Exact demon strength thresholds (see Demon section below) — proposed numbers need playtesting/
  tuning once the roster is real.
- Which specific roles are the two minters — proposed below (January for town, a Weaver/Corruptor
  for evil) but not finalized.
- Whether "install a neuromod" is itself public knowledge (someone leveled up, not known who) or
  fully private (only the global tally count is shared, not who contributed to it).

## The Demon: "The Nightmare"

Prey's actual in-fiction stalker enemy — its hunting intensity scales with how much the player has
used Typhon powers, which maps directly onto the global neuromod tally. No need for BMR-style demon
variety (Zombuul/Pukka/Shabaloth/Po) — the tally already gives one demon a wide dynamic range
across a single game.

**Targeting rule is novel, not a reskin of Imp's free choice**: the Nightmare does not choose its
own kill target. Each night it automatically kills whichever living player currently holds the
**highest total installed tier** (ties broken by the Nightmare's choice among tied players). This
makes installing upgrades itself the danger, not just a side cost — town has to weigh "get stronger"
against "become the Nightmare's next target," which is the central tension the whole script is
built around.

Strength bands, scaled to the global tally relative to player count (tune during playtesting):

- **Band 0** (tally < ⅓ of total starting supply): base ability — kills the highest-tier living
  player, as above.
- **Band 1** (tally ≥ ⅓): gains one extra read — e.g. learns which player (if any) protected its
  target that night.
- **Band 2** (tally ≥ ⅔): kills the two highest-tier living players (ties broken by its choice).
- **Band 3** (tally ≥ full starting supply, i.e. the station has fully "gone Typhon"): kills bypass
  all protection effects.

Thresholds are expressed as fractions of total starting supply (not fixed counts) so they scale
automatically with player count without separate tuning per table size.

## Minter roles

- **Townsfolk minter — "Handler"** (was "January"): can mint a new neuromod and gift it to another
  player, or audit a player's exact tier instead. High-value protect target for town, high-value
  kill target for evil.
- **Minion minter — "Weaver"**: force-installs a neuromod into an unwilling player, feeding the
  global tally without their consent — flavored as "weaving corrupted power into" the target.
  (v5 briefly replaced this with a conversion effect; reverted back to this version in v6 per
  request.)

## Outsiders — "manageable via neuromods" theme

Headline feature: Outsider drawbacks become softenable through that Outsider's own bespoke upgrade
tiers. Critically, **the tiers remove the drawback — they never grant new power** (see Decisions
Log: "What do Outsider upgrade tiers actually do"). None of the four are Drunk/Recluse/Butler/Saint
reskins — each drawback's trigger is original (see v4 roster below), even where the broad shape
("sometimes gives bad info," "restricted vote," "a liability if X happens") echoes the genre.

## Roster skeleton v8 (clarifies "hard confirm," reworks Deflector/Informant/Amnesiac, replaces Fallout — supersedes v7)

**"Hard confirm" clarified**: it specifically means a role whose ability, when used, can *publicly
prove alignment* — impossible to bluff, guaranteed-good-forever (Virgin is the reference example,
even though it costs a life to trigger). It does **not** mean "any ability that reveals a solid
fact" — private, concrete, non-alignment-proving info (who someone visited, whether two people are
linked) is fine and, per this round's feedback, actually preferred over vague/fuzzy reads.

Changes from v7: **Deflector** and **Informant** rebuilt around Town-of-Salem-style concrete
tracking/redirection instead of the rejected nomination-trigger and fuzzy-read versions. **Amnesiac**
simplified to the exact spec given: once per game, at night, choose a *dead* player and become their
role and alignment (no "any unclaimed role" complexity, no Demon exclusion — if the chosen dead
player was the Demon, Amnesiac becomes the new one; that's an intended consequence, not an edge case
to guard against). **Fallout replaced with Blindspot** — Fallout's flaw only manifested if she chose
to install, so the obvious counterplay was to just never upgrade and sit as a powerless townsfolk;
Blindspot's downside is tied to her mere existence, not her choices, so opting out doesn't help.

**Still open, unresolved**: Scanner and Profiler are still classic hard-facts (Yes/No role match,
same/different alignment) — not public alignment-proofs under the clarified definition, so they may
not need changing at all now. Flagging rather than touching, since the clarified rule may already
consider them fine.

## Roster skeleton v11 (Townsfolk roster locked at 13 — supersedes v9's Townsfolk table)

**Roster is now locked.** Four bench Townsfolk (Custodian, Bulwark, Cartographer, Distiller) are
promoted to official, replacing four existing ones to stay at 13 (matching Trouble Brewing's
shape, so the app keeps reusing TB's player-count setup table unchanged — see Decisions Log).
**Cut**: Cloak, Escort, Psychoscope, Analyst — each was the most redundant member of an
over-represented cluster once the new arrivals were added (Cloak/Escort both overlapped with
Volunteer/Bulwark/Operator's "avoid being the Nightmare's target" territory; Psychoscope/Analyst
were the least interactive of an Informational category about to gain a fourth member in
Cartographer). Outsiders, Minions, and the Demon are unchanged from v9.

**Distiller rebalanced before being promoted.** User's concern: the base ability as designed
(inflict drunk + gain 1 neuromod, every night, uncapped) is a stronger and less-conditional minting
engine than Handler/Technician itself (which has to choose mint *or* audit, not both), risking
runaway currency abundance that undermines the scarcity the whole tally/tension system depends on.
Fixed by dropping the neuromod gain from her base ability entirely — base is now just the drunk
infliction, matching the rest of the drunk-inflicting family. The neuromod-generation idea is
deferred to one of her own tier upgrades instead (not yet designed), where it costs her something
to unlock rather than being free from turn one.

Final locked Townsfolk (13):

| Name | Tag | Base ability |
|---|---|---|
| Technician | NEUROMOD-CORE | Each night, choose a living player: either mint them a free neuromod, or secretly learn their exact current tier. |
| Psychologist | CLASSIC (info) | Each night, choose 2 living players: learn whether they share the same alignment. |
| Overseer | CLASSIC (nomination-block) | Each night, choose a player: they cannot be nominated tomorrow. |
| Volunteer | CLASSIC (protection) | Once per game, choose to substitute yourself as the Nightmare's target instead of whoever it would naturally kill tonight. |
| Surveyor | CLASSIC (info) | Each night, choose a living player: learn how many evil players are seated between the two of you (shorter arc). |
| Recycler | NEUROMOD-CORE | Once per game, publicly choose a player: strip **all** of their installed tiers down to 0. The neuromods spent are lost, not refunded — the global tally drops by the full amount removed. (Buffed from an earlier single-tier, refunded version — see Decisions Log.) |
| Operator | NEUROMOD-CORE (passive) | Your installed tier never counts as more than 1 for the Nightmare's targeting purposes. |
| Nullwave | CLASSIC (redirection) | Each night, choose 2 living players: for the rest of that night, any ability that would target one of them targets the other instead. |
| Uplink | CLASSIC (info) | Each night, choose a living player: learn the identities of everyone who targeted them with a night ability tonight. |
| Bulwark | NEUROMOD-CORE (protection) | Once per game, choose a player: the next time they'd die, they survive instead — but lose all installed tier progress, reset to 0. |
| Cartographer | CLASSIC (info) | Each night, learn how many seats away, and in which direction, the current highest-tier living player is from you — without learning who it is. |
| Custodian | NEUROMOD-CORE | Each night, choose a player: they can't install anything tomorrow, but their next install costs 1 less neuromod. |
| Distiller | CLASSIC (support, inflicts drunk) | Each night, choose a player: they become drunk until dusk. (Neuromod-gain removed from base — see rebalance note above; may return as a tier upgrade.) |

Category tally: Protective 4 (Volunteer, Operator, Nullwave, Bulwark) · Informational 4
(Psychologist, Surveyor, Uplink, Cartographer) · Support/Economy 4 (Technician, Recycler,
Custodian, Distiller) · Disruption 1 (Overseer) · Neuromod-core 5 of 13 (Technician, Recycler,
Operator, Bulwark, Custodian) — still a clear minority, drifted up by one from the "only 4" rule
after this round's swaps; flag if that should be tightened back down.

**Implemented.** `data/roles.ts` now has this exact 13, and the full neuromod economy (currency,
tiers, tally, install UI, death-transfer, minting) plus all 21 non-demon roles' real mechanics and
the Nightmare's real auto-targeting rule are wired into `gameLogic.ts`/`nightInfo.ts`/the Night/Day
screens — see `HANDOFF.md`'s Prey section for the implementation summary and the handful of
scoping simplifications (Telepath, Transfusion, Recoded) flagged there. Tier 1/2/3 upgrades below
remain design-only, not yet implemented.

## Roster skeleton v9 (Outsiders replaced with named real/homebrew roles — supersedes v8)

**Blindspot → Barber** (real Sects & Violets role, given directly with full text — not a TB/BMR
role, no rule conflict). **Overload → Drunk**: after discussing reusing BMR's actual Lunatic ability
for this slot, the user chose to pivot to reusing **Trouble Brewing's actual Drunk** instead — an
explicit, informed exception to the no-TB/BMR-reskin rule (not an oversight; flagged and confirmed
in conversation before being written up). **Sabotage → Puzzlemaster**: a guess-the-Demon gambit
built around a secretly marked player; breaks from "Outsider ability = the drawback" on purpose —
here the drawback is the risk of a costly wrong guess, not a passive ongoing cost.

Base tier-0 abilities only; bespoke tier 1/2/3 upgrade text comes after this skeleton is approved.
Each role is tagged **[NEUROMOD-CORE]** (mechanism is fundamentally about tiers/tally/currency) or
**[CLASSIC]** (a genre-standard shape reached through an original trigger, no neuromod interaction
at the base tier — that comes later via upgrades). Townsfolk are unchanged from v4.

### Townsfolk (13) — only 4 are NEUROMOD-CORE

| Name | Tag | Base ability |
|---|---|---|
| Technician (was Handler) | NEUROMOD-CORE | Each night, choose a living player: either mint them a free neuromod, or secretly learn their exact current tier. |
| Escort (was Sentinel) | CLASSIC (protection) | Each night, choose a living player (not yourself) to protect: if they would die tonight, you die in their place instead. |
| Psychologist (was Profiler) | CLASSIC (info) | Each night, choose 2 living players: learn whether they share the same alignment. |
| Overseer (was Warden) | CLASSIC (nomination-block) | Each night, choose a player: they cannot be nominated tomorrow. |
| Psychoscope (was Scanner) | CLASSIC (info) | Each night, choose a living player and name a role: learn Yes/No whether they are currently registering as that role. |
| Cloak (was Decoy) | NEUROMOD-CORE | Once per game, choose a living player: their installed tier counts as 0 for the Nightmare's targeting tonight only. |
| Volunteer (was Martyr) | CLASSIC (protection) | Once per game, choose to substitute yourself as the Nightmare's target instead of whoever it would naturally kill tonight. |
| Surveyor (was Navigator) | CLASSIC (info) | Each night, choose a living player: learn how many evil players are seated between the two of you (shorter arc). |
| Analyst (was Statistician) | CLASSIC (info) | Each night, learn whether the number of living evil players is currently odd or even. |
| Recycler (was Demolitionist) | NEUROMOD-CORE | Once per game, publicly choose a player: strip one tier from them (they're refunded the neuromod, and the global tally drops). |
| Operator | NEUROMOD-CORE (passive) | Your installed tier never counts as more than 1 for the Nightmare's targeting purposes. |
| Nullwave (was Deflector) | CLASSIC (redirection) | Each night, choose 2 living players: for the rest of that night, any ability that would target one of them targets the other instead. (Town-of-Salem Transporter-inspired.) |
| Uplink (was Informant) | CLASSIC (info) | Each night, choose a living player: learn the identities of everyone who targeted them with a night ability tonight (not what the ability was, just who acted). (Town-of-Salem Lookout-inspired.) |

### Outsiders (4)

| Name | Base drawback (tiers remove this, don't add power — see Decisions Log) |
|---|---|
| Transfusion (was Barber) | If you die (day or night), the Demon may choose 2 living players (not including itself) and swap their character tokens — they trade roles, and alignment goes with the role. (Real Sects & Violets ability, given directly by the user — not a TB/BMR reskin, so no conflict with the standing rule.) Default ruling, flag if wrong: each swapped player keeps their own installed tier number, just now applied to their new role's upgrade path — a token/identity swap, not a progress reset. |
| Malfunction (was Drunk) | You think you have a real Townsfolk ability, but it does nothing — every result you'd get is plausible-looking but entirely fake. (This is the actual Trouble Brewing Drunk, reused verbatim — an explicit, deliberate exception to the no-TB/BMR-reskin rule, granted this round after discussing the Lunatic option.) |
| Cryptographer (was Puzzlemaster) | At the start of the game, one other random living player is secretly marked (persists even after their death). Once per game, you may guess who it is: correct — you privately learn the Demon's identity; wrong — you're privately given a false Demon identity instead. Assumptions, flag if wrong: the marking has no gameplay effect on the marked player themselves (it exists purely as the answer to your guess, not a real status effect), and it's self-contained rather than tied to whether the "Drunk" Outsider role happens to be in this particular game (avoids the same cross-role dependency problem Igwe had with Mimic). The real drawback for town: if you guess wrong and act on the false Demon identity (public accusation, misplaced trust), that's a real, team-wide misinformation risk — this is more of a "high-risk gamble" Outsider than a passive liability, which breaks from the established pattern on purpose per this request. |
| Recoded (was Amnesiac) | Once per game, at night, choose a *dead* player: you become that player's role and alignment for the rest of the game (starting fresh at tier 0 in the new identity). If the chosen dead player was the Demon, Amnesiac becomes the new Demon — an intended consequence, not a restricted edge case. Until activated, you have no ability at all — a genuinely blank slot. |

### Minions (4)

| Name | Base ability |
|---|---|
| Weaver | Each night, force-install a neuromod into a chosen player without their consent (raises the global tally). This script's Minion-side minter, flavored as "weaving corrupted power into" the target. (v5's conversion-effect version reverted per request — see Decisions Log.) |
| Mimic | At setup, secretly choose to add 0, 1, or 2 extra Outsiders to the game (replacing that many Townsfolk) — new in v5, filling the setup-manipulation niche v4 dropped when Recruiter was cut. Each night, also choose a living Townsfolk role currently in play: until changed, any info ability that would reveal your true identity instead shows that Townsfolk's role. |
| Telepath | Each night, choose a living player who has an active targeted night ability: you secretly choose their target for them instead of them choosing it. No effect on passive/untargeted abilities. |
| Phantom | Each night, choose a player still at tier 0 (never installed): poison them for the night — their ability, if any, fails or gives false information. |

### Demon (1)

| Name | Base ability |
|---|---|
| The Nightmare | Each night, automatically kills whichever living player holds the highest total installed tier (ties broken by its own choice). Strength scales with the global tally — see Demon section above. |

## Roster skeleton v3 (superseded — too much neuromod-homogeneity, kept for reference only)

<details>
<summary>v3 draft before the neuromod-density fix and renaming pass (click to expand)</summary>

### Townsfolk (13)

| Name | Tag | Base ability |
|---|---|---|
| January | NOVEL | Each cycle, choose a living player: either mint them a free neuromod, or secretly learn their exact current tier. |
| Sarah Elazar | NOVEL | Each night, choose 2 players: swap their current installed tiers with each other. |
| Aaron Ingram | NOVEL | Once per game, choose a player: they may never install another upgrade for the rest of the game. |
| Mikhaila Ilyushin | NOVEL | Each night, privately learn the exact global neuromod tally number (the public counter only shows the band). |
| Igwe | NOVEL | Each night, scan a player to learn whether they are currently Mimicked (disguised by the Mimic minion) — a different question than alignment. |
| Dr. Reyes | NOVEL | Once per game, choose a living player: their installed tier counts as 0 for the Nightmare's targeting tonight only. |
| Nakamura | NOVEL | Once per game, sacrifice all of your own unspent neuromods: the Nightmare does not act tonight. |
| Danielle Sho | FAMILIAR SHAPE (protection) | Each night, choose a player (not yourself) to protect from the Nightmare's kill tonight — costs one of your own unspent neuromods each time you use it. |
| Bellamy Okonkwo | FAMILIAR SHAPE (info) | Each night, may query one living player's current neuromod tier (not their role or alignment). |
| Trevor Ambrose | FAMILIAR SHAPE (info) | Learn which living player currently holds the most unspent (uninstalled) neuromods. |
| Lily Vasquez | FAMILIAR SHAPE (one-shot) | Once per game, publicly choose a player: strip one tier from them (they're refunded the neuromod, and the global tally drops). |
| Operator | FAMILIAR SHAPE (soft protection) | Your installed tier never counts as more than 1 for the Nightmare's targeting purposes. |
| Abigail Foy | FAMILIAR SHAPE (nomination-trigger) | The first time you are nominated by anyone, you may instead immediately install a free tier upgrade (no vote occurs that nomination). |

### Outsiders (4)

| Name | Tag | Base drawback |
|---|---|---|
| Test Subject | NOVEL | Every neuromod you personally install counts double toward the global Nightmare tally. |
| Contaminated | NOVEL | You cannot receive any neuromod (by transfer or minting) beyond your starting one, until you install tier 1 — which lifts the lock. |
| True Believer | NOVEL | You may not install any upgrade until at least 2 other players have installed tier 1. |
| Liability | FAMILIAR SHAPE (restricted vote) | Your votes count for nothing until you've installed at least tier 1. |

### Minions (4)

| Name | Tag | Base ability |
|---|---|---|
| Weaver | NOVEL | Each night, force-install a neuromod into a chosen player without their consent (raises the global tally; also this script's Minion-side minter). |
| Mimic | NOVEL | Each night, choose 2 players: if the Nightmare's auto-target would be one of them tonight, it hits the other instead. |
| Understudy | NOVEL | Night 1: secretly choose a living Townsfolk to shadow. If they die, you inherit their current tier and all their unspent neuromods. |
| Recruiter | NOVEL | At setup, secretly remove one player's starting neuromod — they begin the game at 0 instead of 1. |

### Demon (1)

| Name | Tag | Base ability |
|---|---|---|
| The Nightmare | NOVEL | Each night, automatically kills whichever living player holds the highest total installed tier (ties broken by its own choice). Strength scales with the global tally — see Demon section above. |

</details>

## Roster skeleton v1 (superseded — reused TB/BMR archetypes, kept for reference only)

<details>
<summary>Original draft before the no-reskin rule (click to expand)</summary>

### Townsfolk (13)

| Name | Archetype equiv. | Base ability |
|---|---|---|
| January | — (new, minter) | Once per [some cadence], mint a new neuromod and gift it to a player of your choice. |
| Alex Yu | Mayor | If you are the only Townsfolk alive and no execution occurs, good may win. |
| Danielle Sho | Monk | Each night, choose a player (not yourself): protected from the Nightmare's kill tonight. |
| Sarah Elazar | Empath | Each night, learn how many of your 2 alive neighbors are evil. |
| Mikhaila Ilyushin | Chef | Night 1: learn how many pairs of adjacent evil players there are. |
| Igwe | Fortune Teller | Each night, choose 2 players: learn if either is the Nightmare (fixed red herring exists). |
| Aaron Ingram | Investigator | Night 1: learn 2 players, one of whom is a specific Minion. |
| Bellamy Okonkwo | Washerwoman | Night 1: learn 2 players, one of whom is a specific Townsfolk. |
| Trevor Ambrose | Librarian | Night 1: learn 2 players, one of whom is a specific Outsider. |
| Lily Vasquez | Slayer | Once per game, publicly choose a player: if the Nightmare, it dies. |
| Operator | Soldier | You cannot be killed by the Nightmare. |
| Igwe's medbay counterpart (name TBD) | Ravenkeeper | If you die at night, learn one player's role. |
| Abigail Foy | Virgin | The first time you are nominated, if the nominator is a Townsfolk, they are executed instead. |

### Outsiders (4)

| Name | Archetype equiv. | Base drawback |
|---|---|---|
| Test Subject | Drunk | You think you have a real ability, but your base ability does nothing. |
| Contaminated | Recluse | You may register as evil to Townsfolk detection abilities. |
| Liability | Butler | You may only vote to execute if your chosen Master votes too. |
| True Believer | Saint | If you are executed, good loses immediately. |

### Minions (4)

| Name | Archetype equiv. | Base ability |
|---|---|---|
| Weaver | — (new, minter + disruptor) | Each night, force-install a neuromod into a chosen player without their consent (raises the global tally). |
| Mimic | Spy | Registers as a Townsfolk role of your choice to detection abilities. |
| Understudy | Scarlet Woman | If the Nightmare dies with 5+ players alive, you become the Nightmare. |
| Recruiter | Baron | Adds 2 extra Outsiders to the game at setup. |

### Demon (1)

| Name | Base ability |
|---|---|
| The Nightmare | Kills one player per night. Strength scales with the global neuromod tally — see Demon section above. |

</details>

## Townsfolk candidate bench

Brainstormed Townsfolk concepts beyond the official 13, for building out a larger pool to draw from
during playtesting/balancing. Split into **flagged** (user has explicitly said these are good) and
**unflagged** (presented but no verdict yet). None of these currently occupy a roster slot — the
official 13 in the v9 table above are what's actually in the script; adding any of these means
swapping out an existing Townsfolk, since roster size is fixed at 13.

### Promoted to official (see Roster skeleton v11)

Custodian, Bulwark, Cartographer, and Distiller (rebalanced — the free neuromod-on-drunk was
dropped from her base ability) are now locked into the official 13, no longer bench candidates.
See the v11 roster table for their final text.

### Unflagged (no verdict yet)

| Name | Category | Ability |
|---|---|---|
| Broker | Neuromod-using | Each night, choose 2 players: move 1 unspent neuromod from the first to the second. |
| Appraiser | Neuromod-using | Once per game, choose a player: they may instantly install as many tiers as their currently unspent neuromods allow. |
| Watchman | Neuromod-caring | Each night, automatically learn whether the global tally changed at all since yesterday (Yes/No, not by how much). |
| Insurance | Neuromod-caring | Passive: the instant you become the single highest-tier living player, you're privately notified immediately. |
| Prophet | Neuromod-caring | Once per game, predict which strength band the tally will be in by a specific future day; correct guess grants a free neuromod. |
| Archivist | Informational | Each night, choose a player: learn the total number of times they've been targeted by any night ability so far this game (cumulative). |
| Seer | Informational | Each night, choose a player: learn Yes/No whether their role has any nightly ability at all. |
| Anchor | Protective | Each night, choose a player: if the Nightmare kills them tonight, you may spend one of your own unspent neuromods to save them instead (resolved at dawn). |
| Courier | Support | Each night, choose 2 players: they each privately learn the other's exact tier. |
| Mediator | Support | Once per game, force today's nomination to be re-voted. |
| Quartermaster | Support | Each night, may donate one of her own unspent neuromods to a shared pool; the next player to install may spend from the pool instead of their own supply. |
| Bartender | Support/Protective (inflicts drunk) | Each night, choose a player: they become drunk until dusk; while drunk, their tier doesn't count for the Nightmare's targeting either. |
| Chemist | Informational (drunk-detector) | Each night, choose a player: learn Yes/No whether they're currently drunk. |
| Cleric | Support (drunk-cure) | Each night, choose a player: if currently drunk, cured starting tomorrow; if not, nothing happens (Cleric is never told which case occurred). |
| Sommelier | Passive (drunk-benefit) | Whenever you'd be made drunk, you instead gain a random other living Townsfolk's ability for that night in place of your own. |
| Sober | Passive (drunk-immune) | You can never be made drunk, by anything, for the rest of the game. |
| Interrogator | Investigative (inflicts drunk) | Once per game, choose a player: they become drunk until dusk, and you learn their true role. |
| Anesthetist | Protective (inflicts drunk) | Each night, choose a player: they become drunk until dusk, but while drunk they cannot die tonight, from the Nightmare or anything else. |
| Toxicologist | Killing (inflicts drunk) | Once per game, choose a player: they become drunk until dusk. If they are the Nightmare, they die instead. First Townsfolk in the roster with an actual kill effect. |
| Physician | Support (poison-cure) | Each night, choose a player: if poisoned, cure them permanently; if not, nothing happens (kept ambiguous, same pattern as Cleric). |
| Screener | Support (outsider-count) | At setup (Night 1), may secretly convert one Outsider slot into a Townsfolk instead — town's own counter to Mimic-style outsider-padding. |
| Alchemist | Protective (drunk-redirect) | Each night, choose 2 players: if either would be made drunk tonight by any effect, it redirects to the other instead. Deflector, scoped specifically to drunk. |
| Vigil | Informational | Each night, learn whether the single lowest-tier living player is still alive (Yes/No). Nobody else tracks the bottom of the tier ladder, only the top. |

**New status proposed alongside "drunk": poison.** Drunk = one night only (until dusk). Poison =
persistent, ability fails/lies every night until cured. Not yet confirmed as an official addition —
Physician above and Contagion in the Minion bench below both assume it exists.

## Minion candidate bench

Same idea as the Townsfolk bench: extra Minion concepts beyond the official 4 (Weaver/Mimic/
Telepath/Phantom), for playtesting/balancing later. Motivated by "evil is usually the weaker side —
lean on misinformation to compensate."

### Unflagged (no verdict yet)

| Name | Category | Ability |
|---|---|---|
| Contagion | Poison-inflict | Once per game, choose a player: they become poisoned for the rest of the game (see proposed poison status above) unless cured. |
| Smuggler | Outsider-count (alt. to Mimic) | At setup, secretly add 1-3 extra Outsiders; for each one added this way, the global tally starts the game 1 higher. More aggressive than Mimic's 0-2, at a real cost. |
| Feedback | Misinformation | Each night, choose a role currently in play: the next time a player with that role would receive true info from their own ability, they get false info instead. |
| Impersonator | Misinformation/eavesdrop | Each night, choose a player: privately learn everything they themselves learn from their own ability tonight. |
| Doppelganger | Decoy/protection-for-evil | Each night, choose a living player: any other player's targeted ability aimed at them tonight instead resolves against you. |
| Saboteur | Permanent lockout | Once per game, choose a Townsfolk role currently in play: that role's ability is permanently disabled for the rest of the game. A stronger, rarer cousin of Phantom's temporary poison. |
