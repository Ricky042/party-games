// DC Deck-Building Game, every set: what a card's keywords mean and the rulings this app plays by, for the card lookup
// (long-press a card in the Line-Up or the log, or the RULINGS pill at the top of a card read in full). Words only: nothing here changes
// how a card plays. Keyword texts say how the engine plays them (src/utils/dc/*.ts); a card's rulings come only from the
// docs (docs/games/dc*.md, docs/decisions.md) or the engine's own comments (Clayface's official ruling in base.ts). Never
// add an "official FAQ" ruling that isn't written down there.

import { wlPoolKey } from '../utils/dc/wolPatch'
import type { DcCard } from '../types/dc'
import { dcCard } from './dcCards'
import { jldCardOrNull } from './dcJldCards'
import { WL_SV_SURCHARGE, WL_WEAPON_VP } from './dcWolCards'
import { SR_WEAPON_LEGEND } from './dcSaltroadCards'

/** The sets, as the rulings tell them apart: the table's set picks a keyword's wording (a base card in a Blackest Night
 *  game is destroyed into its owner's Crypt). Saltroad ('sr') has its own words: at its table only the keywords that
 *  name it are shown. */
export type DcRulesSet = 'base' | 'bn' | 'jld' | 'wol' | 'sr'

/** What a card is matched on: its data and the words shown on it. */
interface Probe { id: string; set: DcRulesSet; text: string; card?: DcCard }

type BySet<T> = Partial<Record<DcRulesSet | 'any', T>>

export interface KeywordDef {
  term: string
  /** found on a card */
  on: (c: Probe) => boolean
  /** how this app plays it, by the table's set ('any' when it's the same everywhere) */
  text: BySet<string>
  /** only in these sets (the card's own or the table's) */
  sets?: DcRulesSet[]
  /** rulings that come with the keyword, from the docs */
  rulings?: BySet<string[]>
}

const has = (re: RegExp) => (c: Probe) => re.test(c.text)

export const KEYWORDS: KeywordDef[] = [
  // ── Every set ──
  {
    term: 'Attack', on: c => !!c.card?.attack || /\bAttack:/.test(c.text),
    text: { any: 'Each foe is hit by what follows “Attack:”. A foe holding a Defense is asked whether to use it; one with none sees the Attack and taps Take it.' },
  },
  {
    term: 'Defense', on: c => !!c.card?.defense || /\bDefense:/.test(c.text),
    text: {
      any: 'Use it from your hand when an Attack would hit you, and the Attack misses you. The card says whether you reveal it (it stays in your hand) or discard it, and what you get for it.',
      wol: 'Use it from your hand when an Attack would hit you, and the Attack misses you. In War of Light every Defense also draws you a card when used.',
    },
    rulings: { jld: ['Defending against an Attack that would do nothing still gives the Defense’s reward.'] },
  },
  {
    term: 'First Appearance', on: c => !!c.card?.firstAppearance || /First Appearance/.test(c.text),
    text: {
      any: 'When this Super-Villain is turned face up at the end of a turn (after the one above it is beaten), its Attack hits every player, who may defend. Playing the card later doesn’t make it happen again.',
      jld: 'When this Nemesis is turned face up between turns, its Attack hits every player in turn order, starting with whoever beat the last one. It’s between turns, so “during your turn” abilities don’t apply.',
    },
  },
  {
    term: 'Super-Villain', on: c => !!c.card?.superVillain && c.set !== 'jld', sets: ['base', 'bn', 'wol'],
    text: {
      any: 'The face-up top card of the Super-Villain stack: buy it with Power to beat it. The next one is turned over at the end of the turn, so you can beat one a turn at most.',
      wol: `The face-up top card of the Super-Villain stack: buy it with Power to beat it (one a turn: the next is turned over at the end of the turn). Each one you have beaten beyond whoever has beaten the fewest makes the next cost you ${WL_SV_SURCHARGE} more.`,
    },
    rulings: { wol: ['Ties on VP go to whoever beat more Super-Villains.'] },
  },
  {
    term: 'Ongoing', on: c => !!c.card?.ongoing || c.card?.type === 'location' || /\bOngoing\b/.test(c.text),
    text: {
      base: 'A Location stays in front of you for the rest of the game once played, and its Ongoing ability works on each of your turns.',
      bn: 'Any type of card can be Ongoing: once played it stays in front of you for the rest of the game. Its abilities work on your turn; one you use is a button in the row beside your Locations.',
      jld: 'It stays in play once played (every Location, and Magical Shield), and its ability works only while it’s in play.',
      wol: 'It stays in front of you once played. Some have a button in your in-play row to use; the rest work by themselves.',
    },
  },
  {
    term: 'Weakness', on: c => c.card?.type === 'weakness' || /\bWeakness/.test(c.text),
    text: {
      base: 'Worth −1 VP at the end of the game. Many Attacks make you gain one.',
      bn: 'Worth −1 VP at the end of the game. Destroyed, it goes back to the Weakness stack (and its −1 with it), not to a Crypt.',
      wol: 'Worth −1 VP at the end of the game. Destroyed, it goes back to the Weakness stack (and its −1 with it), not to a Crypt.',
      jld: 'Worth −2 VP. On your turn, play it and discard 2 other cards to return it to its stack. Destroyed, it goes back to its stack too.',
    },
  },
  {
    term: 'Destroy', on: has(/\b[Dd]estroy/),
    text: {
      base: 'A destroyed card leaves the game: it goes to the destroyed pile and no longer counts for anyone.',
      bn: 'A card you own that’s destroyed goes face up into your Crypt: still yours, still scoring. Cards from the Line-Up or the main deck go to the destroyed pile.',
      wol: 'A card you own that’s destroyed goes face up into your Crypt: still yours, still scoring. Cards from the Line-Up or the main deck go to the destroyed pile.',
      jld: 'Destroyed cards go to the destroyed pile (where a Transform may find its card later). A Weakness or Mystic Ritual goes back to its stack.',
    },
  },
  {
    term: 'Gain', on: has(/\b[Gg]ain/),
    text: { any: 'Take the card without paying for it. It goes to your discard pile unless the card says where.', sr: 'Take the card from the Bazaar without paying for it. It goes to your discard pile unless the card says where.' },
  },
  {
    term: 'Line-Up', on: has(/Line-Up/),
    text: {
      any: 'The five cards for sale. A card bought or gained leaves a gap that refills only at the end of the turn.',
      wol: 'The five cards for sale; gaps refill at the end of the turn. First the two cards there longest go to the bottom of the main deck, and the refill takes at most two of a colour.',
      jld: 'The cards for sale: five, or more after a Surge. The refill at the end of the turn only tops it up to five; if it can’t, the game ends at once.',
    },
  },
  {
    term: 'Foe', on: has(/\b[Ff]oes?\b/),
    text: { any: 'Every other player.', sr: 'Every other player.' },
  },
  {
    term: 'Control', on: has(/\bcontrol/),
    text: {
      any: 'You control a Location once you’ve played it: it stays in front of you.',
      jld: 'You control the cards in your play zone: those played this turn and your Ongoing cards. Houdini Key and New Avatar of the Green take control of a Location until the end of the turn without gaining it.',
    },
  },
  {
    term: 'Kick', on: c => c.id === 'kick', sets: ['base', 'bn'],
    text: { any: 'A Super Power from its own stack beside the Line-Up: always there to buy for 3 until the stack runs out.' },
  },

  // ── Blackest Night (and War of Light's Surveil) ──
  {
    term: 'Surveil', on: has(/\b[Ss]urveil/), sets: ['bn', 'wol'],
    text: { any: 'Look at the top N cards of your deck. Put any of them into your discard pile and the rest back on top in the order you choose.' },
  },
  {
    term: 'Threshold', on: has(/\bThreshold\b/), sets: ['bn'],
    text: { any: 'If your discard pile has 7 or more cards (5 with Sector 666 in front of you), the card also does this.' },
    rulings: { any: ['Threshold is checked when that line resolves, so cards put in the pile earlier by the same card count. Cards played this turn aren’t in the pile yet.'] },
  },
  {
    term: 'Rise', on: c => !!c.card?.rise || /\bRise\b/.test(c.text), sets: ['bn'],
    text: { any: 'On your turn, discard a card from your hand to play this from your discard pile. Once its effect is done it’s destroyed: into your Crypt, where it may Haunt.' },
    rulings: { any: ['The discard is a real discard from your hand, so Madness goes off.', 'A card played from the pile counts as played (Batman, Green Lantern, the Locations).'] },
  },
  {
    term: 'Madness', on: has(/\bMadness\b/), sets: ['bn', 'wol'],
    text: {
      bn: 'When this card is discarded from your hand or from the top of your deck during your turn, this happens.',
      wol: 'When this card is discarded from your hand or the top of your deck (milled, surveiled) during your turn, this happens.',
    },
    rulings: {
      bn: ['Never on a foe’s turn: a foe’s Attack never sets yours off. Putting your hand away at the end of the turn isn’t a discard.'],
      wol: ['Never on a foe’s turn. One card’s Madness can go off any number of times in a turn.'],
    },
  },
  {
    term: 'Haunt', on: has(/\bHaunt\b/), sets: ['bn'],
    text: { any: 'While this card is in your Crypt, you have this ability.' },
    rulings: { any: ['“The first time … each turn” is per copy, and a Haunt doesn’t count its own arrival in the Crypt.'] },
  },
  {
    term: 'Crypt', on: has(/\bCrypts?\b/), sets: ['bn', 'wol'],
    text: {
      bn: 'Each player’s destroyed cards stay theirs, face up in front of them, and still count for VP. A card played from a Crypt goes back there afterwards, and its owner keeps its VP.',
      // read when shown: Emerald Dawn has no Tithe or Delirium
      get wol() { return wlPoolKey() === 'balanced'
        ? 'Each player’s destroyed cards stay theirs, face up in front of them, and still count for VP. Resurrect takes from it.'
        : 'Each player’s destroyed cards stay theirs, face up in front of them, and still count for VP. Tithe counts what’s in it, Delirium counts its types and Resurrect takes from it.' },
    },
  },
  {
    term: 'Black Lantern', on: c => !!(c.card?.blBack || c.card?.blFront), sets: ['bn', 'wol'],
    text: {
      bn: 'A two-sided card. When the Hero front is destroyed it flips to its Black Lantern side, a Villain, and goes into your hand. The Black Lantern side destroyed goes to your Crypt as usual.',
      wol: 'A two-sided card. Destroy the front and it flips to its Black Lantern side, into your discard pile with Evolve 1. The Black Lantern side destroyed goes to your Crypt with one more Evolve.',
    },
  },

  // ── War of Light ──
  {
    term: 'Evolve', on: has(/\bEvolve/), sets: ['wol'],
    text: { any: 'A Black Lantern side’s counters: the first flip gives Evolve 1 and each later destruction one more, up to 5. The card’s text reads them, and Resurrect brings it back with them.' },
  },
  {
    term: 'Undying', on: has(/\bUndying\b/), sets: ['wol'],
    // read when shown: Emerald Dawn's rule is its own
    text: { get any() { return wlPoolKey() === 'balanced'
      ? 'Once each turn you may play one Undying card from your discard pile, and one more for each card you discarded this turn. Each card once a turn; a Construct may return to your Battery.'
      : 'Once each turn you may play one card with Undying from your discard pile, as if it were in your hand. It stays played; nothing is destroyed.' } },
  },
  {
    term: 'Devour', on: has(/\bDevour \d/), sets: ['wol'],
    text: { any: 'You may destroy a card from your hand or discard pile (into your Crypt). If it cost N or more, this happens.' },
    rulings: { any: ['A Devour that eats nothing, or a card too cheap, still lets the card’s other lines happen.'] },
  },
  {
    term: 'Resurrect', on: has(/\bResurrect\b/), sets: ['wol'],
    text: { any: 'Put a card costing N or less from any player’s Crypt into your hand. Your own is yours again; a foe’s is borrowed and goes back to their Crypt at the end of the turn, played or not.' },
    rulings: { get any() { return ['Never a foe’s card that stays in play (a Location or Ongoing card).', ...(wlPoolKey() === 'balanced' ? [] : ['Taking your own card out of your Crypt lowers your Tithe.'])] } },
  },
  {
    term: 'Dredge', on: has(/\bDredge \d/), sets: ['wol'],
    text: { any: 'When you would draw a card, you may instead destroy the top N cards of your deck and take this card from your discard pile into your hand. Asked before every draw, the five at the end of your turn included.' },
    rulings: { any: [
      'Not offered when your deck has fewer than N cards (it never reshuffles for it).',
      'At the end of your turn it comes after your played cards reach the pile, so a Dredge card you played this turn can come straight back.',
    ] },
  },
  {
    // Lantern Forge (docs/games/dc-war-of-light-forge.md): the face says "Battery —" only at a Forge table
    term: 'Battery', on: has(/\bBattery —/), sets: ['wol'],
    text: { any: 'On your turn you may charge this card from your hand into your Battery instead of playing it: its effect doesn’t happen, and its Battery line works every turn while it stays there. Your Battery holds 4 cards (each colour’s Battery card holds one more, 6 at most); charging into a full one discharges a card of your choice to your discard pile.' },
    rulings: { any: [
      'A line goes off once a turn unless it says more. A card just charged never sets off its own “When you charge another card”.',
      'Charging isn’t playing or discarding: it sets off no “When you play” line and counts for no Mill.',
      'Charged cards are yours (they score their VP) but never in your deck. Nothing reaches them: no Attack, Relic, the Anti-Monitor or Superboy-Prime. Their Ongoing and Defense text doesn’t work there.',
      'While a colour is dark, that colour’s Battery lines are off.',
      '“Is met” lines go off when a Mill, Delirium or Tithe line on one of your cards is met on your turn, a Battery line’s own included.',
      'A Dredge in your end-of-turn draw sets off “When you Dredge” at the start of your next turn.',
    ] },
  },
  {
    term: 'Tithe', on: has(/\bTithe \d/), sets: ['wol'],
    text: { any: 'If the cards in your Crypt cost N or more in total, this also happens. The pile rail shows your Crypt’s total beside its count.' },
    rulings: { any: ['A borrowed card counts only in its owner’s Crypt.'] },
  },
  {
    term: 'Mill', on: has(/\bMill \d/), sets: ['wol'],
    text: { any: 'If N or more cards went from your deck or your hand into your discard pile this turn (not cards played or bought), this also happens. Discards count.' },
  },
  {
    term: 'Delirium', on: has(/\bDelirium\b/), sets: ['wol'],
    text: { any: 'If your discard pile and your Crypt together hold cards of N or more types, this also happens. Starters and Weaknesses count as types.' },
  },
  {
    term: 'Commander', on: c => c.id.startsWith('wlc') || /^Commander:/m.test(c.text), sets: ['wol'],
    text: { any: 'Your hero’s card waits beside you, doing nothing, until you call it: on your turn pay its cost in Power and it stays in your in-play row like an Ongoing card.' },
    rulings: { any: [
      'It can’t be destroyed: an effect that destroys or moves a card in play can never pick a commander.',
      'It’s never a card of your deck: it scores nothing and doesn’t count as destroyed for Red’s payoffs.',
    ] },
  },
  {
    term: 'While on top', on: has(/While on top/), sets: ['wol'],
    text: { any: 'This Super-Villain’s passive works while he’s the face-up top of the stack. It ends the moment he’s beaten, and the next one’s starts when he’s turned over at the refill.' },
  },
  // War of Light Balanced's eighteen Super-Villains (src/data/wolbVillains.ts): no First Appearance, no weapon; priced at the table
  {
    term: 'Reign', on: c => c.id.startsWith('wlbSv'), sets: ['wol'],
    text: { any: 'As he turns face up his price is set from the Power the table has been making (9 to 21) and he is worth a third of it in VP. He can’t be beaten until everyone has had a turn at him; after that his price falls by 1 a turn, 3 at most. Who turns up next leans toward the colours the table is building.' },
    rulings: { any: ['The gold +N on his tile is the leader’s surcharge, on top of his price.'] },
  },
  {
    term: 'Owned villain', on: c => c.id.startsWith('wlbSv'), sets: ['wol'],
    text: { any: 'Beat him and he asks nothing: he joins your Battery, outside its Construct slots. His Owned line works every turn like a Construct’s (a button, if it has one, is in your TAP bar), nothing can destroy, move or steal him, and he scores the VP he was priced at.' },
    rulings: { any: ['There are no weapons and no First Appearances in War of Light Balanced.', 'A tie on VP goes to whoever beat more Super-Villains.'] },
  },
  {
    term: 'Trophy or Weapon', on: c => /\bBeaten:/.test(c.text) && !c.id.startsWith('wlbSv'), sets: ['wol'],
    text: { any: `Beat him and choose. A Trophy stays in front of you with his full VP, where nothing can touch it. A Weapon goes into your discard pile, a card you play, worth ${WL_WEAPON_VP} VP wherever it ends up.` },
    rulings: { any: ['The last Super-Villain asks nothing: he’s a Trophy.', 'A Weapon keeps its printed cost, so it counts for Tithe and Devour.'] },
  },
  {
    term: 'Victory Point', on: c => c.id === 'wlVp', sets: ['wol'],
    text: { any: 'War of Light’s stack in the Kick’s place: buy one for 3 and it goes in front of you, never into your deck, worth 1 VP at the end.' },
  },

  // ── Saltroad (docs/games/dc-saltroad.md "Keywords (exact text)", "Anti-snowball rules", "Calamities") ──
  {
    term: 'Align', on: has(/\bAlign \d/), sets: ['sr'],
    text: { any: 'Align N: if you have played this turn N or more cards of this card’s House (this one included), this also happens. Cards of a neighbouring House count half; round down.' },
    rulings: { any: [
      'The Houses are a ring: Wardens, Dunerunners, Embers, Ledgers. Each has two neighbours.',
      'A pair card belongs to both its Houses: it counts 1 for each, never half. Mirages are Dunerunner; Ration, Dust, Thirst and Waterskins have no House.',
    ] },
  },
  {
    term: 'Trail', on: has(/\bTrail\b/), sets: ['sr'],
    text: { any: 'If the card you played just before this one this turn is a Dunerunner card, this also happens.' },
  },
  {
    term: 'Mirage', on: c => /\bMirages?\b/.test(c.text) || c.id === 'srMirage', sets: ['sr'],
    text: { any: 'Mirage N: put N Mirages from the stack into your hand. A Mirage costs 0, is a Dunerunner card and gives +1 Water. At the end of the turn it goes back to the stack.' },
    rulings: { any: ['A Mirage Offered goes back to the stack, not your Tomb.', 'The stack holds 20: with none left, Mirage gives nothing.'] },
  },
  {
    term: 'Offer', on: has(/\bOffer/), sets: ['sr'],
    text: { any: 'Offer N: you may destroy a card from your hand or discard pile into your Tomb. If it cost N or more, this happens.' },
    rulings: { any: ['“When you Offer” lines go off whatever the card cost.'] },
  },
  {
    term: 'Cache', on: has(/\bCache/), sets: ['sr'],
    text: { any: 'Cache N: move N of your Water onto one of your Caravan cards. It holds it until you Unearth (at most 6 on a card).' },
    rulings: { any: [
      'A Cache from the bank (a card that says so, a Ward’s Cache) is still a Cache: it sets off “When you Cache” lines and counts for a Vow.',
      'With no Caravan card to land on, a Cache Caches nothing and counts for nothing.',
      'A Cache made by a “When you Cache” line sets nothing off: no chains.',
    ] },
  },
  {
    term: 'Unearth', on: has(/\bUnearth/), sets: ['sr'],
    text: { any: 'Gain all the Water Cached on your Caravan cards. The cards stay in your Caravan.' },
  },
  {
    term: 'Caravan', on: has(/Caravan (—|only)|\bhitch/), sets: ['sr'],
    text: { any: 'A card with a Caravan line may be played for its effect, or hitched: it goes into an empty camel without its effect, and its Caravan line works every turn while it stays there. “Caravan only” cards can only be hitched.' },
    rulings: { any: [
      'You have five camels (some cards and Boons add more, seven at most). Hitching into a full Caravan sends one of your Caravan cards, your choice, to your discard pile.',
      'A hitched card leaves your deck until it leaves the Caravan, so hitching thins your deck.',
      'A Caravan line goes off once a turn unless it says “up to N times a turn”.',
    ] },
  },
  {
    term: 'Raid', on: c => !!c.card?.attack || /\bRaid\b/.test(c.text), sets: ['sr'],
    text: { any: 'Each foe with as much Legend as you or more is hit by what follows “Raid:”. A foe holding a Ward may discard it to avoid the Raid.' },
    rulings: { any: ['You Raid each foe at most once a turn.', 'A Raid costs a foe at most one card: a Thirst, or a card of their choice from hand put on top of their deck. Never a random discard.'] },
  },
  {
    term: 'Ward', on: c => !!c.card?.defense || /\bWard\b/.test(c.text), sets: ['sr'],
    text: { any: 'Discard it from your hand when a Raid would hit you, and the Raid misses you. Each Ward then feeds its House: Wardens hitch it, Ledgers Cache 2, Dunerunners Mirage 2, Embers Offer.' },
    rulings: { any: ['Wards don’t draw a card.'] },
  },
  {
    term: 'Omen', on: c => /\bOmens?\b/.test(c.text) || (c.set === 'sr' && !!c.card?.superVillain), sets: ['sr'],
    text: { any: 'Once each turn you may Inscribe: spend 3, 5 or 7 Omens for 1, 2 or 3 Legend. Omens carry over from turn to turn. Each Calamity also takes a toll of 1 Omen.' },
    rulings: { any: [
      'Omens come only from Align lines, Caravan lines, once-a-turn lines and a kept Vow. Never from a draw.',
      'Low Sun: at the start of their turn, the player or players with the fewest Legend gain 2 Omens.',
      'Ties at the end go first to Calamities beaten, then to Omens unspent.',
    ] },
  },
  {
    term: 'Tomb', on: has(/\bTomb\b/), sets: ['sr'],
    text: { any: 'Each player’s destroyed cards stay theirs, face up in front of them, and still count for Legend. Offer puts cards there.' },
  },
  {
    term: 'Thirst', on: c => c.id === 'srThirst' || /\bThirst\b/.test(c.text), sets: ['sr'],
    text: { any: 'Worth −1 Legend at the end of the game, and does nothing. Destroyed, it goes back to its stack (and its −1 with it).' },
  },
  {
    term: 'Bazaar', on: has(/\bBazaar\b/), sets: ['sr'],
    text: { any: 'The cards for sale; gaps refill at the end of the turn from the Road, whose next card is face up. First the two cards there longest go to the bottom of the Road, and the Bazaar holds at most 2 cards of a House.' },
    rulings: { any: [
      'Once each turn you may Reserve a Bazaar card (RESERVE, beside BUY) at no cost: it waits face up in front of you, at most 2, to be bought later at its cost.',
      'Cycle the Bazaar for 1 Water.',
      'If the Road is empty after the refill, the last round starts: everyone gets the same number of turns.',
    ] },
  },
  {
    term: 'Calamity', on: c => c.set === 'sr' && !!c.card?.superVillain, sets: ['sr'],
    text: { any: `The face-up top of the Calamity stack: buy it with Water and an Omen toll of 1 to beat it, one a turn. The next stays hidden until it rises at the end of the turn. Each one you have beaten beyond whoever has beaten the fewest makes the next cost more.` },
    rulings: { any: [
      `Beat it and choose. A trophy stays in front of you with its full Legend, where nothing can touch it. A weapon goes into your discard pile, a card you play, worth ${SR_WEAPON_LEGEND} Legend wherever it ends up.`,
      'The last Calamity asks nothing: it’s a trophy.',
    ] },
  },
  {
    term: 'While risen', on: has(/While risen/), sets: ['sr'],
    text: { any: 'This Calamity’s passive works while it’s the face-up top of the stack. It ends the moment it’s beaten, and the next one’s starts when it rises.' },
  },
  {
    term: 'Rising', on: c => c.set === 'sr' && !!c.card?.firstAppearance, sets: ['sr'],
    text: { any: 'When this Calamity rises at the end of a turn (after the one above it is beaten), its Rising happens to every player. It happens once: reading the card later doesn’t set it off again.' },
  },
  {
    term: 'Vow and Boon', on: has(/^(Vow|Boon):/m), sets: ['sr'],
    text: { any: 'A Caravan Master’s Vow is a goal on their House’s engine. Keep it and the Boon unlocks at once, stays on for the rest of the game, and pays +1 Omen once.' },
    rulings: { any: ['A Boon can’t be bought, destroyed or knocked out, and it doesn’t take a camel.'] },
  },

  // ── Justice League Dark ──
  {
    term: 'Seal', on: has(/\bSeal/), sets: ['jld'],
    text: { any: 'Put the card into your score pile: it leaves your deck for good but counts for VP. Sealing a card you don’t own (from the Line-Up, the main deck, a foe) gains it. “Sealed cards” means your score pile.' },
  },
  {
    term: 'Transform', on: c => !!c.card?.transformsInto || /\bTransform/.test(c.text), sets: ['jld'],
    text: { any: 'When you play it and the condition holds, you may Seal it and gain the named card into your hand: from your score pile, the Transformation Zone, then the destroyed pile (if none is left, nothing). Otherwise the “Otherwise” line happens.' },
  },
  {
    term: 'Revert', on: c => !!c.card?.revertsTo || /\bRevert/.test(c.text), sets: ['jld'],
    text: { any: 'A Transformed card must Revert when its condition is met (checked when it’s played): it goes to your score pile, the Power it made stays, and you gain the named card from your score pile into your discard pile.' },
  },
  {
    term: 'Surge', on: has(/\bSurge\b/), sets: ['jld'],
    text: { any: 'Add the top card of the main deck to the Line-Up, which may go past five. Surging with an empty main deck doesn’t end the game.' },
  },
  {
    term: 'Nemesis', on: c => (c.set === 'jld' && !!c.card?.superVillain) || /\bNemes[ei]s/.test(c.text), sets: ['jld'],
    text: { any: 'Justice League Dark’s Super-Villains, levels 1 to 4. Buy the face-up top one with Power to beat it (one a turn: the next waits face down). It goes into your score pile and its Reward happens.' },
    rulings: { any: ['A Nemesis played as a card has no ability.'] },
  },
  {
    term: 'Reward', on: c => !!c.card?.reward || /\bReward:/.test(c.text), sets: ['jld'],
    text: { any: 'What you get for beating this Nemesis: it goes to your score pile first, then this happens.' },
    rulings: { any: ['Beating a Nemesis isn’t a Seal: it sets off no Seal ability.'] },
  },
  {
    term: 'Unavoidable', on: has(/UNAVOIDABLE/i), sets: ['jld'],
    text: { any: 'This First Appearance can’t be defended: nobody is asked.' },
  },
  {
    term: 'After you…', on: c => !!c.card?.afterBanner, sets: ['jld'],
    text: { any: 'The blue banner works when the card changes zone (Sealed, destroyed or discarded, as it says), not when it’s played.' },
  },
  {
    term: 'Mystic Ritual', on: c => c.id === 'mysticRitual' || /Mystic Ritual/.test(c.text), sets: ['jld'],
    text: { any: 'Justice League Dark’s stack in the Kick’s place: cost 3, 1 VP, +2 Power and you may Surge. The stack can run out; a destroyed one goes back to it.' },
  },
]

/** Rulings on one card, by its base id: only what the docs or the engine's comments say. */
export const CARD_RULINGS: Record<string, string[]> = {
  // ── The base set (docs/games/dc.md, decisions 544 and 549, base.ts) ──
  clayface: ['It can’t play a card that is still being played (the official ruling): not another Clayface, and not the X-Ray Vision or Starro that played it.'],
  xRayVision: [
    'It never reveals a card that is still being played: an X-Ray Vision played from a foe’s deck reveals the card under it, not itself.',
    'Undo can’t go back past it: it shows you cards.',
  ],
  nthMetal: ['Undo can’t go back past it: it shows you a card.'],
  powerRing: ['Undo can’t go back past it: it shows you a card.'],
  twoFace: ['Undo can’t go back past it: it shows you a card.'],
  riddler: ['Undo can’t go back past it.'],
  jonnJonnz: ['It does nothing while the top Super-Villain is face down (one was beaten this turn).'],
  brainiac: ['You play each revealed card; they stay in their owners’ hands.'],
  parallax: ['He doubles the Power you have when he’s played: Power you make after him isn’t doubled.'],
  penguin: ['With The Flash as your hero, his extra card comes once Penguin is done (draw two, then discard two).'],
  arkhamAsylum: ['It counts from the next card you play, not itself.'],
  batcave: ['It counts from the next card you play, not itself.'],
  fortressOfSolitude: ['It counts from the next card you play, not itself.'],
  titansTower: ['It counts from the next card you play, not itself.'],
  watchtower: ['It counts from the next card you play, not itself.'],
  aquamansTrident: ['You choose when you press End turn: one question covers every card that may go on top.'],
  solomonGrundy: ['You choose when you press End turn: one question covers every card that may go on top.'],

  // ── Blackest Night (docs/games/dc-blackest-night.md) ──
  bnKidEternity: ['The card is played, then goes back to that Crypt; its owner keeps its VP.', 'It isn’t playing from your discard pile (for Hawkman, The Black Racer, The Lazarus Pit).'],
  bnBookOfTheBlack: ['The card is played, then goes back to that Crypt; its owner keeps its VP.', 'It isn’t playing from your discard pile (for Hawkman, The Black Racer, The Lazarus Pit).'],
  bnNekron: ['The cards are played, then go back to their Crypts; their owners keep their VP.', 'It isn’t playing from your discard pile (for Hawkman, The Black Racer, The Lazarus Pit).'],
  bnResurrection: ['It shows only your own Crypt.', 'A card played from a Crypt doesn’t count for Hawkman.'],
  bnPhantomStranger: ['It counts as playing a card from your discard pile (Hawkman, The Black Racer, The Lazarus Pit).'],
  bnRestlessSpirit: ['It counts as playing a card from your discard pile (Hawkman, The Black Racer, The Lazarus Pit).'],
  bnNecromancy: ['It counts as playing a card from your discard pile (Hawkman, The Black Racer, The Lazarus Pit).'],
  bnBlackHand: ['It counts as playing a card from your discard pile (Hawkman, The Black Racer, The Lazarus Pit).'],
  bnBlMaxLord: ['He keeps his VP when he rises: destroyed, he goes to your Crypt, which still scores.'],

  // ── Justice League Dark (docs/games/dc-jld.md, jld.ts and jldCards.ts) ──
  jinx: ['“A card in your discard and/or score pile” is one card, from either place.'],
  scarabNecklace: ['“A card in your hand, discard pile, or score pile” is one card.', 'Mystic Ritual and Weakness have no card type.'],
  witchmarkedWitchfire: ['“A card in your hand and/or score pile” is one card, from either place.'],
  doctorDestiny: ['Its Reward’s “a card you control and/or in your score pile” is up to two cards.'],
  zatannaZataraNemesis: ['Its Reward’s “a card you control and/or from your discard pile” is up to two cards.'],
  witchmarkedWonderWoman: ['It puts up to two cards: a Defense and an Attack.'],
  staffOfMerlin: ['Playing the card is optional, and it can’t play a Nemesis.'],
  etriganSoulBound: ['The deal is optional: Seal him and the top Nemesis is beaten for nothing (still one Nemesis a turn).'],
  houdiniKey: ['Sealing a Location you only control puts it in your score pile for the turn; it goes back where it was at the end of the turn.'],
  newAvatarOfTheGreen: ['Sealing a Location you only control puts it in your score pile for the turn; it goes back where it was at the end of the turn.'],
  incorporeal: ['The card it plays goes back to the Line-Up as soon as it would leave play, so a Seal or destroy of it doesn’t happen.'],
  ember: ['The refill fills only the Line-Up’s gaps.'],
  lordSatanus: ['The Reward Seals first, then you may move the card to the top of your deck.'],
  merlin: ['The Reward Seals first, then you may move the card to the top of your deck.'],
  mordru: ['His Reward Transforms without the condition, into your discard pile.'],
  magicalShield: ['Its Defense works only while it’s in play, not from your hand.'],
  enchantressDzamor: ['She Transforms as a Defense, not when played.', 'The attacker Seals the Attack card, unless it was a Nemesis’s.'],

  // ── War of Light (docs/games/dc-war-of-light.md) ──
  get wlAtrocitus() { return wlPoolKey() === 'balanced' ? [] : ['The Attack happens only when his Devour is met.'] },
  wlcWonderWoman: ['It counts the card types in your discard pile alone, not your Crypt.'],
  wlSvVolthoom: [
    'His Power counts the card types in your discard pile alone, not your Crypt.',
    'Only one commander may be in play: with one already there you can’t call another. When he’s beaten, a stolen commander in play goes back to its player.',
  ],
  wlSvAgentOrange: [
    '“Gain any of the top cards” takes any number: none, or up to one from each foe’s discard pile.',
    'Beat him and choose 2 of the cards under him (all of them if there are 2 or fewer); the rest go back to their owners’ discard piles.',
  ],
  wlSvNekron: ['A card bought out of a Crypt goes into your own discard pile at its printed cost. A foe whose Crypt it came from gets 1 VP; your own Crypt gives none. Never a Super-Villain.'],
  wlSvButcher: ['Feeding him is a button, once a turn, while he’s on top.'],
  wlSvAtrocitus: ['Playing a Weakness while he’s on top is all it does: +2 Power, and it goes to the next player’s discard pile. It can’t be undone.'],
  wlSvSuperboyPrime: ['Power counts what you spent too. The card destroyed is the dearest one you bought or gained that turn still in your discard pile (ties: the first).'],
  wlSvParallax: ['The Power is taken as it’s made, so it can’t be spent first. Ties for the least go to the first player on the left; a player with no turn yet counts 0.'],
  wlSvKrona: ['Only plays count, not commander calls. Locked, you can still buy, use your other abilities and end your turn. Beating him lifts the lock.'],
  wlSvRelic: ['Dark cards still give their Power and plain lines; only their colour keywords (Madness, Undying, Dredge, Devour, Resurrect, Mill, Delirium, Tithe, Evolve) are off.'],
  wlSvAntiMonitor: ['Striking spends 1, 2, 3, 5, 8 or all of your Power, never his last point of health. The damage stays.'],
  // War of Light Balanced's Super-Villains: the passive while he is on top, then what owning him gives
  wlbSvPsychoPirate: ['The discard is random and comes before the draw, so a hand of one card is discarded and redrawn. Owned: +1 Power the first time you discard from your hand each turn, whatever made you.'],
  wlbSvRanx: ['A Battery never holds fewer than 1 Construct. Constructs already in play stay: the next Construct you play asks which one to destroy. Owned: your own Battery holds 1 more.'],
  wlbSvSinestro: ['The end-of-turn draw is 4 cards, not 5, for every player while he is on top. Owned: +1 Power each time a Madness goes off on your turn, up to +2.'],
  wlbSvAbraKadabra: ['A card you buy from the Line-Up goes on top of your deck, so you draw it first next turn. Owned: surveil 1 at the start of your turn.'],
  wlbSvGrodd: ['You choose the card from your hand; it goes on top of your deck and you then surveil 2. Owned: you may Recall one more card.'],
  wlbSvBrainiac: ['Only a swept card costing 4 or more is bottled, and no more than 4. Whoever beats him puts every bottled card into their discard pile. Owned: your Recall discards 1 fewer card (never fewer than 1).'],
  wlbSvBlackHand: ['The first card you play from your discard pile each turn: +1 Power and surveil 1. Owned: you may play one more card with Undying each turn.'],
  wlbSvBlackRacer: ['The oldest card swept at the end of the turn is destroyed instead of going under the main deck; the other swept card goes as usual. Owned: the first card you play from your discard pile each turn draws a card.'],
  wlbSvDarkseid: ['You discard a card at the start of each of your turns (none if your hand is empty). Owned: once each turn, discard a card for +2 Power and surveil 1; it is a button in your TAP bar.'],
  wlbSvLobo: ['Entomb 3 sends cards from the Line-Up into your Crypt at the start of your turn. Owned: +2 Power the first time you Entomb each turn.'],
  wlbSvDoomsday: ['Every Ember effect happens twice, for every player, while he is on top. Owned: +1 Power each time a card of yours is destroyed on your turn, up to +2.'],
  wlbSvTrigon: ['After he is beaten, the player who beat him destroys 2 cards from their hand or discard pile (as many as they have). Owned: your Delve counts 2 more cost.'],
  wlbSvKanjarRo: ['Every time Will is spent, it costs 1 more than printed. Owned: gain 1 Will at the start of your turn.'],
  wlbSvCyborgSuperman: ['The first Construct each player plays on their turn gives +1 Power and 1 Will. Owned: gain 1 Will each time you play a Construct, up to 2 a turn.'],
  wlbSvControllers: ['Nothing is swept at the end of a turn, so the Line-Up only refills what was bought. Owned: once each turn, spend 2 Will to Entomb 4; it is a button in your TAP bar.'],
  wlbSvVandalSavage: ['Resurrect 2 at the start of your turn, from any Crypt. Owned: +1 Power the first time you Resurrect each turn.'],
  wlbSvEclipso: ['No Undying plays, no Resurrect, and no Ember or Black Lantern card comes back at a reshuffle while he is on top. Owned: at the start of your turn you may destroy a card in your hand for +1 Power.'],
  wlbSvLexLuthor: ['A Victory Point costs 2 more (5 Power, not 3) while he is on top. Owned: once each turn you may Resurrect 3; it is a button in your TAP bar.'],
  // Saltroad's Calamities (docs/games/dc-saltroad.md "Calamities")
  srcSphinx: ['+1 Water once each of your turns, on the first Align line you meet, from a card you play or a Caravan trigger. Not on other players’ turns.'],
  srcGhulrath: ['Only the end-of-turn sweep goes under it, not a card you pay to Cycle. Beat it: take 2; the rest go home, swept cards to the bottom of the Road. A Mirage is never stolen.'],
  srcThirstMother: ['Playing a Thirst while it’s risen gives +2 Water, and the Thirst goes to the next player’s discard pile. It can’t be undone.'],
  srcGluttonSands: ['Feeding it is a button, once a turn: a card from your hand into your Tomb for +3 Water. Each feeding makes it cost 1 more. Feeding is not an Offer.'],
  srcSethakar: ['Buy a card out of any Tomb at its cost, into your discard pile. A foe whose Tomb it came from gets 1 Legend; your own Tomb gives none. Its Rising’s Offer fires your When you Offer cards only on your own turn.'],
  srcTollDjinn: ['Every 5th Water you make (bank Water doesn’t count; Unearthed Water does) goes to the foe with the least Legend, ties to the left, and only if they have less than you.'],
  srcZahir: ['A House counts as aligned with 3 or more of its cards in play: half each for the two Houses beside it, and a pair card counts for both.'],
  srcHathrax: ['Make more than 12 Water in a turn and the dearest card you gained that turn is destroyed: never a Thirst, a Mirage or a Calamity. A card you hitched can be destroyed.'],
  srcUlQamar: ['You use the Boon of the player on your left (the next seat), not your own. A Caravan over its camels keeps its cards until your next hitch.'],
  srcSimoom: ['10 health per player. Strikes need no Omens; the final buy still needs the toll. The top helpers other than the player who beats it get 3 Legend.'],
}

/** The set a card belongs to, from its id (Blackest Night's start with bn, War of Light's with wl). */
export function setOfCard(id: string): DcRulesSet {
  if (id.startsWith('sr')) return 'sr'
  if (id.startsWith('wl')) return 'wol'
  if (id.startsWith('bn')) return 'bn'
  if (jldCardOrNull(id)) return 'jld'
  return 'base'
}

const pick = <T,>(m: BySet<T> | undefined, game: DcRulesSet, own: DcRulesSet): T | undefined =>
  m ? (m[game] ?? m.any ?? m[own] ?? Object.values(m)[0]) : undefined

export interface CardRulings { keywords: { term: string; text: string }[]; rulings: string[] }

/** A card's keywords explained and its rulings. `card`: the face (its id, base or instance, and the words shown);
 *  `game`: the table's set, which picks a keyword's wording (defaults to the card's own set). */
export function rulingsFor(card: { id: string; text?: string }, game?: DcRulesSet): CardRulings {
  const id = card.id.split('#')[0]
  let data: DcCard | undefined
  try { data = dcCard(id) } catch { data = undefined }
  const own = setOfCard(id)
  const at = game ?? own
  const text = [card.text, data?.text, data?.firstAppearance, data?.afterBanner].filter(Boolean).join('\n')
  const probe: Probe = { id, set: own, text, card: data }
  const keywords: CardRulings['keywords'] = []
  const rulings: string[] = []
  // Saltroad has its own words: only the keywords that name it
  const sr = own === 'sr' || at === 'sr'
  for (const k of KEYWORDS) {
    if (sr && !k.sets?.includes('sr') && !k.text.sr) continue
    if (k.sets && !k.sets.includes(own) && !k.sets.includes(at)) continue
    if (!k.on(probe)) continue
    const t = sr ? k.text.sr ?? k.text.any : pick(k.text, at, own)
    if (t) keywords.push({ term: k.term, text: t })
    // a set's own rulings only at its table
    for (const r of [...(k.rulings?.any ?? []), ...(k.rulings?.[at] ?? [])]) rulings.push(r)
  }
  rulings.push(...(CARD_RULINGS[id] ?? []))
  return { keywords, rulings }
}

/** Something to show: a keyword or a ruling. */
export const hasRulings = (r: CardRulings) => r.keywords.length > 0 || r.rulings.length > 0
