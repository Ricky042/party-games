# Heat: Upgrade cards (reference for the Garage module and the Championship)

Source: a wiki list the user pasted on 2026-11-17 (not the rulebook). Numbers are the small circled numbers on the card
corners. 1 to 17 are Regular, 18 to 48 Advanced, then the expansions (Heavy Rain, Tunnel Vision, Rocky Roads). Not used
with the starting 0 / 5 / Heat cards: the Garage module and the Championship replace them (see `docs/games/heat-rules.md`).
The base-game rule check (`heat-rules.md`) says the Garage uses 34 Regular + 62 Advanced cards; this list gives one line
per card type, so the copy counts per type are not known yet.

## Resolving a played upgrade

Apply the speed and every + (boost) effect first to get the total speed. Then resolve the other symbols in the react step,
in any order. The slipstream bonus is resolved in the Slipstream step.

**Mandatory**
- **Heat #**: pay that much Heat from your engine to your discard.
- **Scrap #**: discard that many cards from the top of your deck.
- **Adjust Speed Limit ±#**: for every corner you cross this turn, your limit is changed by that.

**Optional**
- **Cooldown #**: move up to that many Heat cards from hand back to the engine.
- **Slipstream boost +#**: if you slipstream this turn you may slipstream that many spaces (all of it or none).
- **Reduce Stress #**: discard up to that many Stress cards from your hand.
- **Refresh**: put this card back on top of your deck instead of discarding it.
- **Salvage #**: look through your discard and shuffle up to that many cards into your deck.
- **Direct Play**: you may play this card straight from your hand (in the React step).
- **Accelerate**: +1 speed for every + symbol (Stress, Boost or another upgrade) resolved this turn; all or nothing. Counts for corner checks.
- **Super Cool #**: look through your discard and put up to that many Heat cards back in the engine.
- **Draft #**: advance up to that many spaces if you would end on the space behind the next car. Several Drafts can be added together or interleaved with other actions. Drafting adds no speed, is not slipstreaming, and may be used after the finish line.
- **Extra Slipstream**: one extra slipstream, if the first slipstream puts you in a new slipstream position. All bonuses to slipstream this round apply to it; it adds no speed. Weather and Road Conditions rules apply as normal.

## Regular upgrades

| # | Type | Card |
| --- | --- | --- |
| 1 | 4 Wheel Drive | speed 4, + boost |
| 2 | 4 Wheel Drive | + boost three times |
| 3 | 4 Wheel Drive | + boost, Cooldown 3 |
| 4 | Bodywork | speed 3, Reduce Stress 2 |
| 5 | Bodywork | speed 5, Reduce Stress 1 |
| 6 | Bodywork | speed 1, Reduce Stress 3 |
| 7 | Brakes | speed 1, 2, 3 or 4, pay 1 Heat |
| 8 | Brakes | speed 1 or 3 |
| 9 | Brakes | speed 2 or 4 |
| 10 | Brakes | speed 1 or 5 |
| 11 | Cooling system | speed 6, Cooldown 1, pay 1 Heat |
| 12 | Cooling system | speed 1, Cooldown 2 |
| 13 | Cooling system | speed 3, Cooldown 1 |
| 14 | R.P.M. | speed 1, Slipstream boost 1 |
| 15 | R.P.M. | speed 2, Slipstream boost 2 |
| 16 | R.P.M. | speed 3, Slipstream boost 2 |
| 17 | Heat | works as a Heat card |

## Advanced upgrades

| # | Type | Card |
| --- | --- | --- |
| 18 | Bodywork | speed 6, Reduce Stress 3, pay 1 Heat |
| 19 | Bodywork | speed 2, Reduce Stress 1, Scrap 2 |
| 20 | Bodywork | speed 2, Reduce Stress 1, Slipstream boost 1 |
| 21 | Cooling system | speed 4, Scrap 2, Cooldown 1 |
| 22 | Fuel | speed 2, Salvage 2 |
| 23 | Fuel | + boost, Salvage 2, Cooldown 1 |
| 24 | Gas pedal | Direct Play, speed 1, Scrap 1 |
| 25 | Gas pedal | Direct Play, speed 2, Scrap 2 |
| 26 | Gas pedal | Direct Play, speed 3, Scrap 3 |
| 27 | Gas pedal | Direct Play, speed 4, pay 1 Heat, Cooldown 1 |
| 28 | Gas pedal | Direct Play, speed 1, Scrap 5, Accelerate |
| 29 | R.P.M. | + boost, Slipstream boost 3 |
| 30 | R.P.M. | speed 1, pay 1 Heat, Slipstream boost 3 |
| 31 | R.P.M. | speed 1 or 2, Slipstream boost 1 |
| 32 | Suspension | speed 2, Reduce Stress 1, Refresh |
| 33 | Suspension | speed 2, Cooldown 1, Refresh |
| 34 | Suspension | speed 4, Refresh |
| 35 | Suspension | speed 1, Slipstream boost 1, Refresh |
| 36 | Tyres | speed 2, Cooldown 3, speed limit −1 |
| 37 | Tyres | speed 1, Scrap 2, speed limit +1 |
| 38 | Tyres | speed 2, Scrap 2, speed limit +1 |
| 39 | Tyres | speed 3, Cooldown 2, speed limit −1 |
| 40 | Tyres | + boost, Cooldown 1, Slipstream boost 1, speed limit +1 |
| 41 | Tyres | + boost twice, speed limit +2 |
| 42 | Turbocharger | speed 7, pay 2 Heat, Cooldown 3 |
| 43 | Turbocharger | speed 8, pay 1 Heat, Scrap 6 |
| 44 | Wing | speed 4, pay 1 Heat, Scrap 2, speed limit +2 |
| 45 | Wing | speed 3, pay 1 Heat, Scrap 2, speed limit +2 |
| 46 | Wing | speed 6, pay 2 Heat, speed limit +3 |
| 47 | 4 Wheel Drive | + boost, Accelerate |
| 48 | Heat | works as a Heat card |

## Heavy Rain (expansion)

| # | Type | Card |
| --- | --- | --- |
| 49 | Air Intake | speed 1, Super Cool 1, Salvage 4, speed limit −1 |
| 50 | Air Intake | speed 0, Reduce Stress 1, Super Cool 1, Slipstream boost 1 |
| 51 | Air Intake | speed 1, Scrap 1, Cooldown 1, Super Cool 1 |
| 52 | Air Intake | speed 3, Scrap 3, Super Cool 1 |
| 53 | Air Intake | speed 4, Scrap 4, Super Cool 1 |
| 54 | Air Intake | + boost, Super Cool 1, speed limit −1, Refresh |

## Tunnel Vision (expansion)

| # | Type | Card |
| --- | --- | --- |
| 55 | Front Wing | + boost, Draft 3 |
| 56 | Front Wing | Direct Play, speed 0, Draft 1, Refresh |
| 57 | Front Wing | speed 2, Draft 2, Salvage 2, Scrap 5 |
| 58 | Front Wing | speed 3, Draft 1, Scrap 3, speed limit +1 |
| 59 | Front Wing | speed 4, Draft 1, Refresh, Scrap 4 |
| 60 | Front Wing | speed 6, Draft 2, pay 1 Heat |

## Rocky Roads (expansion)

| # | Type | Card |
| --- | --- | --- |
| 61 | Sliding Skirts | + boost, Extra Slipstream, speed limit +1, Reduce Stress 1 |
| 62 | Sliding Skirts | speed 1, Extra Slipstream, Slipstream boost 1 |
| 63 | Sliding Skirts | speed 1, Extra Slipstream, Refresh |
| 64 | Sliding Skirts | Direct Play, speed 2, Extra Slipstream |
| 65 | Sliding Skirts | speed 2 or 3, Extra Slipstream |
| 66 | Sliding Skirts | speed 4 or 6, Extra Slipstream, pay 1 Heat |

## Notes for the build

- "+ boost" here is the + symbol: it reveals the top card of the deck as a Stress or Boost flip does (see the flip rule in `heat-rules.md`) and adds that card's speed.
- The user owns the base game and the advanced rulebook only (so far): the expansion cards (49 to 66) are optional content, only add them if the user says they own those boxes.
- Copy counts per card, the Regular vs Advanced draft market sizes and the Sponsorship cards are not in this list.
