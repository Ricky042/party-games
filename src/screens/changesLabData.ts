// The changes lab's list (/#/changes): what each commit changed that can be seen, newest first, and where to try it. A
// new commit with something to see gets an entry here, in the same commit (CLAUDE.md, "Docs"). A commit can't name its
// own hash, so `hash` is filled in by the next entry; the decision number is what identifies an entry.
export type LabId = 'lotr' | 'duel' | 'jld' | 'dc' | 'harmonies'

/** One place to try a change: a situation in a game's motion lab (lotrLabScenarios, duelLabScenarios, dcJldLabScenarios, dcLabScenarios, dcReworkLabScenarios, harmoniesLabScenarios; tested). */
export interface ChangeTry {
  label: string
  lab: LabId
  entry: string
  /** opens on Priya's phone, not Sam's */
  seat?: 'them'
  /** exactly what to do here, and what you should see */
  look: string
}

/** A place to try a change with no situation to open in the changes lab (a page of its own, the base set's DC lab): a link, and what to do there. */
export interface ChangeLink { label: string; href: string; look: string }

export interface Change {
  title: string
  /** what was wrong before */
  was: string
  /** what's different now */
  what: string
  tries: ChangeTry[]
  links?: ChangeLink[]
}

export interface CommitChanges {
  decision: number
  hash?: string
  /** other commits of the same piece of work: they get the star and open this entry too */
  also?: string[]
  date: string
  subject: string
  changes: Change[]
}

export const COMMIT_CHANGES: CommitChanges[] = [
  {
    decision: 660, date: '2026-12-16',
    subject: 'Emerald Dawn Line-Up rows read at a glance: keyword marks with numbers, Surveil in a box of its own',
    changes: [{
      title: 'Line-Up rows as marks',
      was: 'A Line-Up row spelled each keyword out on one line, so most of an Emerald Dawn card was cut off; Surveil was bold words with an eye.',
      what: 'In Emerald Dawn each keyword is its mark and number (DELVE, RECALL 2, WILL 3, ENTOMB 3…), +2 Power reads +2, a drawn card +1 card, on two lines. Surveil has a teal box of its own, Resurrect the sprout, and the marks are a little larger.',
      tries: [{ label: 'Emerald Dawn rack', lab: 'dc', entry: 'wlb-hints', look: 'Open the RACK: Saint Walker reads +1 · eye 2 · recall 2, the eye in a teal box.' }],
    }],
  },
  {
    decision: 659, hash: '0166e49', date: '2026-12-16',
    subject: 'Emerald Dawn v9: Delve and Will buffed, Ra’s al Ghul nerfed, each VP in a turn dearer, cheaper commanders and Locations',
    changes: [{
      title: 'Victory Points get dearer within a turn',
      was: 'Every Victory Point cost 3 Power, as many as you liked; the pile always showed 3, even when Lex Luthor made it dearer.',
      what: 'In Emerald Dawn each Victory Point bought in a turn costs 1 more than the last: 3, then 4, then 5. The pile and its BUY button show the price as it is now.',
      tries: [{ label: 'Emerald Dawn table', lab: 'dc', entry: 'wlb-hints', look: 'Open the RACK: the VP pile says cost 3. Buy one and it says cost 4.' }],
    }, {
      title: 'Card changes',
      was: 'Red’s Delve and Green’s Will cards were rarely worth buying; Ra’s al Ghul was called in half of all games.',
      what: 'Delve thresholds are lower and every Delve step gives 1 more Power; spending Will also draws a card. Ra’s al Ghul costs 5 and pays on the second card played from your discard pile. The 6-Power commanders cost 5, Jessica Cruz gains Will on each destroy (2 a turn), and every Location costs 4. Every third Super-Villain is drawn at random.',
      tries: [{ label: 'Emerald Dawn hand', lab: 'dc', entry: 'wlb-hints', look: 'Blood Rage reads “Or Delve — 2+: +4 Power; 4+: +5 Power.”' }],
    }],
  },
  {
    decision: 657, hash: 'ebfd87f', date: '2026-12-16',
    subject: 'Champion hints show each move’s win chance: WIN after the first choice, and the others against it',
    changes: [{
      title: 'Win chance on each hint',
      was: 'A hint said how often the Champion would make each move and the Power it leads to, but not how it changes your chance to win.',
      what: 'The first choice shows WIN and your chance of winning once the turn is played out its way; the second and third show how much more (▲) or less (▼) likely they leave you to win. War of Light and Emerald Dawn alike. When the order makes no difference they read ±0%.',
      tries: [
        { label: 'Emerald Dawn', lab: 'dc', entry: 'wlb-hints', look: 'After a few seconds each row has a third number: WIN on the first, ▲/▼/± on the others.' },
        { label: 'War of Light', lab: 'dc', entry: 'wl-hints', look: 'The same column in a War of Light room.' },
      ],
    }],
  },
  {
    decision: 656, hash: '2988250', date: '2026-12-15',
    subject: 'Emerald Dawn gets Champion hints, the win-chance bar, Move grades and "Why?" from its own Champion',
    changes: [{
      title: 'Hints in Emerald Dawn',
      was: 'An Emerald Dawn room had no CHAMPION HINTS or MOVE GRADES switch: the only nets were War of Light’s and the base set’s.',
      what: 'Both switches are back in an Emerald Dawn lobby. The hints strip shows the shipped Emerald Dawn Champion’s guess at your Power this turn, your VP, and its top three moves, each with how often it would pick it and the Power it leads to; each seat has the win-chance bar; moves are graded. A newer G champion, once shipped, gives the hints too (after a reload).',
      tries: [
        { label: 'Hints on your turn', lab: 'dc', entry: 'wlb-hints', look: 'After a few seconds the strip fills in above the bottom bar: Power, VP, then up to three moves with a percentage and a Power each (tap ▴ to open it on a smaller phone).' },
        { label: 'The lobby', lab: 'dc', entry: 'wl-balanced-lobby', look: 'Tap CHANGE ›: CHAMPION HINTS and MOVE GRADES are under THE TABLE.' },
      ],
    }],
  },
  {
    decision: 640, hash: 'bb7560f', date: '2026-12-10',
    subject: 'Champion trash talk, round two: harder lines, an opening monologue, and bots that take turns',
    changes: [{
      title: 'Well well well',
      was: 'A Champion opened with one line, and two Champions could talk over each other.',
      tries: [],
      what: 'About 100 more (and harder) lines. The game opens with one Champion’s monologue, a bubble at a time ("well well well… if it isn’t Ricky… back for more?"); with two Champions, the other heckles it. Everything the bots say now waits its turn at the table, and a reaction that would come too late is dropped.',
      links: [{ label: 'A real game', href: '/#/', look: 'Start DC with two Champion bots: the monologue plays line by line, the other bot heckles, and lines never land on top of each other.' }],
    }],
  },
  {
    decision: 638, hash: '21008b0', date: '2026-12-10',
    subject: 'Champion bots trash-talk: emotes and chat lines about the game, on the host’s phone',
    changes: [{
      title: 'Champion seats talk back',
      was: 'Bots never said or emoted anything.',
      tries: [],
      what: 'A Champion bot reacts to the game: a big buy, beating a Super-Villain, an Attack landing on you, you taking a Weakness, your small or big turn, taking too long, the win or the loss, and your own chat and emotes. Playful lines about the game only, never repeating until a pool runs out. Lower levels stay quiet. Mute a seat or turn emotes off in TABLE TALK as before.',
      links: [{ label: 'A real game', href: '/#/', look: 'Start DC alone with a Champion bot (base set or War of Light), buy and attack, and let a turn sit for 45 s. Emotes and CHAT lines come from the bot; a lower-level bot says nothing.' }],
    }],
  },
  {
    decision: 633, hash: 'd3fd455', date: '2026-12-10', also: ['0eb1cf5', 'c07bf3f', 'e0c4831', '2bdbef1'],
    subject: 'Emerald Dawn: a cinematic look for every choice, news, avoided and attack screen',
    changes: [
      {
        title: 'Every pick is a scene',
        was: 'Recall, Surveil, Destroy and the rest all looked alike, and a Select 4 showed two places that overlapped.',
        what: 'Each keyword has its own colour and slamming shout, a big count, and a rail showing every place. A picked card goes back when you tap it. The pick tiles show the card text as lines, with keyword icons.',
        tries: [
          { label: 'Recall', lab: 'dc', entry: 'wlb-recall', look: 'Blue band, RECALL!, three places; tap a picked card to put it back.' },
          { label: 'Surveil', lab: 'dc', entry: 'wlb-surveil', look: 'Indigo band, SURVEIL 2!, the order disc off the cost.' },
          { label: 'Resurrect', lab: 'dc', entry: 'wlb-resurrect', look: 'Slate ground, every Crypt on its stone.' },
          { label: 'Two-Face', lab: 'dc', entry: 'wlb-twoface', look: 'CALL IT! over the split coins.' },
          { label: 'Relic', lab: 'dc', entry: 'wlb-knock', look: 'A discard pick among the cards in play.' },
        ],
      },
      {
        title: 'What happened to you, avoided, incoming',
        was: 'These takeovers were plain rays on a flat ground.',
        what: 'The same layouts now sit on a dotted, vignetted ground with black ribbons; NOT A SCRATCH gets a starburst and bigger cards.',
        tries: [
          { label: 'Incoming', lab: 'dc', entry: 'wlb-incoming', look: 'Take it or block it.' },
          { label: 'Not a scratch', lab: 'dc', entry: 'wlb-avoided', look: 'Take it, then OK through the top card.' },
          { label: 'What happened', lab: 'dc', entry: 'wlb-hit', look: 'The news sheet after a hit.' },
          { label: 'Hands shown', lab: 'dc', entry: 'wlb-shown', look: 'Green ground with its ribbon.' },
          { label: 'Confirmed', lab: 'dc', entry: 'wlb-reveal-confirmed', look: 'Answer the reveal and wait.' },
        ],
      },
    ],
  },
  {
    decision: 612, date: '2026-12-09', hash: 'a2e5d26',
    subject: 'War of Light Balanced: sounds and animations for the new keywords',
    changes: [
      {
        title: 'You can see and hear it happen',
        was: 'The new keywords showed only a word, mostly in silence.',
        what: 'Recall, Delve, Entomb, Ember, Will, building and losing a Construct, claiming a villain and a commander clearing your starters each have their own sound and effect.',
        tries: [
          { label: 'Call a commander', lab: 'dc', entry: 'wlb-motion-call', look: 'Starters fly into the commander and burn.' },
          { label: 'Build a Construct', lab: 'dc', entry: 'wlb-motion-construct', look: 'The slot rings; a destroyed one cracks.' },
        ],
      },
    ],
  },
  {
    decision: 611, date: '2026-12-09', hash: '6847a8a',
    subject: 'War of Light Balanced: each commander asks for its own things',
    changes: [
      {
        title: 'A checklist, not one count',
        was: 'Every commander asked for 2 or 4 cards of one keyword, listed in rows.',
        what: 'The 4-cost commanders ask two different things and the 6-cost three: card types, keywords, and things you have done. The sheet is two cards to a row, each with its checklist.',
        tries: [
          { label: 'The twelve', lab: 'dc', entry: 'wlb-commanders', look: 'Two to a row, every line with its pips.' },
          { label: 'One ready', lab: 'dc', entry: 'wlb-commanders-ready', look: 'Karu-Sil on top with a live CALL 4.' },
        ],
      },
    ],
  },
  {
    decision: 610, date: '2026-12-09', hash: 'e80e58f',
    subject: 'War of Light Balanced: every Construct can be played instead of built',
    changes: [
      {
        title: 'BUILD IT or PLAY IT',
        was: 'A Construct with no effect on the way in could only go into the Battery.',
        what: '23 Constructs gained a smaller "Or play it" effect. Playing one asks BUILD IT or PLAY IT; a Construct played once takes no slot. With the Battery full, any Construct asks.',
        tries: [
          { label: 'A full Battery', lab: 'dc', entry: 'wl-balanced-full', look: 'The 4th Construct asks BUILD IT or PLAY IT.' },
        ],
      },
    ],
  },
  {
    decision: 609, date: '2026-12-09', hash: 'af24d3d',
    subject: 'War of Light Balanced: Delve reads as a ladder',
    changes: [
      {
        title: 'Delve steps, one rung each',
        was: 'Delve was one run of text: "Or Delve — 4+: +4 Power; 8+: +6 Power".',
        what: 'Full size, each step is its own rung: the cost in a red block, what it gives beside it. Small cards show a compact one-line form.',
        tries: [
          { label: 'Delve cards', lab: 'dc', entry: 'wlb-delve-card', look: 'Tap Wrath of the Red: two rungs of equal width. On the small cards, the red marks and numbers.' },
        ],
      },
    ],
  },
  {
    decision: 608, date: '2026-12-09', hash: 'a3d7a00',
    subject: 'War of Light Balanced: Will off the top bar corners, into the pile rail',
    changes: [
      {
        title: 'A cleaner top bar, and a WILL box',
        was: 'Each seat in the top bar carried Will, Victory Point and Crypt chips on its disc, and your own Will was also a chip under the Battery.',
        what: "Seats show Will as ten notches under the disc and no Crypt chip. Your Will is a box in the pile rail, where the Tithe was. A player's sheet shows HAND, DECK, DISCARD, CRYPT, WILL and their commander.",
        tries: [
          { label: 'The table', lab: 'dc', entry: 'wl-balanced-table', look: 'Top bar: a notch bar under each disc, no green or Crypt corner chips. Under your hand: DISCARD, CRYPT, then WILL 4/10 with ten cells. Tap an opponent: CRYPT and WILL counts and NO COMMANDER YET, no Threshold or Delirium.' },
        ],
      },
    ],
  },
  {
    decision: 607, date: '2026-12-09', hash: '3fdd3a1',
    subject: 'War of Light Balanced: no hero draft, no cut-keyword gauges, and Recall shows as your own',
    changes: [
      {
        title: 'No draft, no dealt hero',
        was: 'Balanced still offered a draft and dealt each seat a hero it never used.',
        what: "The lobby has no draft row. A seat shows the player's initial until they call a commander, then its face.",
        tries: [],
        links: [{ label: 'A real game', href: '/#/', look: 'Start DC with Balanced on: the lobby has no draft row and every seat shows an initial until a commander is called.' }],
      },
      {
        title: 'No gauges for cut keywords',
        was: 'The Mill chip, the Delirium gauge, threshold pips and Tithe still showed, though Balanced has none of them.',
        what: 'The pile rail is just DISCARD, the UNDYING badge and CRYPT.',
        tries: [
          { label: 'The pile rail', lab: 'dc', entry: 'wlb-commanders', look: 'Close the commanders sheet. No Mill chip on the table; under your hand, DISCARD, UNDYING and CRYPT only.' },
        ],
      },
      {
        title: 'Recall reads as your own',
        was: "Recall's discards off your deck were reported as done to you by the last card played, its prompts showed Aquaman's Trident, and notes like WILLGAIN! and FINAL! popped up.",
        what: 'Your Recall discards are not reported against you, the Recall and Return prompts show their own card, and internal notes stay hidden.',
        tries: [],
        links: [{ label: 'A real game', href: '/#/', look: 'Start DC with Balanced on and end a turn with a Recall card in your discard pile: the prompt shows that card, and nothing says it was done to you.' }],
      },
    ],
  },
  {
    decision: 606, hash: '0b76d5e', date: '2026-12-09',
    subject: 'War of Light Balanced: 18 new Super-Villains you keep in your Battery, Menace, and 12 new commanders',
    changes: [
      {
        title: 'Menace on the Super-Villain',
        was: 'Villains could be beaten turn after turn, so their effects hardly showed.',
        what: 'When a villain turns face up, its price rises by the players still in. It falls 1 at each turn-end without a reveal, so a big turn is never walled off for long.',
        tries: [
          { label: 'Menace', lab: 'dc', entry: 'wlb-menace', look: 'The villain tile shows a +N badge, the MENACE chip is lit and the banner box explains it.' },
        ],
      },
      {
        title: 'Owned villains in your Battery',
        was: 'A beaten villain asked trophy or weapon, and gave little back.',
        what: "It goes straight into your Battery, outside the 3 slots, works every turn, scores its VP and can't be touched.",
        tries: [
          { label: 'Owned villains', lab: 'dc', entry: 'wlb-owned', look: 'Beaten villains share one row with your Locations under the Battery (a divider between); a villain with a live button breathes a gold ring. TAP a pill to see its ability.' },
        ],
      },
      {
        title: 'Villain passives that change the table',
        was: 'The old passives were few and mostly the same.',
        what: 'Each of the 18 villains twists a rule while on top (Ranx: two slots; Brainiac: a bottle of swept cards) and gives an Owned ability.',
        tries: [
          { label: 'Ranx on top', lab: 'dc', entry: 'wlb-ranx', look: 'The Battery shows two slots, not three.' },
          { label: "Brainiac's bottle", lab: 'dc', entry: 'wlb-brainiac', look: 'The bottle count shows the swept cards under him.' },
        ],
      },
      {
        title: 'Twelve new commanders',
        was: 'The commanders were the old ones with the old effects.',
        what: "Two a colour, cost 4 (unlock 2) and cost 6 (unlock 4), each with a new ongoing in its colour's keyword.",
        tries: [
          { label: 'The commanders', lab: 'dc', entry: 'wlb-commanders', look: 'Twelve commanders with new names, pictures and ongoing lines.' },
        ],
      },
    ],
  },
  {
    decision: 600, hash: 'fb359bf', date: '2026-12-08',
    subject: 'War of Light: a drawn card turns over once, the Crypt stays put after READ, and repeated cards stack',
    changes: [
      {
        title: 'A drawn card turns over once',
        was: 'In War of Light a drawn card could turn over twice: its back turned away where the card used to sit, and the card turned in a little higher or lower, when the hint strip or pill bars moved the hand.',
        what: 'The back follows its card while it turns, so a draw turns over once, in one place, as in the base set.',
        tries: [
          { label: 'Draw a card', lab: 'dc', entry: 'wl-draw', look: 'The drawn card flies in face down and turns over once, where it lands.' },
        ],
      },
      {
        title: 'The Crypt stays put after READ',
        was: 'Reading a card while choosing from the Crypts, then pressing Back, dealt every Crypt again from the start.',
        what: 'The card opens over the Crypts; Back leaves them as they were, your pick kept.',
        tries: [
          { label: 'Read, then Back', lab: 'dc', entry: 'wl-crypt', look: 'At White Light, READ a card, then Back: no headstones rise again, nothing flies in.' },
        ],
      },
      {
        title: 'Repeated cards stack in a Crypt',
        was: 'Three Punches in a Crypt were three cards side by side, squeezing everything else smaller.',
        what: 'The same card lies as one stack, the cards under it peeking out, marked ×3 on its right edge; a tap takes one.',
        tries: [
          { label: 'Punch ×3', lab: 'dc', entry: 'wl-crypt', look: 'At White Light: your Punches are one stack ×3, Sam’s Vulnerabilities ×2.' },
        ],
      },
    ],
  },
  {
    decision: 599, hash: 'ca1449e', date: '2026-12-08',
    subject: 'War of Light: small fixes (news, the VP tab, what Agent Orange stole, Location pills)',
    changes: [
      {
        title: 'What Agent Orange has stolen',
        was: 'The cards under Agent Orange were only a count: there was no way to see what he had taken, or from whom.',
        what: 'His card, opened while he is on top, lists every card under him, whose it was (yours in gold) and its cost.',
        tries: [
          { label: 'Four under him', lab: 'dc', entry: 'wl-pvd-agent-orange', look: 'Tap Agent Orange on top: UNDER HIM · 4 STOLEN, one row per card, You in gold.' },
        ],
      },
      {
        title: 'The VP tab counts everything outside your cards',
        was: 'The VP tab counted only the Victory Points you had bought.',
        what: 'It adds trophies and Super-Villain bonuses, and says which is which (“2 bought · 5 from trophies”).',
        tries: [{ label: 'Your VP tab', lab: 'dc', entry: 'wl-vp', look: 'Open the Victory Points tab: the caption says what each VP is from, and the big number adds them all.' }],
      },
      {
        title: 'The news says what it means',
        was: 'Ryut’s card put on top of your deck read BACK IN YOUR HAND!; Dredge said how many cards it destroyed, not which; Sapphire Gaze’s mill came out as the Attack’s doing.',
        what: 'A card put on top reads as put on top; Dredge names the cards destroyed to pay; a Defense’s own effect is told as the Defense’s.',
        tries: [{ label: 'Dredge', lab: 'dc', entry: 'wl-dredge', look: 'After Skallox comes back, the news names Fear Gas and Arkillo as destroyed off your deck to pay.' }],
      },
    ],
  },
  {
    decision: 598, hash: 'b49253c', date: '2026-12-07',
    subject: 'Hoard Rush: a dungeon builder prototype, in five looks',
    changes: [{
      title: 'Build a dungeon',
      was: 'Hoard Rush was only a design doc.',
      what: 'A dungeon builder lab: dig rooms out of rock and fill them with traps, monsters, treasure and decor on an isometric board, in five looks (Torchlit Keep, Crystal Caverns, Overgrown Ruins, Molten Forge, Frozen Crypt). No rules yet.',
      tries: [],
      links: [{ label: 'Dungeon Builder', href: '#/dungeon-lab', look: 'Drag across rock to dig; pick Beasts › Goblin and tap a floor; tap each look swatch; turn the view; then Surprise me.' }],
    }],
  },
  {
    decision: 595, hash: 'a69c556', date: '2026-12-06',
    subject: 'War of Light: Lantern Forge, an engine-builder mode with a Battery',
    changes: [
      {
        title: 'A Battery of charged cards',
        was: 'War of Light had engine words (Mill, Delirium, Tithe, Devour…) but no way to build an engine that keeps going.',
        what: 'In Lantern Forge a hand card with a Battery line can be charged instead of played. It sits in your Battery (4 slots), scores its VP, can’t be attacked, and its line goes off every turn.',
        tries: [
          { label: 'The lobby', lab: 'dc', entry: 'wl-forge-lobby', look: 'THE GAME card says LANTERN FORGE · PROTOTYPE; under WAR OF LIGHT the row is ticked and the hero draft is on.' },
          { label: 'Your turn, two charged', lab: 'dc', entry: 'wl-forge-table', look: 'Green Battery pills in the ON bar, lit “✓ went off” when a line fires.' },
          { label: 'Charge a card', lab: 'dc', entry: 'wl-forge-charge', look: 'Open the card: CHARGE INTO YOUR BATTERY.' },
          { label: 'A full Battery', lab: 'dc', entry: 'wl-forge-discharge', look: 'CHARGE · DISCHARGE ONE asks which card goes to your discard pile.' },
          { label: 'A line read in full', lab: 'dc', entry: 'wl-forge-zoom', look: 'The green BATTERY tag and “Battery — …” line on the card.' },
        ],
      },
    ],
  },
  {
    decision: 594, hash: 'c699190', date: '2026-12-06',
    subject: 'Rulings off the card, and Saltroad’s keywords in them',
    changes: [
      {
        title: 'RULINGS moves off the card',
        was: 'A card read in full ended with a RULINGS › line inside its face, taking room from the card in every set.',
        what: 'A small RULINGS pill sits in the top row, beside ← Back. The card keeps all its room; the sheet is the same.',
        tries: [
          { label: 'Base set', lab: 'dc', entry: 'lookup', look: 'Close the sheet: no RULINGS line on the card. Tap the pill at the top: the sheet comes back.' },
          { label: 'A Calamity', lab: 'dc', entry: 'sr-toll', look: 'Tap RULINGS at the top: Calamity, Rising, Omen and the trophy-or-weapon rule.' },
        ],
      },
      {
        title: 'Saltroad’s keywords explained',
        was: 'At a Saltroad table the sheet knew none of its words (Cache, Mirage, Align…) and showed the War of Light ones.',
        what: 'Align, Trail, Mirage, Offer, Cache, Unearth, Caravan, Raid, Ward, Omen, Tomb, Thirst, Bazaar, Calamity, While risen, Rising and Vow and Boon, in the doc’s own words, with their rulings.',
        tries: [{ label: 'Mirage Pyre', lab: 'dc', entry: 'sr-lookup', look: 'The sheet is up: MIRAGE and OFFER explained, with their rulings, and no Attack or Crypt.' }],
      },
    ],
  },
  {
    decision: 592, hash: 'ee20187', date: '2026-12-06',
    subject: 'Saltroad: a Calamity says less',
    changes: [
      {
        title: 'Less text on a Calamity',
        was: 'The risen Calamity’s sheet said its rule twice (ON TOP NOW and While risen), every Calamity ended “Beaten: a Trophy or a Weapon”, and the sheet named the next Calamity.',
        what: 'The panel says the rule once; Trophy or Weapon is a known rule (the Helper says it); the next Calamity stays hidden.',
        tries: [{ label: 'The Sphinx', lab: 'dc', entry: 'sr-table', look: 'Tap the risen Calamity: ON TOP NOW, its effect, the Omen toll, and nothing twice.' }],
      },
    ],
  },
  {
    decision: 591, hash: 'f00882b', date: '2026-12-06',
    subject: 'Saltroad table fixes: RESERVE in the bottom bar, WATER on the play tag, a seamless top, Low Sun in the log',
    changes: [
      {
        title: 'RESERVE in the bottom bar',
        was: 'A Bazaar card’s sheet had a dashed RESERVE IT · FREE button, a line about the Reserve and “Road next” over the card.',
        what: 'The bar reads Back · RESERVE · BUY FOR n. Short of Water it reads Back · RESERVE · n MORE WATER TO BUY. The extra lines are gone.',
        tries: [{ label: 'A Bazaar card', lab: 'dc', entry: 'sr-table', look: 'Open the rack and tap a Bazaar card: RESERVE sits between Back and BUY.' }],
      },
      {
        title: 'WATER on the play tag, and a seamless top',
        was: 'A card played from the hand flew to the burst saying +1 POWER, and the band behind the status bar was darker than the parchment.',
        what: 'The tag says +1 WATER (and so do two result tags). The band’s parchment washes are sized to the screen, so it runs into the page.',
        tries: [{ label: 'Play a card', lab: 'dc', entry: 'sr-table', look: 'Play a card from the hand: the tag says WATER. Look at the top edge: no darker strip.' }],
      },
      {
        title: 'Low Sun says so',
        was: 'Low Sun’s 2 Omens (fewest Legend, at the start of the turn) came with nothing to say where from.',
        what: 'The log reads “Low Sun: … has the fewest Legend: +2 Omens.”',
        tries: [{ label: 'The log', lab: 'dc', entry: 'sr-table', look: 'Open the log: Omen lines say where they came from.' }],
      },
    ],
  },
  {
    decision: 589, hash: '33f4719', date: '2026-12-05',
    subject: 'Saltroad P4 round 4: a new Vow and Boon for the Vizier, bank Caches count, seven cards retuned',
    changes: [
      {
        title: 'The Vizier of Scales: a Vow you can keep',
        was: 'The Vizier’s Vow needed an Unearth card, and there are only about 10 in the Road, most costing 5 or more: bots never kept it in about half their games, and the Boon needed an Unearth card too.',
        what: 'Vow: “Cache 4 times in the game.” Every Cache that puts Water on a Caravan card counts, from the bank too. Boon: “Once each turn, you may Unearth. If you Unearthed 5 or more, +1 Omen.” Never kept: 16% of games, from 49%.',
        tries: [{ label: 'The Vizier', lab: 'dc', entry: 'sr-vow-progress', look: 'Tap the Vizier of Scales: the Vow reads “Cache 4 times in the game.” and the Boon is the once-a-turn Unearth.' }],
      },
      {
        title: 'A Cache from the bank is a Cache',
        was: 'Only Caching your own Water set off “When you Cache” lines, so the cards that Cache from the bank never fed Counting House, Smuggler’s Map or the Assay-Hall.',
        what: 'A Cache from the bank sets them off too. A Cache made by a “When you Cache” line (Merit Goldscale’s Boon) sets nothing off, so nothing chains.',
        tries: [{ label: 'The table', lab: 'dc', entry: 'sr-table', look: 'A rule change: nothing new to see; Counting House and the Assay-Hall now pay on the bank Caches.' }],
      },
      {
        title: 'Seven Ember and Ledger cards retuned',
        was: 'Embers won too often and Ledgers too little.',
        what: 'Pyre-Acolyte and Bone Brazier’s Offer lines give +1 Water (was +2); Sun-Wheel Offers 2 at the start of your turn (was 1); The Sun Altar’s Omen needs a card costing 2 or more; Treasurer costs 3; Salt-Weigher’s Align 2 Unearths; The Assay-Hall’s Omen comes at 4 Unearthed.',
        tries: [{ label: 'The cards', lab: 'dc', entry: 'sr-table', look: 'Tap a Bazaar card: the retuned Ember and Ledger cards read their new numbers.' }],
      },
    ],
  },
  {
    decision: 588, hash: 'c6fd781', date: '2026-12-05',
    subject: 'Saltroad P4 round 3 and P6 Helper tips: Funeral Procession, smaller Vows, a better Expert, Saltroad’s own tips',
    changes: [
      {
        title: 'Funeral Procession: Offer what a full Caravan sends away',
        was: 'A card sent away by a full Caravan always went to the discard pile.',
        what: 'After SEND AWAY you are asked whether to OFFER that card into your Tomb instead. On your own turn your “When you Offer” lines go off and it counts for the Ember Vows; off your turn only the Tomb count moves, and the question says so.',
        tries: [{ label: 'A full Caravan', lab: 'dc', entry: 'sr-caravan-full', look: 'Run it and send a card away: a new question asks whether to OFFER it into your Tomb.' }],
      },
      {
        title: 'The Calamity and Waterskin names fit the rack',
        was: 'A long Calamity name was cut short on its rack tile, and Waterskin was cut beside BUY at 390 wide.',
        what: 'The Calamity tile shows its name at 14px over two lines at most, and on phones under 420 wide only its first part (“The Sleeping Sphinx”; the sheet keeps the whole name). Waterskin is 13px (12 under 380) so it fits beside BUY.',
        tries: [{ label: 'The rack', lab: 'dc', entry: 'sr-toll', look: 'Close the Calamity: its rack tile shows the name whole (short form under 420 wide), and the Waterskin tile reads Waterskin in full beside BUY, at 390 and 375 too.' }],
      },
      {
        title: 'Smaller Vows and a better Expert',
        was: 'Bots never kept Sefa’s or the Vizier’s Vow in almost every game; Sefa bought almost no Dunerunners.',
        what: 'Old Tamun: hitch your 5th card; Sefa: meet Trail 2 times; the Vizier: Unearth 2 or more Water. Ishkar’s Boon gives up to +2 Water. The Expert starts in its Master’s House, plays Rations and Waterskins before its Trail chain, and strikes the Simoom late in the game. Vows never kept: 19% of games, from 46%.',
        tries: [{ label: 'Vow sizes', lab: 'dc', entry: 'sr-vow-progress', look: 'Tap a Master: Tamun, Sefa and the Vizier show the new numbers.' }],
      },
      {
        title: 'Saltroad’s own tips',
        was: 'A Saltroad room showed War of Light’s tips, in Power and VP.',
        what: 'Saltroad has its own first-game tips in its own words: the Vow, hitching, a full Caravan, the Bazaar, Waterskins, Reserve, Omens, Inscribe, Calamities, each keyword, Raids, Thirst and ending a turn. The tutorial’s Priya’s-turn panel now sits at the top, so the YOUR MASTER footer shows.',
        tries: [],
        links: [{ label: 'Part six: Saltroad', href: '#/tutorials/dc/6', look: 'Play on to Priya’s turn: the panel sits at the top of the screen and the YOUR MASTER footer shows below.' }],
      },
    ],
  },
  {
    decision: 587, hash: 'bd0734b', date: '2026-12-05',
    subject: 'Saltroad P6: Learn to play, part six, and Legend and Master in a Saltroad room',
    changes: [
      {
        title: 'Saltroad has a Learn to play',
        was: 'Saltroad had no tutorial; its Helper link went nowhere, and a Saltroad room still said VP on the Trophy sheet and HERO in the foe-turn footer.',
        what: 'DC part six walks two turns as Ilun against Priya: pick a Master and read the Vow, hitch into the Caravan, play two Mirages to keep the Vow, align a House, Inscribe Omens into Legend, Reserve, and beat the Sphinx for a Trophy. A Saltroad room now says Legend on the Trophy sheet and the Calamity line, Waterskin on the rack tile, and MASTER in the footer.',
        tries: [],
        links: [{ label: 'Part six: Saltroad', href: '#/tutorials/dc/6', look: 'Follow the guide to the end: every step rings one control, and after BUY on the Sphinx it asks you to take it as a Trophy (TROPHY · 4 LEGEND).' }],
      },
    ],
  },
  {
    decision: 586, hash: '0e35302', date: '2026-12-05',
    subject: 'Saltroad P4 round 2 and P5: Vows resized, an Inscribe and Legend retune, an end on an empty Road, and the salt look',
    changes: [
      {
        title: 'Saltroad looks like its own world',
        was: 'Saltroad wore the DC look: tan cards, crypt and crown counters on the seats, no House marks, and the lobby in DC colours.',
        what: 'A salt skin: sand and bone, indigo night, gold and lapis. House glyphs on cards, pills and the player strip; Wardens in terracotta. A Caravan / Vow / Omen strip shows your engine; Inscribe and the Calamity toll have their own faces, and the lobby pass wears the skin. Every card has its painted art (Claude’s picks, provisional).',
        tries: [
          { label: 'Hitch', lab: 'dc', entry: 'sr-hitch', look: 'Run it: Well-Mason leaves your hand for your Caravan, a camel slot fills, HITCH in the log, and the Vow meter moves if it counts hitches.' },
          { label: 'A full Caravan', lab: 'dc', entry: 'sr-caravan-full', look: 'Run it: every camel slot is filled in gold, and the SEND AWAY sheet fits at 375 wide.' },
          { label: 'Vows', lab: 'dc', entry: 'sr-vow-progress', look: 'Your Master shows LOCKED with part-filled pips and n / N; Sam’s Vow is kept (a filled badge with the sun-disc). Each seat has a Legend chip, not a crown.' },
          { label: 'Inscribe', lab: 'dc', entry: 'sr-inscribe', look: 'Run it: Omens drop by 3, your Legend goes up by 1, and INSCRIBE is gone for the turn.' },
          { label: 'Reserve', lab: 'dc', entry: 'sr-reserve', look: 'Run it: the first Bazaar card goes to your Reserve; every TAP pill fits at 375 without a sideways scroll.' },
          { label: 'A Calamity’s toll', lab: 'dc', entry: 'sr-toll', look: 'The Calamity in night and gold, CALAMITY · n LEGEND in its head and its Omen toll; you are one Omen short.' },
        ],
      },
      {
        title: 'Saltroad balance, round 2',
        was: 'Vows were kept around turn 15 or never (73%), Caravans stayed small, printed Legend counted too much, and one game in 1,150 could never end: the Road ran out and nobody bought from the frozen Bazaar.',
        what: 'Inscribe costs 3 / 5 / 7 Omens. Only cards costing 6 or more give 1 Legend. A Caravan line with no limit goes off once a turn. All ten Vows are resized (Sefa: meet Trail 3 times in the game). 14 cards retuned. An empty Road now starts the last round. The Expert plays the Caravan and Vows better and never hitches into a full Caravan.',
        tries: [
          { label: 'Vow sizes', lab: 'dc', entry: 'sr-vow-progress', look: 'Tap your Master: the Vow text and its N match the new sizes (Hadra 4 in the Caravan, Ilun 2 Mirages, Kesh 6 cards, and so on).' },
        ],
      },
    ],
  },
  {
    decision: 578, hash: '8515090', date: '2026-12-04',
    subject: 'Saltroad P1: our own desert-caravan world on the War of Light engine, playable against bots behind a switch',
    changes: [
      {
        title: 'A new set to play: Saltroad (prototype)',
        was: 'Saltroad was only a design: the DC setup sheet had a Coming soon row in its place.',
        what: 'SALTROAD · PROTOTYPE in the setup sheet runs the War of Light engine with its own 64 cards, 10 Caravan Masters with Vows and Boons, and 4 Calamities, against the Easy to Expert bots. Hitch cards into your Caravan (5 camels), Inscribe Omens into Legend, Reserve a card for later, and see the next card on the Road and next Calamity. The words change: Water, Legend, Bazaar, Calamity, Road. The look is still mostly the DC one (P5).',
        tries: [
          { label: 'The lobby', lab: 'dc', entry: 'sr-lobby', look: 'The setup sheet has a SALTROAD row marked PROTOTYPE where Coming soon was; turning it on turns War of Light, Blackest Night and Lantern Ages off and the draft on.' },
          { label: 'Your turn', lab: 'dc', entry: 'sr-table', look: 'The rack says WATER and LEGEND, the line-up is the BAZAAR. INSCRIBE and RESERVE pills (RESERVE may need a sideways scroll), an Omens badge and Vow progress on your Master. Tap a card: HITCH and RESERVE buttons in the zoom. No War of Light pile rail.' },
        ],
      },
    ],
  },
  {
    decision: 576, hash: '4c5eaf8', date: '2026-12-04',
    subject: 'Lantern Ages: War of Light drafted from three Ages of card structures, as a prototype for 2 to 5',
    changes: [
      {
        title: 'A new game: Lantern Ages (prototype)',
        was: 'War of Light could only be played from its five-card Line-Up, where an early lead ran away with the game.',
        what: 'A War of Light mode drafted 7 Wonders Duel style: each Age deals a pyramid of cards, the bottom row open, rows above alternating face down and face up. Take up to 2 a turn (a buy, or SALVAGE a card for +2 Power); a card opens when both cards over it have gone, and a face-down one turns up. If nothing is taken, the longest-open card erodes. Three Ages by cost, then the last round. On More games, in the DC lobby (LANTERN AGES under WAR OF LIGHT) and in solo test mode.',
        tries: [
          { label: 'Age I', lab: 'dc', entry: 'ages-start', look: 'The structure fills the rack: AGE I, cards left and Takes 0/2 above it, the Super-Villain as a chip. Open cards have gold rings when affordable; tap a darkened covered card: AGE I · UNDER N CARDS. Tap an open card: SALVAGE · +2 POWER.' },
          { label: 'Two takes, a flip', lab: 'dc', entry: 'ages-flip', look: 'Run it: two bottom cards bought, the face-down card above them turns face up and opens, Takes 2/2 in red, the open cards dim.' },
          { label: 'Five players, Age III', lab: 'dc', entry: 'ages-5p-age3', look: 'AGE III with BEGINS: the six-wide bottom row should fit at 375 wide.' },
          { label: 'Watching', lab: 'dc', entry: 'ages-watch', look: 'Run it: Sam salvages one card, then buys another; the log says both.' },
        ],
        links: [{ label: 'More games', href: '#/', look: 'On Home open More games: Lantern Ages wears a PROTOTYPE chip over a power battery and a pyramid of cards. Start a solo test (Lantern Ages, 2 seats), draft commanders and play an Age.' }],
      },
    ],
  },
  {
    decision: 574, hash: '8b591ab', date: '2026-12-04',
    subject: 'DC: bots go by their hero, the win-chance bar keeps one size, and the review grades every move',
    changes: [
      {
        title: 'The review grades every move, like a chess game review',
        was: 'The review only showed your three biggest mistakes, and only when MOVE GRADES was on.',
        what: 'Every move of yours is graded, switch on or off (off: graded at the end, "Grading your moves… n/N"). The sheet adds ACCURACY (a chess-site score and the grade counts) and EVERY MOVE: each move by your turn with its badge, grade and the better or best move with what it cost. ALL or TO IMPROVE filters it. The strip reads "Accuracy NN% · N mistakes".',
        tries: [
          { label: 'War of Light review', lab: 'dc', entry: 'wl-review', look: 'Open Review ›. ACCURACY near the top with the grade counts, then EVERY MOVE: tap TO IMPROVE and each row should say what was better.' },
          { label: 'Base set review', lab: 'dc', entry: 'review', look: 'The same sheet with the base Champion. The strip should read Accuracy NN% · N mistakes.' },
        ],
      },
      {
        title: 'The win-chance bar keeps one size',
        was: 'The bar under each seat was a share of what it sat on, so it grew under the wide gold turn pill or YOU pill and shrank under a plain disc, changing every turn.',
        what: 'Every seat’s bar is the same width (28px; 24px at five seats), centred under the hero disc, or just below the pill for YOU and the seat on turn. Only how full it is changes.',
        tries: [
          { label: 'The bar', lab: 'dc', entry: 'wl-odds', look: 'The bars under YOU, the gold turn pill and the plain discs are all the same length.' },
          { label: 'Five seats', lab: 'dc', entry: 'wl-odds-five', look: 'The same at five seats, a little shorter, none touching.' },
        ],
      },
      {
        title: 'Bots go by their hero',
        was: 'Bots kept lobby names like Alfred and Oracle all game, and the solo challenge’s bot was “The Champion”.',
        what: 'In every DC set a bot is renamed to its hero once it has one (dealt, drafted or chosen). The lobby still names new bots Alfred, Oracle…',
        tries: [],
        links: [{ label: 'A solo game', href: '#/', look: 'Start a DC game with a bot or two: once heroes are dealt or drafted, each bot’s seat shows its hero’s name.' }],
      },
    ],
  },
  {
    decision: 568, hash: '0222538', date: '2026-12-04',
    subject: 'Learn to play for every game but Wingspan Pocket, and Skull no longer sticks when everyone is out',
    changes: [
      {
        title: 'A guided game for every game',
        was: 'Only Middle-earth, the DC Deck-Building Game, 7 Wonders Duel and Harmonies had a Learn to play; every other game said "Not built yet".',
        what: 'Clocktower (four parts, Trouble Brewing and Bad Moon Rising), Prey, Skull, Fake Artist, What On Earth, Spyfall, Two Rooms, Heat and Tend (two parts each) now have one, on their real screens with a guide panel in each game’s own look. DC gains War of Light (part four) and Justice League Dark (part five). Timers run on a frozen clock, so nothing runs out while you read.',
        tries: [],
        links: [
          { label: 'All tutorials', href: '#/tutorials', look: 'Every game is listed, each part with where you left off. Open any: follow the ring, and the guide should step aside while another player moves.' },
          { label: 'Clocktower', href: '#/tutorials/botc', look: 'Your role, the first night, then the day. Nothing should advance on its own while the guide is up.' },
          { label: 'Skull', href: '#/tutorials/skull', look: 'Place two roses, bid, flip your own two and Priya’s top coaster.' },
          { label: 'Heat', href: '#/tutorials/heat', look: 'Gear and cards, lock in, the reveal, cool down. The panel should not cover your hand.' },
          { label: 'Tend', href: '#/tutorials/tend', look: 'The most likely to miss an aim: report any step where the ring points at nothing.' },
          { label: 'Spyfall', href: '#/tutorials/spyfall', look: 'Ask, call a vote, name Jo; then a round as the Mole.' },
        ],
      },
      {
        title: 'Skull no longer sticks when everyone is out',
        was: 'When a skull flip knocked out the last player standing, the next round found nobody to start and the game stuck on placing.',
        what: 'When everyone is eliminated, the player with the most round wins takes the game (the first in seat order on a tie).',
        tries: [],
        links: [
          { label: 'Skull tutorial', href: '#/tutorials/skull', look: 'The tutorial runs through the same moves; the rule itself is covered by the tests.' },
        ],
      },
    ],
  },
  {
    decision: 566, hash: '606d135', date: '2026-12-04',
    subject: 'DC: Play several, your cards in the order you tap them, in place of Play all',
    changes: [
      {
        title: 'Play several: pick the order, then CONFIRM',
        was: 'PLAY ALL played your whole hand in an order the app chose, and skipped any card that asks something.',
        what: 'PLAY SEVERAL (every DC set) puts your hand in pick mode: tap cards to number them 1, 2, 3 (a gold frame and number), tap again to take one out. Cancel or CONFIRM · N; CONFIRM plays them in that order. A card that asks pauses the run for your answer, then the rest go on. Cards that can’t be played (a Justice League Dark Weakness, Krona’s lock) can’t be picked. STOP ends the run. Tutorials keep PLAY ALL.',
        tries: [
          { label: 'Three cards picked', lab: 'dc', entry: 'play-several', look: 'The Watchtower 1, Kid Flash 2, The Penguin 3, each framed in gold. Tap Kid Flash: it comes out and The Penguin becomes 2. CONFIRM plays them in order and stops for The Penguin’s question.' },
          { label: 'War of Light', lab: 'dc', entry: 'wl-play-several', look: 'Carol Ferris 1, the Punch 2, the Sapphire Ring 3. Tap a numbered card to take it out; CONFIRM · 3 plays them in that order.' },
          { label: 'Paused on a question', lab: 'dc', entry: 'play-several-ask', look: 'The Penguin has been played and asks for two discards; the Kick and Kid Flash wait. Answer: they play in order. Discard the Kick and only Kid Flash plays.' },
          { label: 'Justice League Dark', lab: 'jld', entry: 'jld-play-all', look: 'Tap PLAY SEVERAL: the Weakness is veiled and takes no number. CONFIRM stops for Mystic Ritual’s Surge and goes on after your answer.' },
        ],
      },
    ],
  },
  {
    decision: 564, hash: '9fccf74', date: '2026-12-03',
    subject: 'Last Light: a co-op War of Light climb against villains and Super-Villains, as a prototype',
    changes: [
      {
        title: 'A new game: Last Light (prototype)',
        was: 'There was no co-op War of Light game: the villains and Super-Villains were only ever cards in the Line-Up or on the stack.',
        what: 'One to four of you climb a short run of three fights: two villains, then Krona or Relic. Everyone plays at once each round to break the foe’s printed Bonds (WILL, LIGHT, SPECTRUM, CHAMPION, the keywords, STRIKE) before its clock runs out; the foe hits back each round with its own Attack, answered with a Defense, a Shield from the shared Battery, or taken. A villain that outlasts its clock gets away and rides with the Super-Villain. Between fights, the Respite: spoils, one of three stronger cards, and a thin. Untuned.',
        tries: [],
        links: [
          { label: 'More games', href: '#/', look: 'On Home open More games: Last Light wears a PROTOTYPE chip. Start a solo test with 1 seat, pick a commander, and play a round: the Bond sockets should fill as you play, END ROUND reveals them breaking, then the Reaction asks Defense, Shield or take it. Try it again with 2 seats and swap phones in the switcher.' },
        ],
      },
    ],
  },
  {
    decision: 561, hash: '79fb47d', date: '2026-12-03',
    subject: 'DC: hold a card for its rulings, and solo challenges with a daily deal against the Champion',
    changes: [
      {
        title: 'Hold a card for its rulings',
        was: 'A card opened full size showed only its own words: what a keyword meant, or how this app plays a tricky card, was in the docs only.',
        what: 'Every full-size card has RULINGS › when it has any: ON THIS CARD explains its keywords in the table’s set’s words, HOW IT PLAYS HERE gives the rulings. Holding a card in the Line-Up, the Kick and Super-Villain tiles, the grid or the log opens it with the rulings already up. Every set.',
        tries: [
          { label: 'Base set', lab: 'dc', entry: 'lookup', look: 'Hold a Line-Up card for half a second: it opens full size with the cream rulings sheet up. Moving your finger before then should cancel it, and the sheet should not shut the instant you let go.' },
          { label: 'War of Light', lab: 'dc', entry: 'wl-lookup', look: 'The same on a War of Light card: the keywords (Madness, Undying…) read in this set’s words. Tap a card instead: RULINGS › sits on the full-size card.' },
        ],
      },
      {
        title: 'Solo challenges: a ladder a set',
        was: 'Alone in a lobby, the only thing to do was add bots and play an ordinary game.',
        what: 'The host alone in a base-set or War of Light lobby gets SOLO CHALLENGES: six rungs a set from Expert to the Champion, each a fixed deal or a hero you must play, the last with the Champion first. Win to open the next; badges stay on this phone.',
        tries: [
          { label: 'The lobby card', lab: 'dc', entry: 'solo-lobby', look: 'SOLO CHALLENGES sits above THE GAME. Tap it: today’s deal on top, then the ladder, rung 1 open and the rest locked.' },
          { label: 'Part cleared', lab: 'dc', entry: 'solo-ladder', look: 'Rungs 1 and 2 gold with ✓, rung 3 open, 4 to 6 padlocked. Each line says “A fixed deal · you play …” or “You play …”.' },
          { label: 'All cleared', lab: 'dc', entry: 'solo-done', look: 'The War of Light ladder all gold under its banner, and today’s deal marked played.' },
          { label: 'Rung 5 in play', lab: 'dc', entry: 'solo-rung5', look: 'A two-seat game against the Champion that looks like any other game.' },
          { label: 'Rung cleared', lab: 'dc', entry: 'solo-cleared', look: 'The end screen’s strip says the rung is cleared; the button is NEXT RUNG ›.' },
          { label: 'Not yet', lab: 'dc', entry: 'solo-lost', look: 'The strip says NOT YET; the button is TRY AGAIN.' },
        ],
      },
      {
        title: 'The daily deal',
        was: 'There was no way to compare a game against the bots with friends.',
        what: 'One deal a day for everyone, against the Champion, War of Light and the base set by turns. One ranked try; the result goes on You → Leaderboards → DC: the day’s table (Today / Yesterday) and your Elo against the Champion.',
        tries: [
          { label: 'Today’s deal won', lab: 'dc', entry: 'solo-daily', look: 'TODAY’S DEAL · WON BY … with the VP pair, and BACK TO LOBBY. On a 375-wide phone the end table’s Champion row drops its picture.' },
        ],
        links: [
          { label: 'Leaderboards', href: '#/app-lab', look: 'Open Leaderboards and pick DC: under the DC board, Daily deal with Today and Yesterday, then Against the Champion.' },
        ],
      },
    ],
  },
  {
    decision: 557, hash: '607897d', date: '2026-12-03',
    subject: 'DC and War of Light: every game reviewed, the full log, and reviews in your history',
    changes: [
      {
        title: 'The LOG holds the whole game',
        was: 'The LOG showed only the room’s last 120 entries, so the early rounds of a long game were gone.',
        what: 'Each phone keeps the whole game’s log. LOG shows the newest 30 turns, and SHOW 30 EARLIER TURNS at its foot brings back more, down to round 1. Every set.',
        tries: [
          { label: 'Ten rounds in', lab: 'dc', entry: 'wl-fulllog', look: 'Open LOG and scroll to the foot: SHOW 11 EARLIER TURNS. Tap it: the turns go back to round 1.' },
        ],
      },
      {
        title: 'Every game gets a review',
        was: 'The review needed the Champion hints or move grades on; without them the end screen had nothing to look back at.',
        what: 'Every War of Light and base-set game has YOUR GAME on the end screen. With no hints or grades it reads Full log, with your Power as the sparkline, and the review is GAME IN NUMBERS: everyone’s Power by round, your best turn, the Super-Villains each player beat and the cards each bought. With the grades on, the numbers sit under the mistakes.',
        tries: [
          { label: 'No hints, no grades', lab: 'dc', entry: 'review-numbers', look: 'The strip says Full log with a Power sparkline. Tap it: GAME IN NUMBERS only; tap the chart to read a round.' },
          { label: 'With grades', lab: 'dc', entry: 'wl-review-log', look: 'The usual review, GAME IN NUMBERS under the mistakes. Full log ›: the whole game, newest first, grade marks on your rows (a ? on a buy, ?? on a turn ended early).' },
        ],
      },
      {
        title: 'The full log, turn by turn',
        was: 'There was no way to go back over a game in order.',
        what: 'Full log › from the review opens the whole game. TURN BY TURN shows one turn under the chart (win chance if it was read, else Power), its place marked; ‹ PREV and NEXT › step, and tapping the chart jumps. A phone that came in late says from which round it saw the game.',
        tries: [
          { label: 'Turn by turn', lab: 'dc', entry: 'review-steps', look: 'Review, Full log ›, TURN BY TURN: the first turn under the win-chance chart. Step with NEXT ›, then tap the chart further along: it jumps there.' },
          { label: 'A phone that joined late', lab: 'dc', entry: 'wl-review-late', look: 'The numbers start at round 4, and the foot of the full log reads “This phone saw the game from round 4.”' },
        ],
        links: [
          { label: 'Reviews in your history', href: '#/app-lab', look: 'Tap With a DC review: in Game history the DC rows read Review and full log ›. Then A past DC game, opened: the review and its full log, with BACK closing it.' },
        ],
      },
    ],
  },
  {
    decision: 555, hash: 'a430638', date: '2026-12-03',
    subject: 'Win chances, “Why?” and a game review from the Champion',
    changes: [
      {
        title: 'The win-chance bar',
        was: 'Nothing showed who was ahead. The hints had dropped their win chance because it jumped about and leaned to whoever was on turn.',
        what: 'With CHAMPION HINTS on, a thin blue meter along the bottom of each seat: the Champion’s guess at that player’s chance to win, from only what everyone can see, averaged over the last round. Every phone shows the same; it moves once a turn. War of Light and the base set, each from its own net.',
        tries: [
          { label: 'Four at the table', lab: 'dc', entry: 'wl-odds', look: 'Each seat has a blue meter on its lower edge: you 34%, Sam 41%, Priya 22%, Jo a sliver. None on the gold.' },
          { label: 'Five at the table', lab: 'dc', entry: 'wl-odds-five', look: 'The same bars on five smaller seats; none spills past its seat.' },
          { label: 'Base set, live', lab: 'dc', entry: 'odds', look: 'Tap Run: you end your turn, then Sam ends his. The meters fill in once the Champion warms up, then shift.' },
        ],
      },
      {
        title: '“Why?” on a hint',
        was: 'The hints said what to do but not why.',
        what: 'Tap a hint row: the strip shows that move against another (the first against the second, the rest against the first), the Power each leads to and the difference, and in blue what the Champion would do next, up to three moves, never naming a card you haven’t seen. Tap it to go back.',
        tries: [
          { label: 'On your turn', lab: 'dc', entry: 'wl-why', look: 'The second choice is open: “vs” the first, the Power difference, and the next moves in blue. Tap to go back to the three rows.' },
          { label: 'On a question', lab: 'dc', entry: 'wl-why-ask', look: 'Blood Rage’s pick: percents instead of Power, the difference in points, and what it would pick next.' },
          { label: 'Base set, live', lab: 'dc', entry: 'why', look: 'Once the Power figures arrive, tap a choice: “…” for a moment, then the next moves. Play a card and it closes.' },
        ],
      },
      {
        title: 'The game review',
        was: 'The marks for your moves faded and were gone by the end of the game.',
        what: 'The end screen has YOUR GAME · N mistakes · Review › with a sparkline of your win chance. Its sheet: everyone’s win chance over the game, THE TURN where yours moved most, your three biggest mistakes (what you did, what the Champion would have done, what it cost) and your grade counts. With only the hints on, the chart alone. Not in JLD.',
        tries: [
          { label: 'A review', lab: 'dc', entry: 'wl-review', look: 'Tap the strip: the chart (yours in ink; tap it to read a turn), THE TURN, three numbered mistakes and the row of grades.' },
          { label: 'Base set', lab: 'dc', entry: 'review', look: 'The same review on the base set’s end screen.' },
          { label: 'No mistakes', lab: 'dc', entry: 'wl-review-clean', look: 'The strip says No mistakes; the sheet says No mistakes found, with the chart and grade counts.' },
          { label: 'Hints only', lab: 'dc', entry: 'wl-review-hints', look: 'The strip says Win chance; the sheet is the chart alone.' },
        ],
      },
    ],
  },
  {
    decision: 553, hash: '3298699', date: '2026-12-03',
    subject: 'Champion hints and move grades in the DC base set',
    changes: [
      {
        title: 'The base Champion’s hints and grades',
        was: 'Champion hints and move grades worked only in War of Light. The base set’s lobby had no switch for either.',
        what: 'In a plain base room (with or without the hero draft), the lobby has CHAMPION HINTS and MOVE GRADES rows. Both come from the base set’s own Champion, B4, never War of Light’s: the same strip (the Power it expects this turn, your VP, its top three moves and the Power each leads to) but no ··· and no BEST tag, since it plays its own first move. Grades mark each move you make, Best to Blunder. Not seen on a phone.',
        tries: [
          { label: 'Hints on your turn', lab: 'dc', entry: 'base-hints', look: 'Wait for the Champion to warm up: a strip above the bottom bar with Power, your VP and three moves, the first ringed. Play a card: the strip follows. A Kick reads Buy a Kick; no ··· and no BEST.' },
          { label: 'A mark for a move', lab: 'dc', entry: 'base-grades', look: 'Play, buy or end the turn: about a second later a mark rises above the bottom bar and fades. Open the LOG: the mark sits on that move. No hint strip here.' },
        ],
      },
    ],
  },
  {
    decision: 552, hash: '54c2f74', date: '2026-12-03',
    subject: 'Wingspan Pocket gets its own sound',
    changes: [
      {
        title: 'Wingspan Pocket’s sound',
        was: 'Wingspan Pocket was silent.',
        what: 'A kalimba, chirps, water drops and wooden knocks in one bright key. A Pokémon joining your Party sounds by its type, eggs rise as they are laid, Moves, hunts, items, your turn, the round’s end and the final round each have a sound, with a quiet grove underneath. There is no Sound sheet in the game yet.',
        tries: [],
        links: [{ label: 'Sound lab', href: '#/sound-lab', look: 'Pick Wingspan: every cue is a button. Then play a solo game: each move should sound once, never on a reload.' }],
      },
    ],
  },
  {
    decision: 551, hash: '84bbc6a', date: '2026-12-03',
    subject: 'War of Light gets its own motion lab',
    changes: [
      {
        title: 'War of Light’s own motion lab',
        was: 'The War of Light situations were mixed into the base set’s DC lab, one long list.',
        what: 'War of Light has its own lab at /#/dc-lab/wol and its own row on the Motion labs page. The DC lab keeps the base set and Blackest Night. Three buttons in the panel switch between Base, JL Dark and War of Light.',
        tries: [],
        links: [
          { label: 'Motion labs', href: '#/labs', look: 'DC: War of Light is its own row. Open it: only wl- situations are in the list, and the title reads War of Light motion lab.' },
          { label: 'DC lab', href: '#/dc-lab', look: 'No War of Light situation in the list. Tap War of Light in the panel to switch.' },
        ],
      },
    ],
  },
  {
    decision: 547, hash: '0839539', date: '2026-12-03',
    subject: 'Learn to play 7 Wonders Duel and Harmonies, and Middle-earth gets its own sound',
    changes: [
      {
        title: '7 Wonders Duel’s Learn to play',
        was: 'There was no guided game for 7 Wonders Duel.',
        what: 'Age I against Priya, on a set-up table. You take a card that makes goods, one for coins, one for the war and one for science, then build Piraeus with a card tucked under it and sell a card on the extra turn.',
        tries: [],
        links: [{ label: 'Duel tutorial', href: '#/tutorials/duel', look: 'Follow the ring to the end. When you build Piraeus, the Piraeus tile should be ringed in the picker first, and then the Build button.' }],
      },
      {
        title: 'Harmonies’ Learn to play',
        was: 'There was no guided game for Harmonies.',
        what: 'Two turns against Priya. You lay water and two fields as the Flamingo’s habitat, take the Flamingo and move it in, then stack a tree and lay a mountain.',
        tries: [],
        links: [{ label: 'Harmonies tutorial', href: '#/tutorials/harmonies', look: 'Follow the ring. If the token you need isn’t the chosen one, the token is ringed first and then the space.' }],
      },
      {
        title: 'Middle-earth’s sound',
        was: 'Duel for Middle-earth was silent.',
        what: 'Strings, a horn and a low choir in one key. Each move sounds as it plays out on the table: a card taken, coins, armies and battles, fortresses, Landmarks, braziers lit. The Quest gives a footstep per space, Frodo’s a soft pluck and the Nazgûl’s a dark stab. A quiet hearth plays underneath, and there is a Sound row in the ⋯ menu.',
        tries: [],
        links: [{ label: 'Middle-earth tutorial', href: '#/tutorials/lotr', look: 'With sound on, play a few moves. Each sound should land with its animation, never before it. Open ⋯ › Sound to set the levels.' }],
      },
    ],
  },
  {
    decision: 545, hash: '1f9aa76', date: '2026-12-03',
    subject: 'Tutorials: one host for every game, and Blackest Night’s Learn to play',
    changes: [
      {
        title: 'Blackest Night’s Learn to play',
        was: 'The DC tutorial taught the base set and Justice League Dark, but nothing taught Blackest Night.',
        what: 'A third DC part: one turn as Hawkman. The discard gauge, Ganthet’s Surveil filling the pile to Threshold, Lyssa Drak drawing two, Martian Manhunter rising from the pile and coming back as a Black Lantern, a card destroyed into the Crypt, then Priya’s turn.',
        tries: [],
        links: [{ label: 'Part three', href: '#/tutorials/dc/3', look: 'Follow the guide to the end. The ring should land on the hero, the discard gauge, then each card in turn, and on RISE inside the opened pile.' }],
      },
      {
        title: 'The same tutorials, one host',
        was: 'Middle-earth’s and DC’s tutorials were two near-copies of one screen.',
        what: 'Both now run in one shared host. Nothing should look or play differently.',
        tries: [],
        links: [{ label: 'The tutorials list', href: '#/tutorials', look: 'Open each part. Each starts where you left it, Next and Back work, and EXIT comes back to this list.' }],
      },
    ],
  },
  {
    decision: 543, hash: 'c360295', date: '2026-12-02',
    subject: 'War of Light: move grades on your own moves',
    changes: [
      {
        title: 'A mark for each move you make',
        was: 'The Champion hints said what to play before you moved, but nothing told you how a move you made turned out, and you could not have one without the other.',
        what: 'A new room switch, MOVE GRADES, apart from CHAMPION HINTS. After each of your own moves a cream pill shows its mark for a couple of seconds (Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, Blunder) and the log row keeps a small badge. It never shows the best move. Not graded yet: answers to questions, Play All, other players. A single grade is noisy at the edges. Not seen on a phone.',
        tries: [
          { label: 'Make a move', lab: 'dc', entry: 'wl-grades', look: 'Play or buy something: about a second later a mark pops bottom-right, and the move’s log row gets a badge. No hint strip, grades only.' },
          { label: 'All ten marks', lab: 'dc', entry: 'wl-grades-gallery', look: 'The log shows every mark on its row, and the Brilliant pop is pinned bottom-right.' },
        ],
      },
    ],
  },
  {
    decision: 510, hash: '077ea31', date: '2026-11-30',
    subject: 'War of Light: the Anti-Monitor shows who hurt him',
    changes: [
      {
        title: 'Damage dealt, and no grey while you can strike',
        was: 'You couldn’t see who had struck the Anti-Monitor or for how much, and on the Line-Up he was greyed out even when you could still hit him.',
        what: 'His card ends with “Damage dealt: Ben 7 · You 3”, most first. On the rack, while the strike is ready for you, his tile isn’t greyed: it shows a gold STRIKE and “+N to beat”, and tapping it opens his card. On other phones, or when you can’t act, he is still greyed. Not seen on a phone.',
        tries: [{ label: 'Tap the Anti-Monitor', lab: 'dc', entry: 'wl-pv-tap-antimonitor', look: 'His tile on the rack is bright with a gold STRIKE; his card’s footer lists the two seats that have hurt him, most damage first.' }],
      },
    ],
  },
  {
    decision: 508, hash: '3941a17', date: '2026-11-29',
    subject: 'War of Light: the app’s Champion is now E0',
    changes: [
      {
        title: 'A newer Champion, in the bot and the hints',
        was: 'The app’s Champion bot and its hints used an older champion, trained before Krona moved to 24 and the other passive changes.',
        what: 'Both now use E0, which has trained longer, those changes included. Under the rules before equal turns it beat the old one by +63 Elo; the two weren’t measured against each other on equal turns. The commander win rates in the draft are measured again with it. Same speed. Not seen on a phone.',
        tries: [
          { label: 'On your turn', lab: 'dc', entry: 'wl-hints', look: 'WIN CHANCE and three moves as before. The percents, and which move is ringed, may differ from what the old Champion said.' },
          { label: 'In the draft', lab: 'dc', entry: 'wl-draft-hints', look: 'Each free commander shows how often the Champion wins with it, the best in blue. The numbers are E0’s.' },
        ],
        links: [{ label: 'A game against the Champion', href: '#/', look: 'Make a DC room with War of Light and add a Champion bot: it is E0.' }],
      },
    ],
  },
  {
    decision: 506, hash: '6d2c56c', date: '2026-11-29',
    subject: 'War of Light: the Champion decides as if its held junk were played',
    changes: [
      {
        title: 'Holding junk no longer throws the Champion off',
        was: 'Since it began keeping Weaknesses and Vulnerabilities in hand, the Champion won less: it bought less and made less Power, and a held card stopped it striking the Anti-Monitor.',
        what: 'The cards still stay in hand, but it judges its turn as if they had been played, and can strike with only them left. The hints’ percents and WIN CHANCE do the same. In games without look-ahead at 2 and 3 players: no clear difference from the plain Champion.',
        tries: [{ label: 'On your turn', lab: 'dc', entry: 'wl-hints', look: 'Do what is ringed until the hints say to end the turn: the Vulnerability is still never advised. Nothing on the screen itself has changed.' }],
        links: [{ label: 'A game against the Champion', href: '#/', look: 'Make a DC room with War of Light and add a Champion bot. It still holds its Weaknesses and Vulnerabilities, and with the Anti-Monitor on top it can strike him while holding them.' }],
      },
    ],
  },
  {
    decision: 505, hash: 'b6a9a9d', date: '2026-11-29',
    subject: 'War of Light: equal turns, and the Entity’s Champion costs 5',
    changes: [
      {
        title: 'The last round plays out',
        was: 'The game ended the moment the last Super-Villain fell or the deck ran dry, so the seat that went first had more turns than the last seat.',
        what: 'The round finishes: the game ends after the seat before whoever went first. A news line and a LAST ROUND band show how many turns are left.',
        tries: [{ label: 'The last round', lab: 'dc', entry: 'wl-last-round', look: 'The LAST ROUND band with the count of turns to go, and the news line “LAST ROUND … (N more to go)”.' }],
      },
      {
        title: 'The Entity’s Champion costs 5',
        was: 'She was the strongest commander (lift 1.65).',
        what: 'Her call costs 5, not 4. Not simmed.',
        tries: [],
        links: [{ label: 'Commander draft', href: '#/', look: 'In a War of Light draft her tile reads 5.' }],
      },
    ],
  },
  {
    decision: 504, hash: '12d888b', date: '2026-11-29',
    subject: 'War of Light: the Champion keeps its junk and feeds the Butcher',
    changes: [
      {
        title: 'Weaknesses and Vulnerabilities stay in hand',
        was: 'The Champion bot and its hints played Weaknesses and Vulnerabilities early, so there was nothing left to feed, destroy or discard, and Krona’s clock moved for nothing.',
        what: 'They stay in hand. A Weakness is still played under Atrocitus, and either is played first when Parallax has you. Play All is as before: it still plays them.',
        tries: [
          { label: 'On your turn', lab: 'dc', entry: 'wl-hints', look: 'Do what is ringed until the hints say to end the turn: none of the three moves ever plays the Vulnerability.' },
          { label: 'Under Krona', lab: 'dc', entry: 'wl-pvd-tight', look: 'The hints never advise playing the Vulnerability, so it doesn’t move the clock.' },
        ],
      },
      {
        title: 'The Butcher is fed at once',
        was: 'The Champion bot almost never used Feed the Beast: it had already played the cards it could have fed him.',
        what: 'With the Butcher on top it feeds him as soon as it can: a Weakness, else a Vulnerability, else a Punch. The hints put that first, marked BEST, then ring the same card in his question.',
        tries: [],
        links: [{ label: 'A game against the Champion', href: '#/', look: 'Make a DC room with War of Light, hints on, and add a Champion bot. When the Butcher is on top, the first hint is Feed the Beast; his question rings the Weakness first.' }],
      },
    ],
  },
  {
    decision: 491, hash: 'da9f4a6', date: '2026-11-28',
    subject: 'DC: lower top, one draw flip, a draft pick that stays, a plainer watch screen',
    changes: [
      {
        title: 'A hero pick no longer flies back',
        was: 'Picking a hero in the draft flew it to you, then it faded back into the centre before the fly ended.',
        what: 'The pick flies at the game’s pace, fades out and stays gone; the centre stays empty until you tap another rack hero.',
        tries: [{ label: 'Pick a hero', lab: 'dc', entry: 'wl-draft', look: 'Tap a rack hero: it flies once and the centre stays empty.' }],
      },
      {
        title: 'Drawing a card flips once',
        was: 'On a slow phone the drawn card seemed to flip several times. Not reproduced in Chromium; the cause is inferred.',
        what: 'The turn-in waits for the card back’s flip to end, with a backup timer.',
        tries: [{ label: 'Draw', lab: 'dc', entry: 'wl-draw', look: 'One flip, then the card turns in.' }],
      },
      {
        title: 'More room at the top, and on the watch screen',
        was: 'Some things sat under the iOS status bar’s frosted glass; the watch screen had a hero line under SAM’S TURN.',
        what: 'DC screens start at the notch + 8 (--dc-safe-top). The hero line is gone from the watch screen.',
        tries: [{ label: 'Top gap', lab: 'dc', entry: 'wl-draft', look: 'Nothing under the strip’s glass; watch a turn and see the shorter title.' }],
      },
    ],
  },
  {
    decision: 489, hash: '4b7c752', date: '2026-11-28',
    subject: 'War of Light: Krona at 24, just play the Weakness, and tap the passive',
    changes: [
      {
        title: 'The Butcher and the Anti-Monitor can be pressed (#490)',
        was: 'Feed the Beast and the strike on the Anti-Monitor had no button anywhere on a War of Light screen: nobody could use them.',
        what: 'On your turn the passive is the first pill in TAP, like an Ongoing card: tap it, read what it does, and press the button in the tray. His own card, opened from the rack, has the same button, so you can strike him with any Power.',
        tries: [
          { label: 'Feed the Butcher', lab: 'dc', entry: 'wl-pv-tap-butcher', look: 'TAP starts with FEED HIM. Tap it, press FEED HIM · +3, pick a card.' },
          { label: 'Strike the Anti-Monitor', lab: 'dc', entry: 'wl-pv-tap-antimonitor', look: 'TAP starts with STRIKE HIM 30 health. Tap it, press STRIKE HIM, pick how much.' },
        ],
      },
      {
        title: 'Atrocitus: playing a Weakness is the passive',
        was: 'Under Atrocitus you had to press the Blood Plague button and pick a card; playing the Weakness did nothing.',
        what: 'Play a Weakness like any card: +2 Power, and it goes to the discard pile of the player on your left. The card in your hand is footed +2 → their name, and its full view says PLAY IT · +2 and who gets it. The button is gone.',
        tries: [{ label: 'Play a Weakness', lab: 'dc', entry: 'wl-pvd-atrocitus', look: 'Both Weaknesses read +2 → SAM. One plays itself: +2 Power and it goes to Sam. Tap the other: PLAY IT · +2 and the note under it.' }],
      },
      {
        title: 'Krona strikes at 24',
        was: 'The 12th card played stopped its player, which happened in about 4 Krona turns in 10.',
        what: 'The 24th card strikes.',
        tries: [{ label: 'The clock strikes', lab: 'dc', entry: 'wl-pv-krona', look: 'The chip reads CLOCK 23/24 in red. Your next card strikes and your hand locks.' }],
      },
    ],
  },
  {
    decision: 487, hash: 'f2cd570', date: '2026-11-28',
    subject: 'War of Light: a clearer look for Super-Villain passives (lab draft)',
    changes: [
      {
        title: 'A banner, moments and an intro for each passive',
        was: 'The Super-Villain passives showed only as small chips on the tile. The user said they were mid and hard to read.',
        what: 'A draft, in the DC motion lab only (the live game, the situations and the tutorial are unchanged). A banner under the player strip names the villain and passive, says in one line what it does to you now, and has a count box that slams when it changes and turns red when close (Relic shows dots, Volthoom a commander mark; tap it for the card). When a passive hits someone, a band appears for about 3 seconds. A new Super-Villain gets an intro card. The lab has a Passive draft checkbox, on by default; ?pvdraft=0 turns it off.',
        tries: [{ label: 'Krona’s clock', lab: 'dc', entry: 'wl-pvd-krona', look: 'The banner under the strip shows the shared clock count; when it strikes, a band says so. Situations 117 to 129 (wl-pvd-*) show the other villains, two intros and the 375 by 667 check.' }],
      },
    ],
  },
  {
    decision: 486, hash: '9781f06', date: '2026-11-28',
    subject: 'DC: a hand that doesn’t fit scrolls',
    changes: [
      {
        title: 'The hand no longer lies over the buttons',
        was: 'On your turn, when the cards didn’t fit (seven or more on a small phone, or the Champion hint strip taking its room), the last row was drawn over the hint strip, Play all and the rack button.',
        what: 'The hand scrolls instead, with an “n MORE ▾” tag at its foot while cards are below; tapping it scrolls down. Where everything fits, nothing moves. The swipe was not tried on a real phone.',
        tries: [{ label: 'On your turn', lab: 'dc', entry: 'wl-hints', look: 'On a short screen: 1 MORE ▾ under the hand; tap it or swipe up for the fifth card. On a tall one: no tag.' }],
      },
    ],
  },
  {
    decision: 484, hash: '81b24fc', date: '2026-11-28',
    subject: 'War of Light: Champion hints',
    changes: [
      {
        title: 'The Champion bot’s advice on your own turn',
        was: 'The Champion bot could only be played against. A player couldn’t see what it would do in their place.',
        what: 'The host can switch CHAMPION HINTS on in a War of Light lobby. Each phone then shows, for its own cards only, a strip above the bottom bar: your win chance as the Champion guesses it and its top three choices, with a blue ring on the first. It covers plays, buys, calls, ending the turn, card picks and defending. A percent is how much it favours a move; BEST means it switched to that move after trying the turn out. ▾ folds the strip, and a phone under 740 high starts folded. On short phones, short card rows drop their type line. Not tried on a real phone or in a real room.',
        tries: [
          { label: 'The switch', lab: 'dc', entry: 'wl-lobby', look: 'Tap CHANGE ›: under THE TABLE, CHAMPION HINTS. Switch it on and tap DONE: THE GAME card has a CHAMPION HINTS tag.' },
          { label: 'On your turn', lab: 'dc', entry: 'wl-hints', look: 'Champion warming up…, then WIN CHANCE (the white tick is an even share) and three moves, the first ringed in blue. Do what is ringed: the strip and ring follow. Open the Line-Up: the ring moves with the page. ▾ folds it to one line.' },
          { label: 'On the Line-Up', lab: 'dc', entry: 'wl-hints-rack', look: 'With 7 Power and no cards to play, it says what to buy, whether to call your commander or to end the turn. The first is ringed (a commander call rings the way back to your hand).' },
          { label: 'A card’s question', lab: 'dc', entry: 'wl-hints-ask', look: 'Blood Rage asks what to devour: three answers, the first ringed. Pick the ringed card: the ring moves to confirming.' },
          { label: 'Being attacked', lab: 'dc', entry: 'wl-hints-defend', look: 'Tap Run. Under Terror Wave the strip says whether to defend with the Red Lantern Oath or take it. Take it: it advises the discard.' },
        ],
      },
    ],
  },
  {
    decision: 483, hash: 'b6228bb', date: '2026-11-28',
    subject: 'War of Light: the Champion bot in the app (champion 4)',
    changes: [
      {
        title: 'Champion, a bot level above Master',
        was: 'The strongest bot in the live app was Master. The self-play bot could only be played on the dev server.',
        what: 'War of Light lobbies now offer Champion after Master: it learned by playing itself, and thinks about the order it plays its cards. Its weights (3.1 MB) download the first time a room seats one; if they can’t be had, it plays as Master until they can. What’s new has an item, A Champion bot. Not tried on a real phone.',
        tries: [{ label: 'The lobby', lab: 'dc', entry: 'wl-lobby', look: 'Tap + ADD BOT, then its level chip until it reads CHAMPION: it comes after Master. At 375 × 667 the word fits the chip.' }],
      },
    ],
  },
  {
    decision: 481, hash: '29fbc71', date: '2026-11-28',
    subject: 'DC: fixes from the in-app test',
    changes: [
      {
        title: 'Where you play, after the draft',
        was: 'HEROES DRAFTED! counted your turn position from whoever was playing at that moment, so it could be wrong once the first turn had passed.',
        what: 'It counts from the player who took the game’s first turn.',
        tries: [{ label: 'The hero draft', lab: 'dc', entry: 'bn-draft', look: 'On your pick, tap a hero to read it, then PICK; the others pick for themselves. On HEROES DRAFTED!, YOU PLAY matches the PLAYS tag you had in the pick order during the draft.' }],
      },
      {
        title: 'Putting a card on top',
        was: 'The bar read “PICK A CARD TO ON TOP”, and the empty place and the picked card’s space used a discard’s words.',
        what: 'PICK A CARD TO PUT ON TOP, then PUT … ON TOP (PUT IT ON TOP for a long name). Where it can be skipped, the button says Skip. The empty place says Tap a card, and a picked card leaves ON TOP ↑. Long answers on other picks shorten the same way (Darkseid reads DESTROY 2 CARDS).',
        tries: [
          { label: 'One card back', lab: 'dc', entry: 'wl-topdeck', look: 'Tap Run, then TAKE IT. The bar reads PICK A CARD TO PUT ON TOP and the place says Tap a card. Tap one: ON TOP ↑ where it was, and the bar says PUT … ON TOP.' },
          { label: 'Three in order', lab: 'dc', entry: 'choice-order', look: 'Hide the panel. The bar reads PICK 3 CARDS TO PUT ON TOP. The place says Tap a card, then Under it after the first pick. All three picked: PUT 3 CARDS ON TOP.' },
        ],
      },
      {
        title: 'TAP TO READ clear of the name',
        was: 'The TAP TO READ pill covered the name of the card asking.',
        what: 'It hangs below the card, in cream.',
        tries: [
          { label: 'The Penguin asks', lab: 'dc', entry: 'choice-discard', look: 'Tap Run. The Penguin’s name on the corner card reads in full, the pill under it. Tap the card to read it.' },
          { label: 'Two-Face asks', lab: 'dc', entry: 'choice-option', look: 'Tap Run. The pill hangs under Two-Face’s card on the split screen, clear of its name.' },
        ],
      },
      {
        title: 'The menu scrolls, and promises only the room code',
        was: 'On a small phone LEAVE THE GAME and the tips rows were off the screen with no way to reach them. It also promised “Rejoin on Home”, which leaving on purpose never offers.',
        what: 'Everything between the title and BACK TO THE GAME scrolls. Leave says to come back with the room code.',
        tries: [{ label: 'Open the menu', lab: 'dc', entry: 'play', look: 'Hide the panel and tap YOU ☰ in the strip. At 375 × 667, scroll down to LEAVE THE GAME and read its line; BACK TO THE GAME stays put.' }],
      },
      {
        title: 'The lobby’s open seat',
        was: 'On a small phone the open seat’s lines were cut off, and tall phones left the seats small.',
        what: 'The lines always fit, each way in on its own line beside + ADD BOT. On tall phones the seats grow.',
        tries: [
          { label: 'The host’s lobby', lab: 'dc', entry: 'bn-lobby', look: 'Hide the panel. The open seat reads SEAT 5 IS OPEN, the room code and “or from Open Rooms” in full beside + ADD BOT. Compare 375 × 667 with 430 × 932.' },
          { label: 'A guest’s lobby', lab: 'dc', entry: 'bn-lobby-guest', look: 'Hide the panel. No + ADD BOT: the open seat’s lines are still whole.' },
        ],
      },
    ],
  },
  {
    decision: 473, hash: '8f90338', also: ['2bf0cc9'], date: '2026-11-27',
    subject: 'War of Light: all ten Super-Villains have a passive while they are on top',
    changes: [
      {
        title: 'Nekron, Parallax and Krona',
        was: 'These three did nothing while they waited on top.',
        what: 'Nekron: anyone may buy a card out of any Crypt for its cost, and a foe whose Crypt it left gets 1 VP. Parallax: whoever alone made the most Power last turn loses their first card’s Power to the player on their right, who is paid next turn. Krona: the 12th card anyone plays stops its player playing any more that turn.',
        tries: [
          { label: 'Nekron: the open graves', lab: 'dc', entry: 'wl-pv-nekron', look: 'You buy a card out of Sam’s Crypt: the log names the Crypt and he gets 1 VP. Open a Crypt tab and tap a card: BUY FOR, greyed when you can’t pay.' },
          { label: 'Parallax: possession', lab: 'dc', entry: 'wl-pv-parallax', look: 'You end your turn and Sam is possessed: Parallax’s tile reads POSSESSED · SAM, and the Power of his first card goes to you, paid on your next turn.' },
          { label: 'Krona: the clock strikes', lab: 'dc', entry: 'wl-pv-krona', look: 'The chip reads CLOCK 23/24 in red (it struck at 12 then). Your next card strikes: a red line on your hand, the hand dimmed, PLAY ALL off. You can still buy, cycle and end the turn.' },
        ],
      },
      {
        title: 'Relic and Volthoom',
        was: 'These two did nothing while they waited on top.',
        what: 'Relic: costs 2 less for each colour you played, and those colours go dark for the next player (Power and plain text, no colour keywords). Volthoom: you use the commander of the player on your left.',
        tries: [
          { label: 'Relic: the spectrum drains', lab: 'dc', entry: 'wl-pv-relic', look: 'Yellow then red: his price drops 2 for each. The turn ends, the log says the colours go dark, and Relic’s tile reads DARK · YELLOW RED.' },
          { label: 'Volthoom: stolen rings', lab: 'dc', entry: 'wl-pv-volthoom', look: 'Your commander place shows Sam’s commander with a FROM SAM band. Tap it: the note says stolen from him.' },
        ],
      },
      {
        title: 'The first five',
        was: 'The Butcher, Atrocitus, Superboy-Prime, Agent Orange and the Anti-Monitor did nothing while they waited on top.',
        what: 'Butcher: feed him a card for +3 Power, and he costs more. Atrocitus: pass a Weakness left for +2 Power. Superboy-Prime: make over 10 Power and your dearest new card is destroyed. Agent Orange: hoards swept cards. Anti-Monitor: strike his 30 health with Power.',
        tries: [],
        links: [{ label: 'The DC lab', href: '#/dc-lab', look: 'No situation of their own: they act in any War of Light table where one of them is on top. Open his card to read “While on top”.' }],
      },
      {
        title: 'Screens at 375 wide',
        was: 'The trophy-or-weapon card and the discard pill ran short of room on a narrow phone.',
        what: 'The card’s picture shrinks and its words scroll. The discard pill says DELIRIUM N, with UNDYING over its count.',
        tries: [{ label: 'The choice', lab: 'dc', entry: 'wl-spoils', look: 'At 375 × 667, when the choice opens, the card sits above TROPHY and WEAPON: its picture shrinks first, and any words that don’t fit scroll.' }],
      },
    ],
  },
  {
    decision: 468, hash: 'e363da3', date: '2026-11-27',
    subject: 'War of Light: trophy or weapon for a beaten Super-Villain, and the leader pays more for the next',
    changes: [
      {
        title: 'Trophy or weapon',
        was: 'A beaten Super-Villain went into your deck at full VP, so it was both your score and a card you drew.',
        what: 'You choose. A trophy stays in front of you at full VP, never in your deck. A weapon goes into your discard pile and is worth only 1 VP. The last Super-Villain is a trophy with no question. Undo works until you choose.',
        tries: [
          { label: 'Beat one and choose', lab: 'dc', entry: 'wl-spoils', look: 'Nekron falls, then the choice opens with the card and the question under it: TROPHY 4 VP or WEAPON 1 VP. Undo works while it is open, not after.' },
          { label: 'Trophies and weapons in your cards', lab: 'dc', entry: 'wl-trophies', look: 'Your cards has a Trophies tab. The weapon in your discard pile reads as worth 1 VP. Tap Sam’s token for his beaten count and trophy button.' },
          { label: 'Sam takes a weapon', lab: 'dc', entry: 'wl-spoils-news', look: 'The log says he defeated it, then a WEAPON tag (+1 VP). The turn recap says the same.' },
          { label: 'The last Super-Villain', lab: 'dc', entry: 'wl-last-villain', look: 'It asks nothing: a trophy at full VP, and ending your turn ends the game.' },
          { label: 'The end screen', lab: 'dc', entry: 'wl-spoils-end', look: 'Each row says how its Super-Villains were taken (2 trophies · 1 weapon). Trophies and Weapons tabs. The tie on VP goes to whoever beat more.' },
        ],
      },
      {
        title: 'The leader pays more',
        was: 'Whoever was ahead on Super-Villains paid the same as everyone else for the next one.',
        what: 'A Super-Villain costs +1 Power for each one you have beaten beyond whoever has beaten the fewest. The rack tile shows a gold +N; the full card says why.',
        tries: [{ label: 'The surcharge', lab: 'dc', entry: 'wl-surcharge', look: 'You have beaten two, so Nekron costs 10, not 8: a gold +2 under the price. Open the card for the reason. On Sam’s turn it is +1 for him.' }],
      },
    ],
  },
  {
    decision: 467, hash: 'a0eefc3', date: '2026-11-26',
    subject: 'War of Light: Your deck over a Dredge choice, and Gravedigger, Grave Chill and Deborah retuned',
    changes: [
      {
        title: 'Look in your deck before a Dredge',
        was: 'A Dredge asked you to give up a draw and destroy the top cards of your deck with no way to see what was left in it.',
        what: 'A Dredge choice has a Your deck button beside Undo. It lists every card in your deck, grouped with a count, in no order. Back returns to the choice with your picks kept.',
        tries: [{ label: 'The open Dredge', lab: 'dc', entry: 'wl-dredge-open', look: 'Let the two cards play. On the Dredge ask, check Look at the table and Your deck sit in one row (Undo joins them only when you play by hand); open Your deck, then Back to the choice.' }],
      },
      {
        title: 'Three cards retuned',
        was: 'Gravedigger’s bonus needed only two cards in the Crypt, Grave Chill gave +2, and Deborah discarded two before drawing two.',
        what: 'Gravedigger needs five cards in the Crypt for its +2. Grave Chill gives +1. Deborah draws two, then discards two.',
        tries: [{ label: 'The three cards', lab: 'dc', entry: 'wl-retune', look: 'Grave Chill adds 1, Gravedigger adds 3, then Deborah draws two and asks for two discards.' }],
      },
    ],
  },
  {
    decision: 465, hash: '7a56f57', date: '2026-11-26',
    subject: 'War of Light: a card’s Madness goes off any number of times a turn, and Amon Sur draws instead of surveilling',
    changes: [{
      title: 'Amon Sur and repeat Madness',
      was: 'Amon Sur’s Madness surveilled 2, which could shuffle him straight back and loop for ever, so a limit was put on every Madness.',
      what: 'His Madness is +1 Power and draw a card, and there is no limit on how often one card’s Madness goes off in a turn.',
      tries: [{ label: 'Three times over', lab: 'dc', entry: 'wl-madness-again', look: 'Amon Sur is discarded, drawn straight back and discarded again: +2 each time, 6 Power in all.' }],
    }],
  },
  {
    decision: 464, hash: 'a4a8d4f', date: '2026-11-26',
    subject: 'War of Light: Queen Aga’po gives +1 Power for each card discarded',
    changes: [{
      title: 'Queen Aga’po',
      was: 'She discarded up to three, drew that many and gave a flat +1.',
      what: 'She gives +1 Power for each card discarded. (Aquaman’s text says Mill. The Madness limit tried here was removed again in the next change.)',
      tries: [{ label: 'Discard three', lab: 'dc', entry: 'wl-agapo', look: 'Three cards go: three draws, +3 from her, and each discarded card’s Madness. 9 Power.' }],
    }],
  },
  {
    decision: 457, hash: 'dcae152', also: ['9904dff'], date: '2026-11-26',
    subject: 'Changes lab: every commit is listed, in one list',
    changes: [{
      title: 'Every commit',
      was: 'Only commits with something to see had an entry, so most of the history was missing.',
      what: 'One newest-first list of every commit, each cut into points with the folders it touched. A star and a tint mark the ones with something to try, and a filter shows only those.',
      tries: [],
      links: [{ label: 'The list', href: '#/changes', look: 'Open a row, switch ★ Only things to try on and off, and check nothing scrolls sideways.' }],
    }],
  },
  {
    decision: 454, hash: '2a28bba', date: '2026-11-25',
    subject: 'War of Light: a card pass across all colours, and destroyed cards in play are discarded',
    changes: [
      {
        title: 'Cards in play are discarded, not destroyed',
        was: 'Relic and the others sent an Ongoing card or Location to the Crypt.',
        what: 'It goes to its owner’s discard pile.',
        tries: [{ label: 'Relic', lab: 'dc', entry: 'wl-knock', look: 'Pick Qward or The Lazarus Pit: it lands in its owner’s discard pile.' }],
      },
      {
        title: 'Batteries, Tithe and Devour',
        was: 'Tithe numbers and some Devour costs were high, and the Central Batteries gave little on the turn you played them.',
        what: 'Tithe numbers are lower, Devour tops out at 4, every Central Battery gives +2 Power, the Violet one makes your Delirium need one card type fewer, and about 60 cards across the six colours changed.',
        tries: [{ label: 'The Violet Battery', lab: 'dc', entry: 'wl-battery', look: 'The Battery gives +2, then Star Sapphire Ring’s Delirium is met on only two types: 4 Power.' }],
      },
    ],
  },
  {
    decision: 452, hash: '1558450', also: ['3a84cf7'], date: '2026-11-24',
    subject: 'War of Light: Delirium X, each card with its own number',
    changes: [
      {
        title: 'Delirium 3 and 4',
        was: 'Delirium always meant four card types.',
        what: 'Each card names its number (3 on the cheaper payoffs, 4 on the big ones), counted over your discard pile and Crypt. Tags read DELIRIUM 3 or 4 and the gauge shows how many types you hold.',
        tries: [
          { label: 'The tags', lab: 'dc', entry: 'wl-tags', look: 'Tap Star Sapphire Ring: Delirium 3, not yet met on two types. (Its tag is cut off on the small tile at 375 and 390.)' },
          { label: 'The gauge', lab: 'dc', entry: 'wl-pilesheet', look: 'Read the gauge on the pile rail, then tap it for the pile sheet.' },
        ],
      },
      {
        title: 'The patch notes in What’s new',
        was: 'The 2026-11-24 card changes were not announced in the app.',
        what: 'A What’s new release covers Delirium X, Defenses drawing, Mill, and +1 on the Dredge and Tithe cards.',
        tries: [],
        links: [{ label: 'What’s new history', href: '#/app-lab?wn=history', look: 'Find the War of Light release of 24 November.' }],
      },
    ],
  },
  {
    decision: 451, hash: 'ff4e79a', also: ['22fb6d0', '7df9626'], date: '2026-11-24',
    subject: 'War of Light: Tide is renamed Mill, every Defense draws a card, and the weak Dredge and Tithe cards gain +1',
    changes: [
      {
        title: 'Mill',
        was: 'The keyword was called Tide (Swell and Shed were tried).',
        what: 'It is Mill on cards, tags, the chip under the Power burst and the big word.',
        tries: [{ label: 'The tags', lab: 'dc', entry: 'wl-tags', look: 'Tap Hope Flare: it reads Mill 3. The chip under the Power burst says 3 into your pile this turn.' }],
      },
      {
        title: 'Defenses replace themselves',
        was: 'Seven of the eleven Defenses drew nothing when used.',
        what: 'Every Defense draws a card. Dark Summons, Death’s Embrace, Skallox and the Red and White Lantern Rings gained +1 Power. (The Black Lantern Ring’s change here was undone by the next day’s card pass.)',
        tries: [{ label: 'Block with Trickster', lab: 'dc', entry: 'wl-topdeck', look: 'Defend with Trickster: you draw a card and surveil 2.' }],
      },
    ],
  },
  {
    decision: 450, hash: '10302aa', date: '2026-11-24',
    subject: 'War of Light: Agent Orange steals from your foes, and Delirium counts your Crypt too',
    changes: [
      {
        title: 'Agent Orange steals',
        was: 'He gained two cards of cost 5 or less from the Line-Up, which felt like nothing for a cost 9 Super-Villain.',
        what: 'He reads “Gain any of the top cards of your foes’ discard piles.” You choose any number, none up to one per foe, and each goes from that foe’s pile into yours. Everyone still gains a Weakness on his First Appearance.',
        tries: [{ label: 'Agent Orange', lab: 'dc', entry: 'wl-orange', look: 'Two top cards are offered, none for the empty pile. Take both and see them in your discard pile.' }],
      },
      {
        title: 'Delirium counts the Crypt',
        was: 'Delirium switched off at every reshuffle and was nearly impossible in the first pass.',
        what: 'It counts card types in your discard pile and your Crypt together. The Delirium gauge on the pile rail shows the combined types.',
        tries: [{ label: 'Keywords', lab: 'dc', entry: 'wl-keywords', look: 'Press ▶. Blood Rage puts Arkillo in your Crypt; then look at the Delirium gauge: types in the pile and the Crypt both light its marks.' }],
      },
    ],
  },
  {
    decision: 449, hash: '1ee4593', date: '2026-11-24',
    subject: 'War of Light: Sinestro doubles Madness only three times a turn, and a new bot level, Master',
    changes: [
      {
        title: 'Sinestro stops at three',
        was: 'Sinestro doubled every Madness that went off in your turn, so a turn of many discards ran away.',
        what: 'The first three times a card’s Madness goes off during your turn it happens twice; after that it goes off once. The commander’s text says so.',
        tries: [{ label: 'Four Madness', lab: 'dc', entry: 'wl-sinestro', look: 'The first three Madness go off twice, the fourth (Despotellis) once: 22 Power.' }],
      },
      {
        title: 'Master, a bot level for War of Light',
        was: 'The strongest bot was Expert.',
        what: 'With War of Light on, the host’s level chip also offers Master, the simulator league’s current best player. On any other set a Master seat plays as Expert.',
        tries: [{ label: 'The lobby', lab: 'dc', entry: 'wl-lobby', look: 'Tap + ADD BOT, then its level chip: Master comes after Expert.' }],
      },
    ],
  },
  {
    decision: 448, hash: '2d912fe', date: '2026-11-24',
    subject: 'War of Light: the commander Star Sapphire costs 5 and discards one, draws one',
    changes: [{
      title: 'Star Sapphire',
      was: 'For 4 Power she let you discard two and draw two every turn, and nothing could destroy her.',
      what: 'She costs 5. Once each turn: discard a card, then draw a card.',
      tries: [{ label: 'Your commander', lab: 'dc', entry: 'wl-bars', look: 'Tap Star Sapphire: her note and CALL HER · 5 POWER.' }],
    }],
  },
  {
    decision: 447, hash: '2daa6b2', date: '2026-11-23',
    subject: 'Tend: the scratch card fills the board and shows a key of what each half hides',
    changes: [{
      title: 'The scratch card',
      was: 'A paragraph of rules sat under a small card, and the quickest route could run straight down.',
      what: 'The card fills the panel with a key on the right and a line between the two halves; the route always jogs sideways.',
      tries: [],
      links: [
        { label: 'Mining', href: '#/tend-lab?valley&stop=mines&task=mine', look: 'The card fills the board, the key lists each half’s finds, and the dotted route jogs. Check 375 × 667.' },
        { label: 'Chopping', href: '#/tend-lab?valley&stop=woods&task=chop', look: 'The same card for the woods.' },
      ],
    }],
  },
  {
    decision: 446, hash: 'b192034', date: '2026-11-23',
    subject: 'War of Light’s background music is graveyard after dark',
    changes: [{
      title: 'The lantern bed',
      was: 'The quiet sections ran on an electric piano, with a siren, a vocal chop and a glitch among the far-off sounds.',
      what: 'A soft church organ, a far bell opening each section, a hummed last chord, and far-off bells, a music box, a choir sigh and wind. Same chords, tempo and loudness.',
      tries: [],
      links: [{ label: 'The sound lab', href: '#/sound-lab', look: 'Under DC, play War of Light’s lantern bed and let it run through a quiet section.' }],
    }],
  },
  {
    decision: 445, hash: '8df7952', date: '2026-11-23',
    subject: 'War of Light: commanders can’t be destroyed, and the graveyard sound reaches discards, hits and the final count',
    changes: [
      {
        title: 'Commanders stay',
        was: 'Relic, The Anti-Monitor, Superboy-Prime and aimed Attacks could knock a commander out, and Relic and The Anti-Monitor forced you to destroy something.',
        what: 'None of them can pick a commander, and both Super-Villains say “you may”. Relic’s First Appearance gives a Weakness to each player with a commander in play.',
        tries: [
          { label: 'Relic beside a commander', lab: 'dc', entry: 'wl-knock', look: 'Sam’s commander is not offered.' },
          { label: 'Relic against yours', lab: 'dc', entry: 'wl-knocked', look: 'Sam plays Relic and your commander stays.' },
        ],
      },
      {
        title: 'Graveyard on discards and hits',
        was: 'Discards, hits and the final count kept the plain comic sound.',
        what: 'Discards, shuffles, the line-up moving on, INCOMING!, hits and the final count carry one quiet organ or bell note (decision 444).',
        tries: [{ label: 'A hit that destroys', lab: 'dc', entry: 'wl-zox', look: 'Listen to INCOMING!, the discards and the hit news. Not heard on a phone yet.' }],
      },
    ],
  },
  {
    decision: 443, hash: 'cf2e3c4', date: '2026-11-23',
    subject: 'War of Light: keywords print their word over the discard pile, and the graveyard colours the whole set',
    changes: [{
      title: 'Keywords you can see and hear',
      was: 'A keyword going off only made a sound (since 442); nothing showed which one it was.',
      what: 'Devour, Resurrect, Dredge, Undying, Tide, Delirium, Tithe and Evolve now ghost their printed word (DEVOUR!, DELIRIUM!) over that player’s discard pile for 0.9 s, and the word plays the keyword’s sound. The crypt colour (organ, bell, choir, music box, xylophone) also sits under the opening, the turns, the Crypt, every villain and defeat, the endings and the lantern bed.',
      tries: [{ label: 'Keywords', lab: 'dc', entry: 'wl-keywords', look: 'Each keyword in turn: its word should appear over the discard pile, readable and inside the screen, and briefly cover the discard label. Not heard on a phone yet.' }],
    }],
  },
  {
    decision: 442, hash: '2b39990', date: '2026-11-23',
    subject: 'War of Light: every keyword sounds like itself, on every phone',
    changes: [{
      title: 'Keyword sounds',
      was: 'The keyword sounds existed but nothing played them.',
      what: 'Devour, Resurrect, Dredge, Undying, Mill, Delirium, Tithe and Evolve each have their own lead instrument over a crypt bank.',
      tries: [
        { label: 'Devour, Delirium, Undying', lab: 'dc', entry: 'wl-keywords', look: 'A chomp, an out-of-tune music box, a theremin. Not heard on a phone yet.' },
        { label: 'Evolve and Resurrect', lab: 'dc', entry: 'wl-evolve', look: 'Each keyword has its own sound as it goes off.' },
      ],
    }],
  },
  {
    decision: 441, hash: 'cc5dc84', also: ['8d98e06', 'fa3e65a'], date: '2026-11-23',
    subject: 'Tend: the woods and mines cards rebuilt from the printed card, and a Season goals sheet',
    changes: [
      {
        title: 'The printed card',
        was: 'The card was 7 by 7 with mushrooms, and level-up squares were squares of their own.',
        what: '7 wide and 8 tall, four rows at 1 action and four at 2, the same mix on every card of an area, and level-up arrows (11 above, 13 below) marked on find squares. Decisions 438 to 441.',
        tries: [],
        links: [{ label: 'Mining', href: '#/tend-lab?valley&stop=mines&task=mine', look: 'Dig a few squares: a square with an arrow gives its find and moves the track.' }],
      },
      {
        title: 'Season goals',
        was: 'The three objective cards had no place of their own in the round, empty squares showed under the scratch cards, and three items had no names.',
        what: 'The round menu has a Season goals sheet, every square holds something, and the items have names.',
        tries: [],
        links: [{ label: 'The round', href: '#/tend-lab?valley&phase=done', look: 'Close the Round done sheet, open the game menu and tap Season goals.' }],
      },
    ],
  },
  {
    decision: 437, hash: '6110ac7', date: '2026-11-23',
    subject: 'Heat: the ambience is a racing instrumental on electric guitar',
    changes: [{
      title: 'Heat’s race music',
      was: 'The ambience was a trackside soundscape: engines, cars flying past, squeals, cheers and the PA.',
      what: 'A song in E at 148 bpm on the overdriven guitar and the kit: a chugging intro in the lobby, the full groove and a riff while racing, a driving lead with fills on the final lap, and one big chord at the flag. The Sound sheet calls it the race music.',
      tries: [],
      links: [
        { label: 'A race', href: '#/heat-play', look: 'Race from the lobby to the flag with the ambience up: the song changes part on the bar line as the race moves on. Not heard on a phone yet.' },
      ],
    }],
  },
  {
    decision: 436, date: '2026-11-23', hash: '0087a8d',
    subject: 'Heat: cheers that are voices, and an ambience that sounds like a race',
    changes: [{
      title: 'Heat’s crowd and trackside',
      was: 'Every “cheer” was filtered noise that never sounded like people, and the trackside bed was a quiet murmur with a far car now and then.',
      what: 'Cheers are synthesized voices hollering “wooo”, “yeah” and “hey!” over a roar. The bed is a race: a drone of engines, cars flying past with a doppler drop, packs of them, tyre squeals and cheers; on the final lap a car every second or two and a low pulse.',
      tries: [],
      links: [
        { label: 'A race', href: '#/heat-play', look: 'Turn the ambience up in the Sound sheet and race to the final lap; the finish and the podium cheer. Not heard on a phone yet.' },
      ],
    }],
  },
  {
    decision: 435, date: '2026-11-23', hash: '1975cca',
    subject: 'Heat: the rain-like applause is gone from the crowd, and lights out now blows an air horn',
    changes: [{
      title: 'Heat’s crowd and start',
      was: 'The trackside bed swelled with the soundfont’s applause every few seconds, which crackled like heavy rain and was too loud; lights out was a kick, a crash and a crowd burst.',
      what: 'The crowd is a quiet, low synthesized murmur with far cars and the PA, about 14 dB softer, and no applause anywhere. Lights out blows a stadium air horn (E and G sharp) as the grid launches away.',
      tries: [],
      links: [
        { label: 'The start', href: '#/heat-play', look: 'Start a race: five lamp beeps, then the air horn and the engines at lights out. Not heard on a phone yet.' },
      ],
    }],
  },
  {
    decision: 434, date: '2026-11-23', hash: 'f3df399',
    subject: 'Heat has its own sound: race-day taps, engines and tyres, a crowd and PA bed that peaks on the final lap, and a Sound sheet in the race menu',
    changes: [{
      title: 'Heat’s sound',
      was: 'Heat played the shared sounds, or nothing, and had no Sound row in its menu.',
      what: 'Every gear shift, card, move, draft turn and replay beat has a sound: recorded drums, brass, guitar, whistle and bell, with synthesized engines, tyres and steam. A quiet trackside crowd and PA bed runs under the race, louder and busier on the final lap, with rests. The bed plays on the host’s phone and solo test; guests turn it on in the Sound sheet.',
      tries: [],
      links: [
        { label: 'The Sound sheet', href: '#/heat-play', look: 'Open the race Menu and tap Sound: volume, the Interface, Race sounds and Race moments rows, the ambience row and “Play the crowd on this phone”. Check 375 × 667.' },
        { label: 'A race with sound', href: '#/heat-play', look: 'Play a round: shifting, locking in cards, the reveal and the cars moving each sound on the beat; skipping the replay stops its sounds. Not heard on a phone yet.' },
      ],
    }],
  },
  {
    decision: 433, hash: '99f9340', date: '2026-11-23',
    subject: 'Elo leaderboards checked end to end: Wingspan, Tend and Heat now count, and each Your games card says how close the rating is to being listed',
    changes: [{
      title: 'Ratings for Wingspan, Tend and Heat, and a status line on each card',
      was: 'Wingspan, Tend and Heat results were stamped but the server answered “game is not rated”, so they never counted. The Your games cards showed the rating with nothing about whether it was listed yet.',
      what: 'Every game except Two Rooms now counts. Each Your games card has a line under the rating: “Early rating, N to be listed” under 5 rated games, “Early rating, listed” for 5 to 9, “Listed” from 10. Leaderboard rows say “early rating (under 10 games)”. Checked by reading code and running tests only; nothing was seen on a phone or written to the live database.',
      tries: [],
      links: [{ label: 'Leaderboards in the app lab', href: '#/app-lab', look: 'Open the You sheet, Your games: each card has a two-line status slot and the bars line up. Check 375 × 667. Then play a real two-phone game and tell me what the boards show.' }],
    }],
  },
  {
    decision: 432, hash: '6bedf9f', date: '2026-11-22',
    subject: 'Tend has its own sound: about 80 cues, seven flowing handpan songs and a rotating valley ambience, with a Sound sheet in the game menu',
    changes: [{
      title: 'Tend’s sound and music',
      was: 'Tend played the shared sounds and had no music.',
      what: 'Every tap, move, animation beat and season score has a hang drum, Aria and piano sound, all in C major pentatonic. A quiet valley ambience rotates through five of the seven handpan songs by season, on the host’s phone and in solo test mode (guests get a Play the music on this phone switch). The game menu has a Sound button. Not heard in the game by Claude: awaiting your listen on a phone.',
      tries: [],
      links: [
        { label: 'The Sound sheet', href: '#/tend-lab?valley', look: 'Open the game menu and tap Sound: volume, ambience, the music switch and a Test button. Check 375 × 667.' },
        { label: 'The lab SOUND panel', href: '#/tend-lab?valley', look: 'Tap the SOUND pill: audition every cue, the valley bed and each song:* bed (all seven, including the two kept out of the rotation), with a live log.' },
      ],
    }],
  },
  {
    decision: 422, hash: '5c881dc', date: '2026-11-22',
    subject: 'An app-wide What’s new on Home: a pop-up once per release, a star button with an unread dot, and a history sorted by game',
    changes: [{
      title: 'What’s new',
      was: 'There was no place to see what had changed in the app, only each game’s own Helper card.',
      what: 'Home has a star button (with a dot when there is something unread). A new release pops up once after Home’s entrance, with a quick overview up top and the smaller things below, sorted by game. A phone’s first visit only records the newest release, with no pop-up.',
      tries: [],
      links: [
        { label: 'The pop-up', href: '#/app-lab?wn=popup', look: 'The What’s new sheet opens by itself over Home: check the overview at the top and the pinned footer button.' },
        { label: 'The history', href: '#/app-lab?wn=history', look: 'All releases, newest first, items grouped by game. Also try ?wn=historylong, ?wn=long, ?wn=behind3 and add &game=dc.' },
      ],
    }],
  },
  {
    decision: 415, hash: '78b7e0f', date: '2026-11-22',
    subject: 'Duel: a Sound panel in the in-game menu with a slider for each kind of sound, no more scraping noises, and ambience on and off in the labs',
    changes: [{
      title: 'Duel’s Sound panel and softer sounds',
      was: 'Duel had one sound volume, and several sounds (whooshes, rustles, rattle hiss, sand, cricket-like chirps in the Nile bed) had a scraping noise.',
      what: 'The menu has a Sound panel: sound volume, ambience, separate sliders for the interface, the game’s sounds and the scenes’ music, and vibration. The scraping sounds are soft tones now and the crickets are gone. Not heard by Claude: awaiting your listening feedback.',
      tries: [],
      links: [
        { label: 'The Duel lab', href: '#/duel-lab', look: 'Open the in-game menu, then Sound: move each slider and tap the table. The SOUND pill has an ambience on/off button.' },
      ],
    }],
  },
  {
    decision: 414, hash: '42d26bd', date: '2026-11-22',
    subject: 'DC Deck-Building Game: its own sound and vibration, with a theme for every hero and Super-Villain, a bed for each set, and a Sound page and lab panel',
    changes: [{
      title: 'DC has sound',
      was: 'DC had only a chime when your turn began or an attack came.',
      what: 'About 200 sounds: taps, buying, playing, attacks, the Line-Up, the final count, a motif for each hero and a theme for each Super-Villain, and a quiet bed for each set. The menu’s Sound page has sliders. Not heard by Claude: awaiting your listening feedback.',
      tries: [],
      links: [
        { label: 'The DC lab’s SOUND panel', href: '#/dc-lab', look: 'Open the SOUND tab on the right edge: audition each group and watch the live log while you run a situation.' },
      ],
    }],
  },
  {
    decision: 413, hash: '17bccd9', date: '2026-11-22',
    subject: '7 Wonders Duel sound v2: a sound for every tap and action, a score for every cinematic and Wonder, a Nile ambience bed, and a sound panel in the Duel lab',
    changes: [{
      title: 'Every action in Duel has a sound',
      was: 'The first pack was thin: plain beeps, and only takes and cinematics sounded. Taps, tabs, sheets and the lobby were silent.',
      what: 'About 92 cues from real instruments (strings, drums, bells, gong, flute, horn, rattle) with room reverb and echo: every tap, tab, sheet, lift and take step, 14 cinematic scores and one score per Wonder. A quiet Nile bed plays under the table, and a cinematic’s score fades out when it closes. Not heard by Claude: awaiting your listening feedback.',
      tries: [
        { label: 'A take with sound', lab: 'duel', entry: 'mTakeBrown', look: 'Run it with sound on and tap around the table: each tap, tab and sheet should have its own sound.' },
      ],
      links: [
        { label: 'The Duel lab’s SOUND pill', href: '#/duel-lab', look: 'Open the SOUND pill: a live log of cues as they play, the sound settings, and a button to audition every cue. Also reachable from Home’s dev tools (Sound lab).' },
      ],
    }],
  },
  {
    decision: 412, hash: '06a12eb', date: '2026-11-22',
    subject: '7 Wonders Duel: its own sound pack, Nile at dusk (lyre and harp, sistrum, coins, war drums), timed to every take and cinematic, with vibration',
    changes: [{
      title: 'Duel has sound',
      was: 'Duel was silent: cards, takes, the war pawn, science and the endings made no sound.',
      what: 'About 45 cues in an Egyptian dusk palette: plucks, sistrum shakes, coin clinks, war and frame drums. Each take plays its sounds at the moments the show itself flies, lands and steps; each cinematic opens with a sting; your turn chimes once the table is still (not on a reload); the draft sounds a tap and each Wonder landing. Skipping a take stops its sounds.',
      tries: [
        { label: 'A take and a war move', lab: 'duel', entry: 'mTakeBrown', look: 'Run it with sound on: lift, fly, land and coin sounds follow the picture. Then run mMilitary for the war drums, pawn steps and the loss or win sting.' },
      ],
      links: [
        { label: 'The sound lab', href: '#/sound-lab', look: 'Tap each Duel cue to hear it (tap once first to start the sound); the lab lists every loaded pack.' },
      ],
    }],
  },
  {
    decision: 411, hash: '8dd288c', date: '2026-11-22',
    subject: 'A shared sound and haptics engine (Web Audio, no files), a sound lab, and sound and vibration settings in the You sheet and the DC menu',
    changes: [{
      title: 'Sound and vibration, in one place',
      was: 'Each game made its own noises (a DC chime, a buzz, a few vibrates) with no way to turn them off together.',
      what: 'One engine plays every sound and vibration, obeys the phone’s silent switch, and has mute, sound, ambience and vibration settings. The old DC chime, buzz, long-press, table-talk and Fake Artist vibrates now go through it.',
      tries: [],
      links: [
        { label: 'The sound lab', href: '#/sound-lab', look: 'Tap any cue to hear it and each haptic to feel it (vibration works on Android and iOS 18). Tap once first: the sound starts on your first tap.' },
        { label: 'The settings rows', href: '#/sound-lab', look: 'Open the You sheet (or DC’s menu, SOUND and VIBRATION) and switch mute, sound, ambience and vibration: the lab and the game follow.' },
      ],
    }],
  },
  {
    decision: 410, hash: '8c4c98a', date: '2026-11-21',
    subject: '7 Wonders Duel: poster tiles for every Wonder (its own sky, accent, tile body and line emblem), a two-row science pick for five tokens, headroom for the lower Reveals badge, and a tidier Science victory and Overrun screen',
    changes: [
      {
        title: '1. Every Wonder its own poster',
        was: 'All twelve Wonder tiles sat on the same purple gradient, most skies were the same sunset, so they did not feel unique.',
        what: 'Direction C of the design page: each Wonder has its own sky mood (desert dusk, amber lamplight, bronze harbour, moonlit grove, green terraces, marble dusk, red arena, night sea with a beam, blue harbour, starry sand, gold cloud sky, rose road), art running full-bleed and fading into a tile body of its own tone, the name big over the fade above a gold hairline, and a faint line emblem in the corner. Built Wonders keep a gold frame and a BUILT seal.',
        tries: [
          { label: '1. Wonder pick', lab: 'duel', entry: 'ageII', look: 'Tap the first card, Build wonder: four posters, one built with the gold frame; tap another to select it.' },
          { label: '1. Draft', lab: 'duel', entry: 'draft', look: 'The offered Wonders are posters; the trays show each Wonder’s emblem in its colour.' },
          { label: '1. Draft done', lab: 'duel', entry: 'draftLast', look: 'Take the last Wonder: your four posters and Priya’s four small tiles.' },
          { label: '1. Cities tab', lab: 'duel', entry: 'ageIII', look: 'Cities tab: each Wonder disc has its own tone and emblem, lit when built.' },
          { label: '1. Cards tab', lab: 'duel', entry: 'ageIII', look: 'Cards tab: the Wonders as posters; tap one for its sheet with the sky banner.' },
        ],
      },
      {
        title: '2. Five progress tokens do not overlap',
        was: 'At 375 wide five tokens sat in one row and touched (Urbanism under Theology).',
        what: 'Five tokens stand in two rows (three over two), spaced for every phone width.',
        tries: [{ label: '2. progress', lab: 'duel', entry: 'progress', look: 'Five tokens, labels clear of each other at 375, 390 and 430.' }],
      },
      {
        title: '3. The lower Reveals badge has room',
        was: 'At 430 the lower Reveals badge overlapped the cards above by about 13 px.',
        what: 'The gap between front rows grows with the card so the badge fits.',
        tries: [{ label: '3. ageII', lab: 'duel', entry: 'ageII', look: 'Age II at 430: the lower Reveals 1 badge clears the row above.' }],
      },
      {
        title: '4. Science victory and Overrun tidied',
        was: 'The Science victory headline touched the sun at 375; the Overrun screen had a gap of about 270 px at 430.',
        what: 'The headline is a little smaller with room beside the sun, and the panels spread over the free height.',
        tries: [
          { label: '4. endScience', lab: 'duel', entry: 'endScience', look: 'Headline clear of the sun at 375.' },
          { label: '4. endMilitary', lab: 'duel', entry: 'endMilitary', look: 'At 430 the content spreads, no big hole above the buttons.' },
        ],
      },
    ],
  },
  {
    decision: 409, hash: '869c5ce', date: '2026-11-21',
    subject: '7 Wonders Duel: round 4 of the notes (the pair scene is the progress-token pick, a win off the board plays its last move first, rich Conquest, Overrun and Science victory screens, and the cards tab, tree and wonder-art work of the other packages)',
    changes: [
      {
        title: '1. The zoomed card flies home smoother',
        was: 'The fly-home still jerked.',
        what: 'See the card view’s own entry (round 4, package R1).',
        tries: [{ label: '1. blueHand', lab: 'duel', entry: 'blueHand', look: 'Tap a card, then tap away: it flies home in one smooth move.' }],
      },
      {
        title: '2. Revealed cards grow as the tree shrinks',
        was: 'The front row stayed the same size however little of the tree was left.',
        what: 'The front row takes the room the taken tree rows leave, switching at the settle of a take.',
        tries: [
          { label: '2. ageI', lab: 'duel', entry: 'ageI', look: 'Take cards until a tree row is gone: the front row grows.' },
          { label: '2. ageII', lab: 'duel', entry: 'ageII', look: 'Same in Age II.' },
          { label: '2. ageIII', lab: 'duel', entry: 'ageIII', look: 'Same in Age III.' },
        ],
      },
      {
        title: '3. The plate pulses where the card lands',
        was: 'A card landed on a plate with no sign.',
        what: 'See the take show’s own entry (package R2).',
        tries: [{ label: '3. mTakeBrown', lab: 'duel', entry: 'mTakeBrown', look: 'Watch the plate pulse as the card lands.' }],
      },
      {
        title: '4. The take show’s cost pill, delay and bar',
        was: 'See the take show’s own entry (package R2).',
        what: 'See the take show’s own entry (package R2).',
        tries: [{ label: '4. mTakeYellow', lab: 'duel', entry: 'mTakeYellow', look: 'Watch the cost pill, the delay before the flight and the bar.' }],
      },
      {
        title: '5. The pair scene is the progress-token pick',
        was: 'A science pair played a cinematic and then, as a second screen, the progress-token pick.',
        what: 'The pair scene plays and then settles into the choice on the same screen: the game’s own three or five tokens (name, art, effect) sit in the scene; tap one to read it, then Take it. The other player watches the same scene (“Priya is choosing…”), then the chosen token is ringed and flies to their plate as the scene fades. The Great Library keeps the orbit screen.',
        tries: [
          { label: '5. progress (your pick)', lab: 'duel', entry: 'progress', look: 'After about two seconds the tokens come alive: tap one (it rings, its effect shows), then Take.' },
          { label: '5. theirProgress (you watch)', lab: 'duel', entry: 'theirProgress', look: '“Priya is choosing…”, then the token she took is ringed and flies to her plate (she answers after about 6.5 s).' },
        ],
      },
      {
        title: '6. The CARDS tab',
        was: 'See the Cards tab’s own entry (package R4).',
        what: 'See the Cards tab’s own entry (package R4).',
        tries: [{ label: '6. ageII', lab: 'duel', entry: 'ageII', look: 'Open the CARDS tab on any table.' }],
      },
      {
        title: '7. Winning off the war plays the whole move first',
        was: 'The game jumped to the end screen the moment a military card won.',
        what: 'The card’s show, then the War tab with the pawn walking to the capital (it rests there a beat), then the ending’s cinematic fades in over the War tab and out into the end screen. A science win dwells on its show (the Science tab, the last pillar lit) before its ending. Same from both seats; a phone that opens a finished room goes straight to the end screen.',
        tries: [
          { label: '7. mMilitary (you watch Priya take your capital)', lab: 'duel', entry: 'mMilitary', look: 'Card, war track to the capital, Overrun cinematic, end screen.' },
          { label: '7. conquestMine (your own)', lab: 'duel', entry: 'conquestMine', look: 'Find the red card that wins (tap the red ones), Take it: card, war track, Conquest cinematic, end screen.' },
          { label: '7. scienceMine (your own)', lab: 'duel', entry: 'scienceMine', look: 'Take the green card that makes six symbols: the Science tab, then the ending. (mScience is Priya’s.)' },
        ],
      },
      {
        title: '8. Overrun, Conquest and Science victory screens',
        was: 'The military and science endings were a thin strip with a track in the middle.',
        what: 'They are the end screen: laurel hero with the headline (Conquest, Overrun, Science victory), the two totals that decided it, the front with the pawn at the capital that fell and the tokens left (or the six symbols lit, the last one marked, Law shown if held), both cities’ skylines, rows for what decided it, then Play again, Both cities and Leave.',
        tries: [
          { label: '8. endMilitary', lab: 'duel', entry: 'endMilitary', look: 'Wait for the cinematic to fade: the Conquest screen. Check the track and rows at 375 x 667 too.' },
          { label: '8. endMilitary (Priya’s seat)', lab: 'duel', entry: 'endMilitary', seat: 'them', look: 'The same game from the loser’s phone: Overrun.' },
          { label: '8. endScience', lab: 'duel', entry: 'endScience', look: 'Six symbols lit with the last marked.' },
        ],
      },
      {
        title: '9. A science take goes to the Science tab',
        was: 'See the take show’s own entry (package R2).',
        what: 'See the take show’s own entry (package R2).',
        tries: [{ label: '9. mTakeGreen', lab: 'duel', entry: 'mTakeGreen', look: 'The green card flies to the Science tab and the pillar lights.' }],
      },
      {
        title: '10. Cards behind a take stay still',
        was: 'The cards behind a take could jump apart.',
        what: 'The front row’s old and new places are looked up in drawn order, so held cards wait at their own places until the settle.',
        tries: [
          { label: '10. mToken', lab: 'duel', entry: 'mToken', look: 'The front cards do not move until the settle.' },
          { label: '10. mPawn', lab: 'duel', entry: 'mPawn', look: 'Same on a pawn move.' },
        ],
      },
      {
        title: '11. Wonder card backgrounds',
        was: 'See the design page the assistant shared.',
        what: 'See the design page the assistant shared.',
        tries: [
          { label: '11. mWonder', lab: 'duel', entry: 'mWonder', look: 'The Wonder card shows its background as it folds under the status plate.' },
        ],
        links: [{ label: '11. Design page (direction C, poster cards, chosen and built next)', href: 'https://claude.ai/artifact/HPDHnNUbXBr3J3Y3rMFig2', look: 'The directions for the Wonder card backgrounds; you chose C.' }],
      },
    ],
  },
  {
    decision: 408, hash: '0b977a4', date: '2026-11-21',
    subject: '7 Wonders Duel: round 3 of the notes (one card flying home, a steady dim on a take, left-to-right reveals, cinematics that fade out, the watcher’s pair cinematic, the Age cinematics fading in and out)',
    changes: [
      {
        title: '1. Fly-home leaves one card, not two',
        was: 'Tapping away from a full-screen card showed two cards at the slot for a moment.',
        what: 'Only one copy of the card is ever visible at the slot while it flies home and lands.',
        tries: [{ label: '1. blueHand', lab: 'duel', entry: 'blueHand', look: 'Tap a card, then tap away: at every moment only one card is visible at the slot, from the leaving of the big view to the landing.' }],
      },
      {
        title: '2. The dim stays steady when you take a card',
        was: 'Taking a card made the dark background flicker (it went, came back) before the show played.',
        what: 'The lifted card’s dim hands over to the show’s scrim in the same frame, at full strength and blurred, and fades out only at the end of the show. The opponent’s take fades its scrim in once.',
        tries: [
          { label: '2. mTakeBlue (watch Priya)', lab: 'duel', entry: 'mTakeBlue', look: 'Run it: the dim fades in once and stays until the show is over.' },
          { label: '2. blueHand (your take)', lab: 'duel', entry: 'blueHand', look: 'Tap a card you can afford and tap Take: the dim never lightens between the big view and the show.' },
        ],
      },
      {
        title: '3. Revealed cards in front come in left to right only',
        was: 'New front cards could come in from the right or out of order.',
        what: 'The front row fills in order from left to right.',
        tries: [{ label: '3. ageII', lab: 'duel', entry: 'ageII', look: 'Take a card that reveals others: the new front cards slot in from left to right.' }],
      },
      {
        title: '4. Cinematics fade out into the table',
        was: 'When a cinematic ended it just blinked back to the table.',
        what: 'The scene fades (a little scale and blur) over the table, which is already there; Skip does the same in a shorter fade. The end of the game fades into the count.',
        tries: [
          { label: '4. mWonder', lab: 'duel', entry: 'mWonder', look: 'The Wonder’s cinematic fades out over the table (Skip: a quicker fade).' },
          { label: '4. mPair', lab: 'duel', entry: 'mPair', look: 'The pair’s scene fades out into the table, then Priya’s token pick.' },
          { label: '4. mMilitary', lab: 'duel', entry: 'mMilitary', look: 'The ending fades into the count, whose rows start as it fades.' },
        ],
      },
      {
        title: '5. You watch the other player’s science pair too',
        was: 'When the opponent made a science pair, you saw only a banner; your own played a cinematic.',
        what: 'After the take show the pair cinematic plays for you as well, cast with them as the hero. The coins lost at the front, the seventh Wonder, a Wonder and the endings already played for both seats.',
        tries: [
          { label: '5. mPair (you watch Priya)', lab: 'duel', entry: 'mPair', look: 'After the take show, the pair cinematic plays with Priya’s name.' },
          { label: '5. mToken (you watch Priya)', lab: 'duel', entry: 'mToken', look: 'After the war show, the coins-lost cinematic plays naming Sam as the loser.' },
          { label: '5. mPair (seat Priya)', lab: 'duel', entry: 'mPair', seat: 'them', look: 'From Priya’s phone the same move is hers: her own pair cinematic.' },
        ],
      },
      {
        title: '6. A new Age has a transition',
        was: 'The Age cinematic blinked in and out.',
        what: 'It fades in over the table; as it fades out the new Age’s light is already coming in beneath it and the cards are dealt. Age I’s opening after the draft does the same.',
        tries: [
          { label: '6. mAge', lab: 'duel', entry: 'mAge', look: 'The last card of the Age: the cinematic fades in, then out into the new light and the deal.' },
          { label: '6. draftLast', lab: 'duel', entry: 'draftLast', look: 'Finish the draft and begin Age I: its cinematic fades in and out into the deal.' },
        ],
      },
    ],
  },
  {
    decision: 407, hash: '01de96a', date: '2026-11-21',
    subject: '7 Wonders Duel: round 2 of the notes (centred wreaths, no plus signs, a gold + VP glyph, flip and slot reveals, the deal, the war card on the track, the city list with trade prices, the fly-home fix)',
    changes: [
      {
        title: '1. Wreaths centred in the blue cards',
        was: 'The laurel on a blue card sat low in its strip.',
        what: 'The wreath is centred vertically in the strip, in the hand, the tree and the full-screen card.',
        tries: [{ label: '1. blueHand', lab: 'duel', entry: 'blueHand', look: 'Look at the blue cards in the hand and the tree: the wreath sits in the middle of the strip, level top and bottom.' }],
      },
      {
        title: '2. No plus signs on cards',
        was: 'Rows read "shovel + laurel".',
        what: 'Symbols sit side by side with no + between them.',
        tries: [{ label: '2. ageIII', lab: 'duel', entry: 'ageIII', look: 'Look over the Age III cards and a lifted guild: no + glyph anywhere, just the symbols side by side.' }],
      },
      {
        title: '3. Fly-home no longer pops',
        was: 'Tapping away from a full-screen card, the card flew home and then the cost and bottom icons popped.',
        what: 'The card flies home onto a copy drawn exactly like the front card, so nothing changes size at the end.',
        tries: [{ label: '3. blueHand', lab: 'duel', entry: 'blueHand', look: 'Tap a card, then tap away, in Age I, II and III (and a guild): watch the landing. The cost badge and the bottom icons must not jump.' }],
      },
      {
        title: '4. Reveals pill centred',
        was: 'The text in the "Reveals 1" pill sat more to one side.',
        what: 'The pill has equal padding on both sides.',
        tries: [{ label: '4. ageII', lab: 'duel', entry: 'ageII', look: 'Look at the Reveals pill on a revealed card: icon and text sit centred, equal space each side.' }],
      },
      {
        title: '5. A list of the other city\'s cards and tokens, with trade prices',
        was: 'You could not see what the other player makes or what they would charge for a resource.',
        what: 'Tap either player\'s plate or bar for the city sheet: cards by colour, tokens, and a TRADING block (what the other player pays for each resource, trading-post prices).',
        tries: [{ label: '5. tradeBoth', lab: 'duel', entry: 'tradeBoth', look: 'Tap Priya\'s plate, then yours: each sheet lists its cards and tokens and a TRADING block, e.g. "Wood 2 / Stone 3". It scrolls inside at 375 x 667.' }],
      },
      {
        title: '6. The tree is centred sideways',
        was: 'After cards were taken the rest of the tree sat off-centre.',
        what: 'The remaining cards are re-centred, easing across during the settle.',
        tries: [{ label: '6. oneCard', lab: 'duel', entry: 'oneCard', look: 'In oneCard, ageII and ageIII the tree is centred under the other player\'s bar; take an edge card and watch the tree ease back to centre.' }],
      },
      {
        title: '7. New cards flip over and slot into place after the take',
        was: 'Revealed cards just appeared.',
        what: 'After the take show the tiles turn over and each card slots into the front row from its tile while the others slide aside.',
        tries: [{ label: '7. mRevealTwo', lab: 'duel', entry: 'mRevealTwo', look: 'Play the move: after the take, both tiles flip over and the cards slot into the row.' }],
      },
      {
        title: '8. The war card flies onto the track, then the pawn moves',
        was: 'The card flew to the War tab button and the pawn moved on its own.',
        what: 'The card rises, the War view fades in, the card lands on the road, then the pawn walks.',
        tries: [{ label: '8. mPawn', lab: 'duel', entry: 'mPawn', look: 'Watch the card land on the road at the pawn and shrink onto it, then the pawn walk.' }],
      },
      {
        title: '9. Loss flows straight into the cinematic',
        was: 'The pin moved, then it flicked back to the table, then flicked to the cinematic.',
        what: 'The War view stays up and the cinematic fades in over it, with no table frame between.',
        tries: [{ label: '9. mToken', lab: 'duel', entry: 'mToken', look: 'Watch the token lift and the coins drop: the War view stays until the cinematic fades in. No cut back to the table.' }],
      },
      {
        title: '10. Better take animations',
        was: 'Many takes felt abrupt.',
        what: 'Cards travel on a curve, overshoot slightly and land with a ring on the target.',
        tries: [
          { label: '10. mTakeBrown', lab: 'duel', entry: 'mTakeBrown', look: 'Priya takes a raw material: the card curves to the resource row and lands with a ring.' },
          { label: '10. mTakeBlue', lab: 'duel', entry: 'mTakeBlue', look: 'A blue card curves to the points chip.' },
          { label: '10. mTakeYellow', lab: 'duel', entry: 'mTakeYellow', look: 'A yellow card curves to the coin chip.' },
        ],
      },
      {
        title: '11. No flicker when a card is taken',
        was: 'The new state showed for a frame before the animation started.',
        what: 'The show holds the table in the same render the new state arrives in.',
        tries: [{ label: '11. mTakeGreen', lab: 'duel', entry: 'mTakeGreen', look: 'Watch the start of the take (and your own take from a lifted card): no flash of the new table before the card rises.' }],
      },
      {
        title: '12. Reveals flip and slot',
        was: 'New cards did not visibly flip or slide into the gap.',
        what: 'Flip and slot, as in 7, for every take that reveals cards.',
        tries: [{ label: '12. mRevealTwo', lab: 'duel', entry: 'mRevealTwo', look: 'Both revealed tiles turn over 80 ms apart, then slot into the row.' }],
      },
      {
        title: '13. Gold + VP symbol',
        was: 'Guild cards needed a coin and a laurel side by side, which took too much room.',
        what: 'A laurel with a coin in its middle means "1 coin and 1 VP". The full-screen card explains it.',
        tries: [{ label: '13. ageIII', lab: 'duel', entry: 'ageIII', look: 'Look at the Merchants, Shipowners, Magistrates, Scientists and Tacticians guilds in Age III: one laurel with a coin; lift one and read the legend line.' }],
      },
      {
        title: '14. Cards in tree order',
        was: 'The revealed cards could sit in any order.',
        what: 'They are ordered left to right, top row to bottom row, as in the tree.',
        tries: [{ label: '14. ageII', lab: 'duel', entry: 'ageII', look: 'Compare the revealed cards with the tree: left to right, top to bottom.' }],
      },
      {
        title: '15. A new Age is dealt',
        was: 'The new Age\'s cards just appeared.',
        what: 'Tree tiles fly in from a deck 32 ms apart, then the front row.',
        tries: [{ label: '15. mAge', lab: 'duel', entry: 'mAge', look: 'Take the Age\'s last card: after the Age cinematic, the cards are dealt from a deck, nothing visible before.' }],
      },
    ],
  },
  {
    decision: 406, hash: '5694496', date: '2026-11-21',
    subject: '7 Wonders Duel: the 21 motion-lab notes (take show, full-screen card view, sequences, popups, lobby and menu on big phones, full-bleed cinematics)',
    changes: [
      {
        title: '1. Priya is choosing prompt gone; tree smaller; blue wreaths centred',
        was: 'Table showed a Priya-is-choosing line, a big tree and off-centre wreaths.',
        what: 'Prompt removed, tree smaller, blue wreaths centred.',
        tries: [{ label: '1. ageII', lab: 'duel', entry: 'ageII', look: 'Open the Table tab: no "Priya is choosing" line; the tree is smaller; the blue cards\' wreaths sit centred.' }],
      },
      {
        title: '2. Revealed cards are real faces, greyed on the face',
        was: 'Revealed cards were overlaid on an old frame, and greyed ones dimmed only the frame.',
        what: 'They are the real faces; unaffordable ones dim on the face, chain icon included; the Reveals tab is bigger with the real count.',
        tries: [{ label: '2. ageII', lab: 'duel', entry: 'ageII', look: 'Take a card that uncovers others: the Reveals tab shows the real count; greyed cards dim on the face itself, chain icon too.' }],
      },
      {
        title: '3. Menu and settings fill big phones',
        was: 'The Menu panel stopped short on big phones.',
        what: 'Panel is fixed to --pg-app-h.',
        tries: [{ label: '3. ageII', lab: 'duel', entry: 'ageII', look: 'On your phone at 430 x 932: tap Menu; the panel fills the screen to the bottom.' }],
      },
      {
        title: '4. Lobby fills big phones with a ROOM CODE plaque',
        was: 'The lobby left space on big phones and the code was small.',
        what: 'Lobby fills the screen; a large tap-to-copy ROOM CODE plaque.',
        tries: [{ label: '4. lobby', lab: 'duel', entry: 'lobby', look: 'On your phone at 430 x 932: the lobby fills the screen; tap the big ROOM CODE plaque and it copies.' }],
      },
      {
        title: '5. Tree slid up under the opponent\'s bar',
        was: 'A gap sat between their bar and the tree.',
        what: 'The tree sits right under the opponent\'s bar.',
        tries: [{ label: '5. ageI', lab: 'duel', entry: 'ageI', look: 'Table tab: no gap between Priya\'s plate and the tree.' }],
      },
      {
        title: '6. Science pillars full height',
        was: 'The pillars were cut short.',
        what: 'They run full height.',
        tries: [{ label: '6. sciBoth', lab: 'duel', entry: 'sciBoth', look: 'Science tab: all seven pillars reach full height.' }],
      },
      {
        title: '7. Progress tokens centred in their box',
        was: 'Tokens sat high in their box.',
        what: 'Centred vertically.',
        tries: [{ label: '7. sciBoth', lab: 'duel', entry: 'sciBoth', look: 'Science tab: each progress token is centred in its box.' }],
      },
      {
        title: '8. Cities tab shows each unbuilt Wonder\'s price',
        was: 'Unbuilt Wonders showed no price for each city.',
        what: 'Each shows the coin price for both cities, red when short, Free when free.',
        tries: [{ label: '8. ageII', lab: 'duel', entry: 'ageII', look: 'Cities tab: each unbuilt Wonder lists both cities\' coin price; red when short, "Free" where it is.' }],
      },
      {
        title: '9. Opponent plays use the take show',
        was: 'The opponent\'s card just appeared on her city.',
        what: 'The card rises, "Priya played" pill, then flies to a target by colour.',
        tries: [{ label: '9. mTakeBrown', lab: 'duel', entry: 'mTakeBrown', look: 'Press Run: the card rises, the pill shows, it flies to her plate. Repeat with mTakeGrey, mTakeYellow, mTakeBlue, mTakeGreen and mTakeOther (a guild) and check each colour\'s target.' }],
      },
      {
        title: '10. Tapping a card opens the full-screen card view',
        was: 'A tapped front-row card lifted in place.',
        what: 'NileLift is full screen with Take, Build wonder and Discard.',
        tries: [{ label: '10. ageII', lab: 'duel', entry: 'ageII', look: 'Tap a front-row card: full-screen view with Take, Build wonder, Discard and its real price.' }],
      },
      {
        title: '11. Wonder build sequence',
        was: 'A built Wonder just faded in.',
        what: 'The card goes to a Wonder tile, tucks, gold shows, then flashes into the cinematic.',
        tries: [{ label: '11. mWonder', lab: 'duel', entry: 'mWonder', look: 'Press Run: the card flies to a Wonder tile and tucks, gold pops, a flash opens the cinematic.' }],
      },
      {
        title: '12. War card shows its card, ring, pawn trail',
        was: 'The pawn jumped without showing why.',
        what: 'The war card shows, the War tab rings, the pawn walks a trail.',
        tries: [{ label: '12. mPawn', lab: 'duel', entry: 'mPawn', look: 'Press Run: the red card shows, the War tab rings, the pawn walks along the road.' }],
      },
      {
        title: '13. War loss: token lifts off, -2 pops, cinematic fades in',
        was: 'A lost token just vanished.',
        what: 'The token lifts off, "-2" pops on the coin chip, the cinematic fades in.',
        tries: [{ label: '13. mToken', lab: 'duel', entry: 'mToken', look: 'Press Run: the token lifts off the road, "-2" pops on Sam\'s coin chip, then the cinematic fades in.' }],
      },
      {
        title: '14. Watch the opponent pick a progress token',
        was: 'Her pick appeared with no lead-up.',
        what: 'Watch mode with a ring; the token flies to her plate. The lab holds her choice for 2.6 s.',
        tries: [{ label: '14. theirProgress', lab: 'duel', entry: 'theirProgress', look: 'Watch for about 2.6 s: the ring shows, then her token flies to her plate. mPair does the same after the pair moment.' }],
      },
      {
        title: '15. Plate, progress token and Wonder popups restyled',
        was: 'The popups were the old look.',
        what: 'Sheets.tsx draws them in the Nile look.',
        tries: [{ label: '15. ageIII', lab: 'duel', entry: 'ageIII', look: 'Tap a plate, a progress token (Science tab) and a Wonder (Cities tab): each popup is in the Nile look.' }],
      },
      {
        title: '16. A taken card flies from its lineup slot',
        was: 'Taken cards appeared at their destination.',
        what: 'A taken card flies from its slot; your own from the lifted card\'s spot.',
        tries: [{ label: '16. ageII', lab: 'duel', entry: 'ageII', look: 'Take a card yourself (it flies from where the lifted card stood), then Run mBuild (Priya\'s flies from its front-row slot).' }],
      },
      {
        title: '17. Next Age stays hidden until the Age cinematic ends',
        was: 'The new Age\'s tree and cards showed under the cinematic.',
        what: 'They stay hidden until the between-Ages cinematic ends, then are dealt.',
        tries: [{ label: '17. mAge', lab: 'duel', entry: 'mAge', look: 'Press Run: under the Age cinematic you see no new tree or cards; after it ends they are dealt.' }],
      },
      {
        title: '18. Revealed cards bigger at any count',
        was: 'Revealed cards were small.',
        what: 'Bigger at any count from 1 to 6.',
        tries: [{ label: '18. oneCard', lab: 'duel', entry: 'oneCard', look: 'With one card left in the front row, and again in ageII, read the revealed cards: big at each count.' }],
      },
      {
        title: '19. Tree card opens the same view, no buttons',
        was: 'Tree cards popped out to read.',
        what: 'Same full-screen view with no buttons and "Still under N cards."',
        tries: [{ label: '19. ageII', lab: 'duel', entry: 'ageII', look: 'Tap a card in the tree: the full-screen view, no buttons, saying "Still under N cards."' }],
      },
      {
        title: '20. Purple symbols centred in the tree',
        was: 'Purple cards\' symbols sat off centre.',
        what: 'Centred.',
        tries: [{ label: '20. ageIII', lab: 'duel', entry: 'ageIII', look: 'Table tab: the purple guild tiles\' symbols are centred.' }],
      },
      {
        title: '21. Cinematics run full-bleed',
        was: 'Cinematics stopped short of the bottom.',
        what: 'They run to the bottom and up behind the island.',
        tries: [{ label: '21. endMilitary', lab: 'duel', entry: 'endMilitary', look: 'Open the Cinematics list in the panel (Military victory, a Wonder): the art fills the screen to the bottom and behind the island.' }],
      },
    ],
  },
  {
    decision: 405, hash: 'a307683', date: '2026-11-21',
    subject: '7 Wonders Duel: the open Nile items finished (lifted caption, war tokens, Build a Wonder, Age I and tie cinematics, Age III tree)',
    changes: [
      {
        title: 'The lifted card’s words wrap, and its price fits',
        was: 'The effect caption was cut with an ellipsis and the yellow swap price pill sat on the box’s border.',
        what: 'The caption wraps (up to 64 px) and the pill has room.',
        tries: [{ label: 'Age II, mid-Age', lab: 'duel', entry: 'ageII', look: 'Tap a card with a long effect, at 375 and 430.' }],
      },
      {
        title: 'The war road shows real tokens',
        was: 'Every token showed as taken, and the "N TAKEN" labels sat on the road.',
        what: 'The tokens the pawn has not passed are lit, taken ones show their label beside them. The lab has a new war situation.',
        tries: [{ label: 'War: one token passed', lab: 'duel', entry: 'war', look: 'Open the War tab.' }],
      },
      {
        title: 'Build a Wonder, the starter picker and the Age III tree',
        was: 'Wonder tiles stretched, built ones were see-through, the Tap to choose pills were off-line, and the Age III tree was about 26 px a tile.',
        what: 'Tiles keep their art’s shape and are opaque, the pills line up, the cost strip reaches the edge, and Age III gives its tree the room (about 35 to 42 px a tile).',
        tries: [{ label: 'Starter picker', lab: 'duel', entry: 'starter', look: 'Check the Tap to choose pills.' }, { label: 'Age III, late', lab: 'duel', entry: 'ageIII', look: 'Read the tree at 375 x 667.' }],
      },
      {
        title: 'Age I and a tied game get their cinematics',
        was: 'Age I began with none, a tie ended with none, and the Circus Maximus flag was cut at 430.',
        what: 'The draft’s Begin Age I plays the Age I dawn once (only for a phone that watched the draft); a tie plays "A draw"; the eleven Wonder scenes are the mockup’s final ones.',
        tries: [{ label: 'The cinematics', lab: 'duel', entry: 'ageIII', look: 'In the panel Cinematics list pick Age I begins, A draw, and Circus Maximus.' }],
      },
    ],
  },
  {
    decision: 404, hash: '009b7ba', date: '2026-11-21',
    subject: '7 Wonders Duel: the Nile table fixes, and War, Science and Cities closer to the mockup',
    changes: [
      {
        title: 'A lifted card clears the plates',
        was: 'The card covered her name and coins, the title wrapped on a small phone, and Put it back sat on the tab icons.',
        what: 'The card starts under their plate, the caption is one line, the tab bar hides while a card is lifted, and a short phone gets tighter price lines and buttons.',
        tries: [{ label: 'Age II, mid-Age', lab: 'duel', entry: 'ageII', look: 'Tap a card in the front row: read the name and price, find Put it back. Try 375 wide.' }],
      },
      {
        title: 'Their city opens like yours',
        was: 'Theirs slid down with the stats at the top, Back at the bottom and her plate at the foot.',
        what: 'A header says "Priya’s city", her plate sits under it and the sheet has Back on top.',
        tries: [{ label: 'Age II, mid-Age', lab: 'duel', entry: 'ageII', look: 'Open Cities and tap her city.' }],
      },
      {
        title: 'War, Science and Cities in the mockup’s look',
        was: 'Three tabs over the Age sunset with generic shapes.',
        what: 'War: the dark lit road, camps, castles, taken tokens and the conquest pill. Science: a temple pediment over seven pillars with lettered discs and tokens with owners. Cities: the night skyline, tall towers with counts, and four Wonders each with its own icon, name and cost.',
        tries: [{ label: 'Age III, late', lab: 'duel', entry: 'ageIII', look: 'Open War, Science and Cities. Then the pawn run: the War peek ends before the cards turn.' }, { label: 'The pawn steps', lab: 'duel', entry: 'mPawn', look: 'Press Run.' }],
      },
    ],
  },
  {
    decision: 403, hash: '7834f38', date: '2026-11-21',
    subject: '7 Wonders Duel: the main table is the Nile mockup, with TABLE, WAR, SCIENCE and CITIES tabs',
    changes: [
      {
        title: 'A tab bar under your plate',
        was: 'The table was one screen: a war line under their plate, token columns beside the tree, and a camera slide to see a city.',
        what: 'The header says AGE II with whose move it is (and keeps the room code and Menu). Their plate is on top, yours at the bottom, and a bar of four tabs sits under it. Anything that plays, a lifted card or a move, shows the Table tab first.',
        tries: [{ label: 'Age II, mid-Age', lab: 'duel', entry: 'ageII', look: 'Tap each tab at the foot: Table, War, Science, Cities. Try it at 375 wide too: hand cards stay at least 82 px and the tabs are easy to hit.' }],
      },
      {
        title: 'Table: the whole tree as small cards',
        was: 'The tree tiles were plain colour blocks and the progress tokens stood beside them.',
        what: 'Every card of the Age is a small card in its colour with what it does; a gold rim marks the ones you can take. The large front row and the prompt line are as before. Tapping a small card still reads it or lifts it.',
        tries: [{ label: 'Age III, late', lab: 'duel', entry: 'ageIII', look: 'Tap a small face-up card in the tree: it pops out to read and goes back. In Age III on a short phone the tiles are small (known).' }],
      },
      {
        title: 'War: the road between the capitals',
        was: 'A thin track under their plate.',
        what: 'A winding road with the two capitals, a step for each space, the 2 and 5 coin tokens on it, your pawn, and the words: who leads and how many shields from a capital. When a move pushes the pawn, the road shows for a moment over the table, then it goes back.',
        tries: [{ label: 'The pawn steps', lab: 'duel', entry: 'mPawn', look: 'Press Run: the table plays the card, the road fades in as the pawn steps, then the table comes back as cards turn over.' }],
      },
      {
        title: 'Science and Cities',
        was: 'Science was a row of badges on the plate, and a city was only the camera slide.',
        what: 'Science: seven pillars (the six symbols and Law) lit for you, for them or for both with a count each, the progress tokens on the board and the ones each of you owns; tap any token to read it. Cities: both cities as towers by card colour, the four Wonders (built glows) and the tokens; tap a city to open it, a Wonder to read it.',
        tries: [{ label: 'A pair of science symbols', lab: 'duel', entry: 'progress', look: 'Open Science and Cities from the tab bar, tap a token and a Wonder, then a city to open its full view.' }],
      },
    ],
  },
  {
    decision: 401, hash: '2b7d852', date: '2026-11-21',
    subject: '7 Wonders Duel: the Nile Sunset v2 look, with new card faces, screens and cinematics',
    changes: [
      {
        title: 'Card faces with a corner badge',
        was: 'Cards were drawn in the older face, with the effect set as plain text and no picture.',
        what: 'Every card has a corner badge, a small picture (73 of them) and its effect as symbols, and a lifted card shows with a caption under it.',
        tries: [{ label: 'Lift a card', lab: 'duel', entry: 'mBuild', look: 'Tap a card you can take: it lifts large with its caption. Look at the front row at 375 wide too: cards stay at least 82 px.' }],
      },
      {
        title: 'Nile screens for the lobby, draft and end',
        was: 'The lobby, the Wonder draft, the starter pick, the progress pick and the end screen were the old Horizon views.',
        what: 'All of them are redrawn in the Nile Sunset look.',
        tries: [{ label: 'The Wonder draft', lab: 'duel', entry: 'mBuild', look: 'Use the panel\u2019s list: the lobby, the draft, a progress pick, each way to win.' }],
      },
      {
        title: 'Cinematics for the big moments',
        was: 'A Wonder built, a science pair, a conquest token, the seventh Wonder and a new Age were a banner.',
        what: '14 moment and 12 Wonder cinematics play instead, on both phones. The ending plays only on a phone that watched the game, never on a reload and not for a tie.',
        tries: [{ label: 'Build a Wonder', lab: 'duel', entry: 'mBuild', look: 'The panel lists the cinematics: run one and watch it from both seats. Age I has none yet.' }],
      },
    ],
  },
  {
    decision: 398, hash: 'e4c65b9', date: '2026-11-17',
    subject: 'Heat: small-phone fixes from the look check, lighter spin-out last beat, calmer gear shift',
    changes: [{
      title: 'Small phones and the spin out',
      was: 'At 375 wide the map was tiny, the Menu hid its last row, the zoomed car slid under the Next corner card, a bot car covered a corner tag, the Heat upgrade card was blank, and the spin out ended behind a heavy dim.',
      what: 'The Next corner card is a slim pill on short phones and the map gets more height; the car stays above the card while the camera follows it; tags draw over cars; the Heat upgrade shows a flame; the spin out ends with a small panel instead of a dim; the world holds still for a moment around a gear or card tap.',
      tries: [],
      links: [
        { label: 'Plan at 375, notch', href: '#/heat-play?bots=3&start=1&nolights=1&notch=1', look: 'A taller map and a slim Next corner card.' },
        { label: 'Spin out', href: '#/heat-play?bots=3&start=1&nolights=1&replay=spin', look: 'The last beat is a panel at the top; the road stays visible.' },
        { label: 'Motion lab', href: '#/heat-motion', look: 'Gear shift with Frame times on.' },
      ],
    }],
  },
  {
    decision: 397, hash: 'cf104c3', date: '2026-11-17',
    subject: 'Heat: the real six Weather tokens, and the Event cards as data',
    changes: [{
      title: 'Weather tokens',
      was: 'The six Weather tokens were guesses (Heavy Rain, Clear Sky, Tailwind, Heatwave, Fog, Storm).',
      what: 'Freezing Cold, Heavy Rain, Rain, Fog, Cloudy and Sunny, as on the wiki. The Weather mode no longer says provisional; only the road token counts are still a guess.',
      tries: [],
      links: [
        { label: 'Fog on every corner', href: '#/heat-play?bots=3&start=1&weather=1&road=1&wtok=3', look: 'Every corner carries NO SLIP.' },
      ],
    }],
  },
  {
    decision: 396, hash: 'f08cf12', date: '2026-11-17',
    subject: 'Heat: cars drive along the road, flip and spin out reveals, motion lab, faster bot add',
    changes: [{
      title: 'Heat animations',
      was: 'Cars jumped to their new space, a Stress flip and a spin out were not explained, and gear shifts lagged.',
      what: 'Every phone replays the turn: the car drives the road with a following camera, the flip reveals the cards it skipped and the speed card, corners and spin outs are spelled out. A motion lab replays each one.',
      tries: [],
      links: [
        { label: 'Motion lab', href: '#/heat-motion', look: 'Pick Spin out, then slow it to 0.5x.' },
        { label: 'Drive through a corner', href: '#/heat-play?bots=3&start=1&nolights=1&replay=thru', look: 'The car follows the bends; the map follows the car.' },
        { label: 'Stress flip', href: '#/heat-play?bots=3&start=1&nolights=1&replay=flip4&fps=1', look: 'Skipped cards flip past, then +4 speed.' },
      ],
    }],
  },
  {
    decision: 395, hash: '0252c54', date: '2026-11-17',
    subject: 'Heat: smoother animations, one fixed bottom sheet, stable Now moving and revealed-cards boxes',
    changes: [{
      title: 'Fixed sheet and smoother race',
      was: 'On a phone the first deal and the turn changes lagged, the bottom sheet dragged between peek, half and full, and the Now moving box and the revealed cards box grew and shrank.',
      what: 'The sheet is one fixed small version (hand, Heat and Speed dials, buttons), Standings and Log are in the Menu, the boxes keep a fixed height with content fading in place, and the map and world are not rebuilt each step.',
      tries: [],
      links: [
        { label: 'Plan', href: '#/heat-play?bots=3&start=1', look: 'No grabber: the sheet stays put and the map is taller.' },
        { label: 'Other car moving', href: '#/heat-play?bots=3&start=1&scene=slip&who=other', look: 'The Now moving note and the cards box keep their size.' },
      ],
    }],
  },
  {
    decision: 394, hash: 'be5eac0', date: '2026-11-17',
    subject: 'Heat: polish at 375 wide, start lights after a draft, 44px hit areas, Tournament fallback warning',
    changes: [{
      title: 'Heat polish',
      was: 'At 375x667 the start lights covered the chips, corner tags were tiny, the menu button was 30px and the Tournament shift had no warning.',
      what: 'The lights sit below the chips (and show after a draft), tags become short codes on small maps, the menu button and tabs have 44px hit areas, and Tournament warns when a shift with no Heat loses a card or adds a flip.',
      tries: [],
      links: [
        { label: 'Tournament warning', href: '#/heat-play?bots=3&start=1&tournament=1&eng=0&gear=1', look: 'Tap gear 3: the note says no Heat: loses a random card; the gear key shows a !.' },
        { label: 'No slip tags', href: '#/heat-play?bots=3&start=1&weather=1&road=1&wtok=3', look: 'Every corner carries NO SLIP (NS on small maps).' },
      ],
    }],
  },
  {
    decision: 393, hash: '93e9ef5', date: '2026-11-17',
    subject: 'Heat: Tournament mode (the two-step shift is paid in its own reveal step)',
    changes: [{
      title: 'Tournament',
      was: 'A two-step gear shift cost 1 Heat the moment the plans were revealed, and was refused with no Heat.',
      what: 'With Modes > Tournament the shift is paid when the cards of that car are revealed. With no Heat to pay it is still allowed: shifting up discards a random played card, shifting down adds a "+" flip.',
      tries: [],
      links: [{ label: 'Tournament race', href: '#/heat-play?bots=3&start=1&tournament=1', look: 'Choose gear 3 from gear 1: the plan shows the 1 Heat cost; the Heat leaves the engine when the turn of your car starts, not at lock-in.' }],
    }],
  },
  {
    decision: 392, hash: '75909d6', date: '2026-11-17',
    subject: 'Heat: Weather and Road conditions (provisional token tables)',
    changes: [{
      title: 'Weather and road tokens',
      was: 'Every race had the same corner limits, slipstream and cooling everywhere.',
      what: 'With Modes > Weather and/or Road conditions, one weather token (setup effect plus a sector effect) and a token per corner change limits, slipstream, cooling, boost cost and Overheat. The map shows the effective limit (green up, red down), a +1 badge for Overheat and a tag under each affected corner; the weather name shows in the chip row and the Menu lists every token. The token mix is provisional until the real tables are pasted in.',
      tries: [],
      links: [
        { label: 'Weather and road race', href: '#/heat-play?bots=3&start=1&weather=1&road=1', look: 'A weather chip beside Turn n/n, tags under corners (SLIP +1, NO COOL, FREE BOOST), and Menu > Modes in this race listing each token.' },
      ],
    }],
  },
  {
    decision: 390, hash: '869f4d6', date: '2026-11-17',
    subject: 'Heat: Garage quick start, the upgrade cards in play (effects, bots, screens)',
    changes: [{
      title: 'Upgrade cards',
      was: 'Every car had the same cards: 1 to 4, a 0, a 5, Heat and Stress.',
      what: 'With Modes > Garage > Quick start each car gets 3 upgrade cards in place of the 0, the 5 and the extra Heat: Heat costs, "+" flips, choice of Speed, corner limit changes, Cooldown, Calm, Salvage, Direct play, Accelerate, slipstream boost and Refresh. Bots play them.',
      tries: [],
      links: [
        { label: 'Garage race', href: '#/heat-play?bots=3&start=1&garage=quick&pool=all', look: 'Blue upgrade plates in the hand; the status line shows Heat cost and limit changes; react buttons appear for the cards that give them.' },
      ],
    }],
  },
  {
    decision: 386, hash: 'f9870d4', date: '2026-11-17',
    subject: 'Heat: the real lobby and race screens, bots on the host phone, the tile and emblem, confirmed corner limits',
    changes: [{
      title: 'Heat plays for real',
      was: 'Heat was hidden behind plain placeholder screens.',
      what: 'The lobby and the whole race (plan, react, slipstream, discard, spin-out stamp, lap banner, start lights, podium) run on the Autumn Touge look. Play it in a browser with no Firebase at /#/heat-play.',
      tries: [],
      links: [
        { label: 'Play a race', href: '#/heat-play?bots=3&start=1', look: 'Lock in a plan, then react as the cars move; bots drive the others.' },
        { label: 'Great Britain', href: '#/heat-play?bots=2&start=1&track=gb', look: 'Ginkgo Valley at dawn.' },
      ],
    }],
  },
  {
    decision: 385, hash: '5ba1a69', date: '2026-11-17',
    subject: 'Heat: the chosen look (Autumn Touge) drawn as a full set, with a design board, spec and motion page',
    changes: [{
      title: 'Every Heat screen, both tracks',
      was: 'Only the lobby, plan and resolve screens existed in the chosen look.',
      what: 'Start lights, menu and rules, lap banner, spin-out stamp, locked in, finished and watching, and the results podium, on USA and Great Britain. Board, spec and motion clips are in docs/design/heat-autumn-touge.',
      tries: [],
      links: [
        { label: 'Podium', href: '#/heat-designs?d=W&s=podium&track=usa', look: 'Plinths rise, cars pop up, leaves fall. Switch to Great Britain above.' },
        { label: 'Start lights', href: '#/heat-designs?d=W&s=lights&anim=1&track=gb', look: 'Five lamps light, go out together, GO!.' },
        { label: 'Spin out', href: '#/heat-designs?d=W&s=spin&track=usa', look: 'The SPUN OUT stamp lands with a shake.' },
      ],
    }],
  },
  {
    decision: 383, hash: '3b7646b', date: '2026-11-16',
    subject: 'The Helper: War of Light news since the rework, an "I’ve played" button, deeper Tend tips',
    changes: [{
      title: 'A veteran gets everything that changed',
      was: 'War of Light had two news items and dropped two tips; Tend’s tips were one short line each.',
      what: 'The first-game offer has an "I’ve played" button; it shows the nine changes since the Dredge rework in a list that scrolls with OK and Show me pinned. Keyword tips fire from the cards in your hand and pile. Tend has fifteen tips of three or four lines.',
      tries: [],
      links: [
        { label: 'War of Light: the offer', href: '#/dc-lab?shot&helper&s=wl-pile', look: 'Three buttons: I’ve played, No thanks, Show me. Tap I’ve played for the list.' },
        { label: 'Tend: the depot tip', href: '#/tend-lab?valley&helper=tip&stop=depot', look: 'A longer tip that leaves its target visible. Check 375 × 667.' },
      ],
    }],
  },
  {
    decision: 382, hash: 'f324cb0', date: '2026-11-16',
    subject: "The Helper: first-game tips and what's new on Tend, DC and War of Light",
    changes: [{
      title: 'Tips for a first game, news for a returning player',
      was: 'A new player got no pointers in a real game, and nobody was told what had changed.',
      what: 'A fresh phone is offered help, then shown one tip at a time over the real screen; a phone that has played before gets a What’s new card. Menu rows Tips on/off and Show tips again. Tend’s create screen also lost its room-code field.',
      tries: [],
      links: [
        { label: 'Tend: the offer', href: '#/tend-lab?valley&helper=offer', look: 'A card offering help. Check 375 × 667.' },
        { label: 'Tend: a tip', href: '#/tend-lab?valley&helper=tip', look: 'A tip pointing at part of the board; the screen under it still takes taps.' },
        { label: 'DC', href: '#/dc-lab?shot&helper', look: 'Add &s=<situation>. Open the menu for the Tips rows.' },
      ],
    }],
  },
  {
    decision: 380, hash: '1287a1e', date: '2026-11-16',
    subject: 'Tend: the Valley Road is the live look',
    changes: [{
      title: 'Tend moves into the valley',
      was: 'Tend played on the farm ledger: a dark green table with three tabs of printed sheets (Field, Ledger, Cargo), and a ledger-style lobby.',
      what: 'The whole game now sits in a painted sunset valley. The road under it has six stops (Woods, Farm, Pond, Mines, Shop, Depot); tap one to travel and its board shows below, with what you hold in a hand row. The farm fits the width, fish and creatures have their own drawings, Orders are at the Depot, and the bar swaps Finish round for Energy +1 and Done while a task runs. Season scoring shows once per season, even after a reload. Creating a Tend room opens its own valley screen, the waiting room shows each player in their colour, and Tend’s titles use Bricolage Grotesque.',
      tries: [],
      links: [
        { label: 'Create or join', href: '#/tend-lab?create', look: 'The valley drawn big with "Tend" over it, then Your name, Start a room and a room code field with Join (lights up at six letters). Check 375 × 667, 390 × 844 and 430 × 932.' },
        { label: 'Waiting room', href: '#/tend-lab', look: 'Open Lab and try 1 to 6 seats, Guest and Away. Each seat has its colour disc; the Advanced tasks switch and Start the season sit under them.' },
        { label: 'The round', href: '#/tend-lab?valley', look: 'Tap the stops on the road and watch the valley slide. At the Farm, the belt and the whole farm fit the width; start a task from Tasks and see the bar change to Energy +1 and Done.' },
        { label: 'Season scoring', href: '#/tend-lab?valley&phase=season', look: 'The season marks, the objectives with their points and your season total in the new type.' },
      ],
    }],
  },
  {
    decision: 371, hash: '160f1ba', date: '2026-11-15',
    subject: 'Tend: neighbor gifting and card choice',
    changes: [{
      title: 'Give cards to your neighbors, and choose the ones you keep',
      was: 'Neighbor cards were dealt at the start and could not be given away, drawn or swapped.',
      what: 'Each round opens on a neighbor phase before the task picker. Round 1: draw 2 cards and keep 1 for each track. Later rounds: take the gifts your neighbors left you, refill any empty place (draw 2, keep 1), or swap a held card for a new one. A Cards button on the sheets gives a held card to the left or right neighbor and crosses that track at once. A last neighbor phase after round 12 lets you take final gifts before the host scores the game.',
      tries: [],
      links: [{ label: 'Neighbor phase', href: '#/tend-lab?ledger', look: 'Open the lab panel and tap Neighbor r1, then Neighbor gifts. Draw 2 and keep 1, open Cards and give one away, then take a gift. Check 375 × 667, 390 × 844 and 430 × 932.' }],
    }],
  },
  {
    decision: 370, hash: 'dda1364', date: '2026-11-15',
    subject: 'Tend: choosing your tasks',
    changes: [{
      title: 'Choose two of the five task cards',
      was: 'The round started with no task choice, so the sheet never showed which tasks you had.',
      what: 'Each round opens on the five face-up cards. Each card shows its actions, its condition (ticked or open for your sheet) and its rewards. Choose two and tap Take these two. A Tasks button beside Undo shows your two cards again.',
      tries: [],
      links: [{ label: 'Choose tasks', href: '#/tend-lab?ledger', look: 'Open the lab panel and tap Choose tasks (a round-4 table, so conditional cards show). Pick two, tap Take these two, then tap Tasks beside Undo. Check 375 × 667, 390 × 844 and 430 × 932.' }],
    }],
  },
  {
    decision: 369, hash: 'b7ec23a', date: '2026-11-15',
    subject: 'Tend: the cargo tab',
    changes: [{
      title: 'Place goods in the cargo',
      was: 'The cargo sheet was in the engine but not on screen, so goods could not be placed.',
      what: 'A third tab, Cargo, shows the manifest and the three stalls. Pick a good, tap a box, turn through the legal placements and Place it. Each row’s free task ticks once paid. A Place a good picker covers goods from tasks the app does not track, and the Ledger now lists the special projects and badges.',
      tries: [],
      links: [{ label: 'The cargo tab', href: '#/tend-lab?ledger', look: 'Tap the Cargo tab. Pick a good, tap a box, press Rotate, then Place. Check 375 × 667, 390 × 844 and 430 × 932.' }],
    }],
  },
  {
    decision: 368, hash: 'dee73be', date: '2026-11-15',
    subject: 'Tend: the farm sheet play screen',
    changes: [{
      title: 'Play the farm sheet',
      was: 'After Start the season, Tend showed only the round number.',
      what: 'The farm sheet: a Field tab to till, fence, plant, water, grow and place animals, and a Ledger tab with the tracks, cost areas and energy. Gained goods wait in an In hand tray. Undo keeps 40 steps, and Finish round and the host’s Next round are in the header.',
      tries: [],
      links: [{ label: 'The farm sheet', href: '#/tend-lab?ledger', look: 'Try Mid-game, Fresh and Round done. Tap a tool, then the field; switch to Ledger and cross a cost box; open a good in the tray. Check 375 × 667, 390 × 844 and 430 × 932.' }],
    }],
  },
  {
    decision: 367, hash: '0a81549', date: '2026-11-15',
    subject: 'Tend: on the More games shelf, with its own theme, a lobby and a lab',
    changes: [{
      title: 'Tend has a Home entry and a lobby',
      was: 'Tend had rules and a room engine but no way to open it.',
      what: 'A Tend card on the More games shelf makes a room (solo test mode works, 1 to 6 players). The lobby is the farm ledger: the room code in ruled boxes, six plots as seats, an Advanced tasks switch and a Start the season button. After starting, a placeholder shows the round until the sheets are built.',
      tries: [],
      links: [{ label: 'The Tend lab', href: '#/tend-lab', look: 'Pick 1 to 6 players, host or guest, and away. Check the six plots, the code boxes and the Start the season button at 375 × 667, 390 × 844 and 430 × 932.' }],
    }],
  },
  {
    decision: 360, hash: '6aa9997', date: '2026-11-15',
    subject: 'DC: each Attack has an id so news follows what it leaves behind; a borrowed card played says YOUR CARD PLAYED!; take-backs say where the card came from',
    changes: [
      {
        title: 'News tied to its own Attack',
        was: 'With two Attacks open at once, one could be judged by the other’s moves: a late discard might be named after the wrong attacker, NOT A SCRATCH! could show wrongly, and the second Attack could be under-shown.',
        what: 'Each Attack now has an id, and what it leaves behind (queued steps, a choice waiting on you) carries it. Each hit remembers whether a card of yours moved during its own Attack. The news names the right attacker and waits while that Attack still has something to run.',
        tries: [
          { label: 'Nothing moved', lab: 'dc', entry: 'untouched', look: 'One Attack that did nothing: NOT A SCRATCH! once. (Two Attacks open at once has no lab situation; the tests cover it.)' },
          { label: 'Something moved', lab: 'dc', entry: 'hit-topcard', look: 'One Attack that did something: the news, no NOT A SCRATCH!.' },
        ],
      },
      {
        title: 'A borrowed card played',
        was: 'When Sam played the top card of your deck (X-Ray Vision, Deadman), the news said nothing came of it. A take-back from play also read as from your discard pile.',
        what: 'New news: YOUR CARD PLAYED! (blue, tag ▶ PLAYED) with a line that the card is back on top of your deck (Deadman: when the turn ends). A card only shown, not played, gives no news. Take-backs now say where the card really came from.',
        tries: [
          { label: 'X-Ray Vision', lab: 'dc', entry: 'news-borrowed', look: 'Sam plays your top card: YOUR CARD PLAYED!, “Sam played your Kick, the top card of your deck.” and that it is back on top of your deck.' },
        ],
      },
    ],
  },
  {
    decision: 359, hash: '1f3c5ad', date: '2026-11-14',
    subject: 'DC: two Attacks landing together are each judged on their own cards; Polymorph has a lab scenario',
    changes: [
      {
        title: 'Two Attacks in one update',
        was: 'If two Attacks landed in one update, the second could skip its NOT A SCRATCH! or news, because the phone only compared against its last look.',
        what: 'Each hit is logged with a signature of your cards at that moment, so each Attack is judged against its own before and after. The log still decides first; the signature catches changes it didn’t record. Old rooms fall back to the last look.',
        tries: [
          { label: 'Polymorph’s take-back', lab: 'jld', entry: 'jld-polymorph', look: 'Sam plays Polymorph: BACK IN YOUR HAND! for the card taken back; the discard you chose yourself is not news.' },
        ],
      },
    ],
  },
  {
    decision: 357, hash: '3fe9091', date: '2026-11-14',
    subject: 'DC: a banner for your own turn’s effects, news for reveal-only Attacks and moves that had none, a blocked Joker no longer passes',
    changes: [
      {
        title: 'A small pill on your own turn',
        was: 'Taking a card back, resurrecting, Madness or Dredge on your own turn said nothing beyond the card moving.',
        what: 'A small pill (32 px: gold dot, headline, card name) pops in just above the bottom bar for about 2.2 s (tap to close). One at a time, never over a choice or another screen. Only dredge, back in hand, cycle, under deck, unseal, shuffle in, tax and gift get one; Madness, Resurrect, discards and the like rely on the card motion.',
        tries: [
          { label: 'Robin takes a card back', lab: 'dc', entry: 'own-banner-retrieve', look: 'Play Robin: a BACK IN YOUR HAND! pill pops in above the bottom bar once the card moves; the top bar stays clear.' },
          { label: 'Resurrect', lab: 'dc', entry: 'wl-crypt', look: 'Resurrect from the Crypt: no pill, the card’s motion says it.' },
          { label: 'The Unburied', lab: 'dc', entry: 'bn-unburied', look: 'TAKE › on the discard pile: a BACK IN YOUR HAND! pill (not a Dredge).' },
          { label: 'Madness', lab: 'dc', entry: 'wl-mill-madness', look: 'The MADNESS! slam is all there is: no pill.' },
          { label: 'Dredge', lab: 'dc', entry: 'wl-dredge', look: 'Answer the Dredge: a small YOU DREDGED! pill.' },
        ],
      },
      {
        title: 'An Attack that only showed your cards',
        was: 'If an Attack only turned over your card or looked at your hand, you got neither NOT A SCRATCH! nor news.',
        what: 'CARD SHOWN! (a deck card) or YOU REVEALED! (from your hand), tagged ■ SHOWN, once per Attack.',
        tries: [
          { label: 'Hand shown only', lab: 'dc', entry: 'revealed-hand-only', look: 'TAKE IT: YOU REVEALED! after the shown hand.' },
          { label: 'Deck card shown only', lab: 'jld', entry: 'jld-shown-only', look: 'CARD SHOWN! after the shown top card.' },
        ],
      },
      {
        title: 'Moves with no line now have one',
        was: 'Doctor Mist, Lord Satanus, Doctor Destiny and others moved your cards and said nothing.',
        what: 'UNDER YOUR DECK!, SEALED CARD LOST! and SHUFFLED IN!, with tags ■ UNDER DECK, ✕ LOST, ↻ SHUFFLED IN.',
        tries: [
          { label: 'Under your deck', lab: 'jld', entry: 'jld-under-deck', look: 'The news says your card went under your deck.' },
          { label: 'Sealed card lost', lab: 'jld', entry: 'jld-sealed-lost', look: 'Lord Satanus: SEALED CARD LOST!.' },
          { label: 'Shuffled in', lab: 'jld', entry: 'jld-shuffled-in', look: 'Doctor Destiny: SHUFFLED IN!.' },
        ],
      },
      {
        title: 'A blocked Joker passes nothing',
        was: 'A player who blocked The Joker’s First Appearance still passed a card.',
        what: 'They neither pass nor receive; the card goes to the first hit player on their left.',
        tries: [{ label: 'You block it', lab: 'dc', entry: 'joker-blocked', look: 'BLOCK it: no card is passed to you or by you.' }],
      },
    ],
  },
  {
    decision: 356, hash: 'c6d957d', date: '2026-11-14',
    subject: 'DC: Volthoom’s First Appearance has news, Possession no longer shows a false NOT A SCRATCH!, names no longer clipped',
    changes: [
      {
        title: 'COMMANDER COSTS MORE!',
        was: 'Volthoom’s First Appearance raised every commander’s cost and showed you nothing.',
        what: 'The news says COMMANDER COSTS MORE!, tags it ▲ COSTS 2 MORE and says what calling your commander costs now.',
        tries: [{ label: 'Volthoom appears', lab: 'dc', entry: 'wl-volthoom', look: 'TAKE IT: the news names your commander and its new cost, for the rest of the game.' }],
      },
      {
        title: 'Names and chips no longer clipped',
        was: 'READ covered card names in the Crypt picker and Surveil, long names were cut on mini cards, Knock rows ran off at 375, the discard picker’s back chip sat on the card.',
        what: 'READ sits over the art, names shrink until the longest word fits, Knock rows wrap under 400 wide, the back chip clears the card, overlays reach the top edge.',
        tries: [
          { label: 'Crypt picker', lab: 'dc', entry: 'bn-crypts-scroll', look: 'Names are whole beside READ.' },
          { label: 'Shown hands', lab: 'dc', entry: 'sinestro-fa', look: 'VULNERABILITY fits on every mini card.' },
          { label: 'Knock sheet', lab: 'dc', entry: 'wl-knock', look: 'At 375 the rows wrap.' },
          { label: 'Surveil', lab: 'dc', entry: 'bn-surveil-screen', look: 'Names are whole beside READ.' },
        ],
      },
    ],
  },
  {
    decision: 355, hash: '7b11d70', date: '2026-11-14',
    subject: 'DC: NOT A SCRATCH! once per attack with a reason, the news names what happened, every overlay fills the phone, card motion fixes',
    changes: [
      {
        title: 'NOT A SCRATCH! once, and says why',
        was: 'It could show more than once for one attack and gave no real reason.',
        what: 'Once per attack: IT WAS MEANT TO · the Attack’s text, then the reason (blocked by Defense, no cards in hand, empty deck, cost 0).',
        tries: [
          { label: 'Blocked by a Defense', lab: 'dc', entry: 'attack-block', look: 'BLOCK it: one NOT A SCRATCH!, with what Bane was meant to do and your Lasso as the reason.' },
          { label: 'Nothing in your hand', lab: 'dc', entry: 'untouched', look: 'TAKE IT: NOT A SCRATCH!, the reason is no cards in your hand to discard.' },
          { label: 'Nothing in your deck', lab: 'dc', entry: 'untouched-deck', look: 'TAKE IT: the reason is your deck had no card for it to take.' },
        ],
      },
      {
        title: 'An attack that hits names its effect',
        was: 'Every hit was YOU WERE HIT!.',
        what: 'The attack screen goes into a headline for the effect.',
        tries: [
          { label: 'Forced to discard', lab: 'dc', entry: 'hit-discard', look: 'INCOMING!, TAKE IT, pick a card: no popup, since you chose it and saw it go. News is for what you did not choose or can not see (hit-topcard).' },
          { label: 'Top card discarded', lab: 'dc', entry: 'hit-topcard', look: 'INCOMING!, TAKE IT: TOP CARD DISCARDED! with the Punch.' },
          { label: 'Several effects at once', lab: 'dc', entry: 'happened', look: 'A discard and a Weakness together stay YOU WERE HIT!.' },
        ],
      },
      {
        title: 'Your own effects say so',
        was: 'Dredge said you were hit by your own card.',
        what: 'YOU DREDGED! and the other news of your own cards each have their own colour and source. They are said once your turn is over (a Dredge you answer at the end of it, or one a foe sets off); on your own turn you watch the card move, and a small pill says it only for some effects (decisions 357, 358).',
        tries: [
          { label: 'Dredge', lab: 'dc', entry: 'wl-dredge', look: 'End your turn and answer the Dredge: YOU DREDGED!, not a hit.' },
          { label: 'Resurrect', lab: 'dc', entry: 'wl-crypt', look: 'The Resurrect pick; the card lands on the table; no pill, the motion says it.' },
          { label: 'Back in your hand', lab: 'dc', entry: 'bn-unburied', look: 'Tap TAKE › on the discard pile; the card lands in your hand, with a small BACK IN YOUR HAND! pill.' },
          { label: 'Madness', lab: 'dc', entry: 'wl-mill-madness', look: 'Solomon Grundy mills Madness cards: the MADNESS! slam over the discard, and no pill.' },
        ],
      },
      {
        title: 'Overlays cover the whole phone',
        was: 'The player strip peeked above the news, NOT A SCRATCH!, shown cards and the knock sheet.',
        what: 'All of them are full screen.',
        tries: [
          { label: 'A choice', lab: 'dc', entry: 'choice-destroy', look: 'The pick screen covers everything.' },
          { label: 'The news sheet', lab: 'dc', entry: 'happened', look: 'No seats above the news.' },
          { label: 'Cards shown', lab: 'dc', entry: 'sinestro-fa', look: 'The shown hands fill the phone.' },
          { label: 'The knock sheet', lab: 'dc', entry: 'wl-knock', look: 'Fills the phone.' },
        ],
      },
      {
        title: 'Cards move cleanly',
        was: 'The Crypt picker had a line cutting a Crypt as the yard scrolled; a drawn card flipped twice, especially in Play All; Surveil’s cards slid in twice.',
        what: 'The ground strip shows only when the yard fits. A dealt card reads its place as it starts. Surveil measures against its own screen.',
        tries: [
          { label: 'Crypts that scroll', lab: 'dc', entry: 'bn-crypts-scroll', look: 'Scroll the yard: no line across a Crypt.' },
          { label: 'Draw two', lab: 'dc', entry: 'draw', look: 'Each card flips once.' },
          { label: 'Play All', lab: 'dc', entry: 'play-all', look: 'Tap PLAY ALL: the cards drawn on the way flip once.' },
          { label: 'Surveil', lab: 'dc', entry: 'bn-surveil-screen', look: 'Run: the top cards slide in once.' },
        ],
      },
    ],
  },
  {
    decision: 354, hash: 'f9cee32', date: '2026-11-14',
    subject: 'DC: the attack screen stops flashing, tabs scroll, the destroy bar fits at 375, Tithe is shown',
    changes: [
      {
        title: 'No flash on the attack screen',
        was: 'Tapping BLOCK or TAKE IT replayed INCOMING! and flashed empty red, then showed the bare table for a moment before NOT A SCRATCH!.',
        what: 'The attack leaves without replaying its entrance, comes in faster, and NOT A SCRATCH! or the news rise as it ends.',
        tries: [{ label: 'An attack that is blocked', lab: 'dc', entry: 'attack-block', look: 'Block it: no second INCOMING!, no red flash, no peek of the table before NOT A SCRATCH!.' }],
      },
      {
        title: 'Tabs scroll; narrow phones fit',
        was: 'Five tabs wrapped or were clipped; the destroy bar text was cut at 375 wide.',
        what: 'The tab bar scrolls sideways and keeps the open tab in view. The bar text is smaller under 390 wide.',
        tries: [{ label: 'YOUR CARDS in War of Light', lab: 'dc', entry: 'wl-vp', look: 'Open YOUR CARDS: all tabs reachable, the open one in view. At 375 wide the bottom bar text fits.' }],
      },
      {
        title: 'Tithe is easy to see',
        was: 'You had to add up your Crypt to know your Tithe.',
        what: 'TITHE N sits beside the CRYPT count, and the Crypt tab has a gold TITHE chip.',
        tries: [{ label: 'The pile rail', lab: 'dc', entry: 'wl-vp', look: 'TITHE N beside CRYPT; open YOUR CARDS and the Crypt tab for the gold chip.' }],
      },
    ],
  },
  {
    decision: 353, hash: 'def0358', date: '2026-11-14',
    subject: 'DC: War of Light Victory Point cards show, NOT A SCRATCH! checks your cards, the news says more, the recap goes by itself again',
    changes: [
      {
        title: 'Victory Point cards are seen',
        was: 'Bought Victory Points had no badge, tab, art or line at the end.',
        what: 'A gold star count on each seat’s disc, a VP tab in YOUR CARDS, the card’s own art, and ★ N VP bought on the end screen with a VP cards tab.',
        tries: [
          { label: 'Badges and tab', lab: 'dc', entry: 'wl-vp', look: 'Star counts on the discs (yours always, foes above 0); open YOUR CARDS and the VP tab.' },
          { label: 'End screen', lab: 'dc', entry: 'wl-vp-end', look: '★ N VP bought on each row; the VP cards tab in their cards.' },
        ],
      },
      {
        title: 'NOT A SCRATCH! only when nothing of yours moved',
        was: 'It showed when an attack moved your deck cards.',
        what: 'It checks your hand, deck, discard and score pile from before the hit. The news also covers cards taken from your discard or Crypt, and Madness discards.',
        tries: [{ label: 'An attack that is blocked', lab: 'dc', entry: 'attack-block', look: 'A blocked attack still says NOT A SCRATCH!; one that moved your cards shows in the news instead.' }],
      },
      {
        title: 'Recap goes by itself; Black Lantern flip fades',
        was: 'The recap waited for OK; the flip popped and could clash with shown cards.',
        what: 'The recap leaves after 7 s with a gold line. The flip fades out, waits for shown cards, and the news waits for it.',
        tries: [{ label: 'Cards shown', lab: 'dc', entry: 'sinestro-fa', look: 'Shown cards wait for OK; the recap after them drains and goes.' }],
      },
    ],
  },
  {
    decision: 352, hash: 'fe4da33', date: '2026-11-14',
    subject: 'DC: overlays rise and fade one at a time, cards shown and the recap wait for OK, and every set turns its screens',
    changes: [{
      title: 'Overlays come and go smoothly, and wait for you',
      was: 'NOT A SCRATCH!, the news, cards shown and the recap popped in and out, could stack, and the shown cards and recap went away by themselves. Pick screens only slid in on Justice League Dark. Shown cards could flash over a Super-Villain reveal.',
      what: 'Each overlay rises and fades in and leaves through a fading copy. One at a time: shown cards, NOT A SCRATCH!, news, recap. Shown cards and the recap stay until OK (no draining line). Choice and pick screens slide over the table and turn away in every set.',
      tries: [
        { label: 'Attack avoided', lab: 'dc', entry: 'attack-block', look: 'NOT A SCRATCH! rises in; tap through it and the table fades back. Still to fix: a short peek of the table before it.' },
        { label: 'Cards shown', lab: 'dc', entry: 'sinestro-fa', look: 'The shown hands come first and stay until you press OK; nothing drains. Then the next overlay rises in.' },
        { label: 'A pick screen', lab: 'dc', entry: 'choice-discard', look: 'The pick screen slides in over the table; confirm and it turns away.' },
      ],
    }],
  },
  {
    decision: 342, hash: '76fe51a', date: '2026-11-14',
    subject: 'Wingspan Pocket: the Pokémon-themed engine-building game is playable (Field Pokédex look, 106 cards, solo test 2 to 5)',
    changes: [{
      title: 'Wingspan Pocket, the whole game',
      was: 'Only the card data existed; the game was a placeholder on More games.',
      what: 'A full game: lobby, the table (Party, Day Care, Bag, Tall Grass), the three Nest actions, Moves and Abilities, goals, end and score. Its own dark teal look and item marks, sprites by dex number with a text fallback.',
      tries: [],
      links: [
        { label: 'All 106 cards', href: '#/wingspan-lab', look: 'Cards at mini, row and full size, art on and off. Check long names and powers fit, and that art off falls back to text.' },
        { label: 'Table: play', href: '#/wingspan-table/play', look: 'A local 3-seat table in play. Try each Nest action, a Move and an Ability, and the seat strip at 375 × 667.' },
        { label: 'Table: advanced', href: '#/wingspan-table/adv', look: 'Advanced setup with two goals on the display: pick the starting Pokémon and read the goals.' },
        { label: 'Table: end', href: '#/wingspan-table/end', look: 'The end screen: score breakdown, ranking and the tie-break.' },
      ],
    }],
  },
  {
    decision: 339, hash: 'e32152e', date: '2026-11-13',
    subject: 'DC: play against bots, or add bots to fill the table (the host adds them in the lobby)',
    changes: [{
      title: 'Bot seats in the DC lobby',
      was: 'Every DC seat needed a person.',
      what: 'The host sees + ADD BOT on open seats, a chip that cycles Easy, Medium and Hard, and ✕ to remove. The host’s phone plays the bots’ turns.',
      tries: [],
      links: [{ label: 'DC lobby', href: '#/', look: 'Make a DC room, tap + ADD BOT, tap the level chip to cycle Easy, Medium, Hard; ✕ removes it. Start with a bot and watch it take its turn, about half a second a move.' }],
    }],
  },
  {
    decision: 338, hash: 'b26816c', date: '2026-11-13',
    subject: 'Watching a Duel for Middle-earth game shows the real table: the chapter, both sides’ cards, the road and the map (needs the rules deployed)',
    changes: [{
      title: 'The real Middle-earth table for a watcher',
      was: 'A watcher of a Middle-earth game saw only seat rows and a log.',
      what: 'The watcher sees the game’s own table, bars, road, map, everything played and Landmarks, following whoever is to move. “See <name>” looks from the other side; “Follow turn” returns. Face-down cards stay backs.',
      tries: [],
      links: [{ label: 'Watch a Middle-earth game', href: '#/app-lab', look: 'Watch a started game from a second phone: the table follows the mover, face-down cards show backs, See <name> flips sides, Follow turn comes back. Check at 375 × 667 that the menu is not clipped.' }],
    }],
  },
  {
    decision: 328, hash: 'f94feef', date: '2026-11-13',
    subject: 'Watching a game: a watcher’s screen for every game, Watch in Join and Open rooms, the eye chip and the host’s switch (needs the rules deployed)',
    changes: [
      {
        title: 'Watching a started game',
        was: 'Once a game started, nobody outside it could see anything, and Open rooms dropped a room the moment it began.',
        what: 'Join offers “Watch the game” for a started room; Open rooms keeps it as an “In play” ticket with a Watch button. The watcher’s screen shows who is at the table, whose turn it is, the score and what happened, and never a hidden role or hand. Up to 8 watch at once.',
        tries: [],
        links: [
          { label: 'The watcher’s screen', href: '#/app-lab', look: 'App lab, “Watching a game”: pick a game and a moment (playing, over). Seat rows, the log, and Stop watching at the foot. Roles show only once the game is over.' },
          { label: 'Open rooms with games in play', href: '#/app-lab', look: 'Same section: tickets reading “In play · X’s room” with an eye and Watch, and “N playing”.' },
          { label: 'No table to watch', href: '#/app-lab', look: 'Same section: connecting, waiting, watching turned off, room gone, full and error each get a plain card.' },
        ],
      },
      {
        title: 'The eye chip and the host’s switch',
        was: 'Players could not tell anyone was watching, and the host had no way to stop it.',
        what: 'Over any started game, top right, players see “N watching” while someone watches. The host always has the chip; its sheet turns watching on or off.',
        tries: [],
        links: [
          { label: 'The chip and sheet', href: '#/app-lab', look: 'App lab, “Someone is watching”: the chip with watchers, the host’s quiet eye with none, the struck eye when off, and the sheet with its switch.' },
        ],
      },
    ],
  },
  {
    decision: 326, hash: '9e348f0', date: '2026-11-13', subject: 'The app grows up: sign-in and locked rules, game records, the You sheet, the recap, the reconnect bar, lazy games, the DC simulator (#320 to #326)',
    changes: [
      {
        title: 'The You sheet',
        was: 'Clocktower had a stats sheet buried under Development tools; every other game left no trace, and nobody could see their own record.',
        what: 'A round You button at the top-right of Home opens your name, a line per game (games, wins, rate after 5), your 15 latest games, Clocktower in depth, and for a developer everyone’s games. Each player sees only their own history.',
        tries: [],
        links: [
          { label: 'With games', href: '#/app-lab', look: 'The App lab’s “The You sheet”, With games: Clocktower 3, Skull 3, Duel 2 and so on, each with its win rate or “rate after 5”, then recent games newest first. Clocktower in depth is a button at the bottom.' },
          { label: 'New player and error looks', href: '#/app-lab', look: 'Same section: New player shows “No games yet”; Couldn’t load shows the error with Try again; Loading shows Loading.' },
          { label: 'Developer view', href: '#/app-lab', look: 'Same section, Developer (everyone): an extra button opens everyone’s games, counted once per game, with the latest across everyone. A normal player never gets that button.' },
        ],
      },
      {
        title: 'The recap after a game',
        was: 'The end screens showed the result and nothing about your running record.',
        what: 'Once your phone has saved the game’s record, a card at the top says what was saved and your record for that game. It shows nothing if the save was refused.',
        tries: [],
        links: [{ label: 'Recap card', href: '#/app-lab', look: 'App lab › The recap after a game: You won, You lost, A draw and No winner (Two Rooms). The card shows for 4.5 s at the very top, then goes.' }],
      },
      {
        title: 'The reconnect bar',
        was: 'A phone that lost its connection said nothing; it just stopped updating.',
        what: 'After 3 s offline a bar under the top strip says “Connection lost. Reconnecting…”; when the link returns it says “Reconnected” for 2.5 s. A shorter blip is silent.',
        tries: [],
        links: [{ label: 'Connection bar', href: '#/app-lab', look: 'App lab › Connection: Connection lost, then Reconnected. It sits under where the top strip is and never over the action tray. For the real thing, create a Skull room and put the phone in aeroplane mode for a few seconds.' }],
      },
      {
        title: 'Errors and loading',
        was: 'A crash in a game’s screens left a blank page.',
        what: 'Each game’s screens load on demand, with a Loading look while they download and a “Something broke / Reload” screen if one fails.',
        tries: [],
        links: [{ label: 'Error and loading looks', href: '#/app-lab', look: 'App lab › Errors and loading: Something broke, and Loading a game.' }],
      },
      {
        title: 'The DC simulator',
        was: 'No way to see how the DC sets play out without playing them.',
        what: 'Bots (random, greedy, heuristic) play whole seeded games of the base set and War of Light; it reports rates by seat, hero and card and flags outliers only when both smart bots agree. Greedy buys the Super-Villain whenever it can, so War of Light games end. It never changes a card.',
        tries: [],
        links: [{ label: 'Run the simulator here', href: '#/app-lab', look: 'App lab › DC simulator: pick base or wol, greedy, 30 games, Run. Games end on Super-Villains; see wins by seat and hero. The full 1000-game two-policy run is npm run sim -- --report.' }],
      },
    ],
  },
  {
    decision: 310, hash: 'd926141', date: '2026-11-11', subject: 'War of Light: the whole-set rework built: Devour, Resurrect, Dredge, Tithe, Black Lantern cards with Evolve (#310)',
    changes: [
      {
        title: 'Devour and Resurrect, in Fallen’s and Reborn’s place',
        was: 'Red’s cards wanted to be destroyed (Fallen) and White’s to come back from your own Crypt (Reborn): two colours that needed each other to do anything.',
        what: 'Devour N: you may destroy a card from your hand or discard pile; if it cost N or more, the effect happens. Resurrect N: you may put a card costing N or less from any player’s Crypt into your hand; a foe’s goes back to their Crypt at the end of your turn. Resurrect asks in the Crypt yard, every player’s Crypt on one screen, with TAKE NOTHING.',
        tries: [
          { label: 'Devour into Resurrect', lab: 'dc', entry: 'wl-crypt', look: 'Blood Rage: DEVOUR, hand or pile. It eats Bleez (cost 4): 4 Power. White Light opens the Crypts: Jason Todd can be taken, Bleez is greyed (costs 4). Then Relic.' },
          { label: 'The tags', lab: 'dc', entry: 'wl-tags', look: 'DEVOUR 1 on Dex-Starr, RESURRECT 2 on Jason Todd, DREDGE 2 and a gold ✓ TITHE 8 on Skallox. Tap a card: its reminder lines.' },
        ],
      },
      {
        title: 'Black Lantern cards and Evolve',
        was: 'Six heroes flipped into your hand when destroyed, and came back from the Crypt as the hero again.',
        what: 'Three cards in every colour have a Black Lantern side. The front, destroyed, flips into your discard pile. The Black Lantern side, destroyed, goes to your Crypt with an Evolve counter (up to 5); Resurrect brings it back still Black Lantern, EVOLVE N on its face, and its text counts them.',
        tries: [{ label: 'Dies twice', lab: 'dc', entry: 'wl-evolve', look: 'Hawk eats Firestorm: BLACK LANTERN!, TO YOUR DISCARD PILE (tap it). Ice eats that side from the pile: Crypt 1. Brightest Day: the yard, Black Lantern Firestorm in yours, Razer in Sam’s. It comes back and plays for 3: 11 Power. Read it on the table: EVOLVE 1.' }],
      },
      {
        title: 'Dredge and Tithe',
        was: 'Nothing got the first cards into a Crypt but an outlet in your hand, and nothing counted what was in it but Light of Life.',
        what: 'Dredge N: before any draw you’re asked; a Dredge card in your pile may come back in a drawn card’s place, and the top N cards of your deck are destroyed into your Crypt. Asked before the five at the end of your turn too. Tithe N: if your Crypt’s cards cost N or more in all, this also happens.',
        tries: [{ label: 'Dredge', lab: 'dc', entry: 'wl-dredge', look: 'Soranik’s draw: DREDGE · BACK TO YOUR HAND, Skallox from your pile; Crypt 2. Then press END TURN yourself (RACK first): asked again, 0 OF 2, Veon and Skallox; Dredge none draws five.' }],
      },
      {
        title: 'Commanders and cards retuned',
        was: 'Psycho-Pirate paid three ways by card type; Mera, Kyle and Aquaman each ran an engine of their own.',
        what: 'Psycho-Pirate +1 for the first two discards; Mera makes Devour need 2 less; Kyle pays each Resurrect; Aquaman’s Tide counts two more; The Entity’s Champion Resurrects 3. The review’s nerfs and buffs are in, and no card is worth VP by a count any more. The full list is This patch in the set’s artifact.',
        tries: [{ label: 'Calling one', lab: 'dc', entry: 'wl-commander', look: 'Psycho-Pirate called for 3; Kryb discards Despotellis: its Madness, and +1 from Psycho-Pirate.' }],
        links: [{ label: 'The whole set', href: 'https://claude.ai/artifact/3sARj9cqDHgmgw53kNXPvG', look: 'This patch, at the top: every change. Every card: filter Devour, Resurrect, Dredge or Tithe.' }],
      },
    ],
  },
  {
    decision: 308, hash: '87ac3f9', date: '2026-11-10', subject: 'War of Light: Victory Points for 3 Power, two Line-Up cards out a turn, two of a colour at most (#308)',
    changes: [
      {
        title: 'Buy Victory Points',
        was: 'Spare Power bought a Lantern Charge (+2 Power, Surveil 1), a card you might not want in your deck.',
        what: 'The Kick tile is 1 VP: 3 Power each, as many as you like. Bought, it goes in front of you, never into your deck, and counts 1 VP at the end. The BOUGHT strip says VICTORY POINT.',
        tries: [{ label: 'Rack', lab: 'dc', entry: 'wl-lineup', look: 'The tile under the Line-Up: 1 VP · BUY · Not in deck · 60 left. Tap BUY: 6 Power becomes 3, 59 left, BOUGHT says VICTORY POINT.' }],
      },
      {
        title: 'Two cards out every turn, two of a colour at most',
        was: 'One card left the Line-Up a turn, and three or four of one colour could sit in it.',
        what: 'At the end of every turn the two cards there longest go to the bottom of the main deck; both wear NEXT OUT. A refill never brings in a third card of one colour: it goes to the bottom and the next comes in.',
        tries: [{ label: 'Rack', lab: 'dc', entry: 'wl-lineup', look: 'Scarecrow and Saint Walker each wear NEXT OUT ↓; the line over the rows names both. END TURN: both go, two new come in, no colour three times.' }],
      },
    ],
  },
  {
    decision: 306, hash: '984f2eb', date: '2026-11-10', subject: 'War of Light, second playtest: Undying, Madness off the deck, cycle the Line-Up, gentler Attacks, more Defenses, TOP CARD! steady (#305, #306)',
    changes: [
      {
        title: 'Undying',
        was: 'Black’s Rise cost a card from your hand to play a card from your pile, and then the card was destroyed: paying twice for one card.',
        what: 'Black is the Rework tab’s “your pile is your hand”: once each turn you may play one card with Undying from your discard pile, free, as if it were in your hand. It stays played and goes back to the pile at the end of the turn, ready again. Kid Eternity and Scythe of Nekron give a second, Necromancy and Black Hand no limit; Hawkman pays +2 for the first, The Lazarus Pit +1 for each.',
        tries: [
          { label: 'Madness into Undying', lab: 'dc', entry: 'wl-pile', look: 'Scar comes out of your pile with UNDYING! and stays on the table; Talia then gives 4. Open the pile: UNDYING · 1, played this turn.' },
          { label: 'A foe’s Undying', lab: 'dc', entry: 'wl-into-crypt', look: 'Sam plays Scar from his pile: UNDYING! on the table, and the news says so.' },
        ],
      },
      {
        title: 'Madness off the top of your deck',
        was: 'Madness went off only when the card was discarded from your hand; milled or surveiled away, it did nothing.',
        what: 'On your own turn it goes off from your deck too, the same effect. Never on a foe’s turn: their Attacks that mill you give you nothing.',
        tries: [{ label: 'Grundy mills two Madness cards', lab: 'dc', entry: 'wl-mill-madness', look: 'Grundy mills Fear Gas and Despotellis: both Madness go off (7 Power and a card). Then the pile: UNDYING · 2, PLAY on each.' }],
      },
      // #305, the same commit
      {
        title: 'Cycle the Line-Up',
        was: 'The Line-Up moved on by one card a turn; you saw few cards a game.',
        what: 'On the rack, once each turn: ↻ Cycle the Line-Up for 1 Power. All five go to the bottom of the main deck (CYCLED on each), five new come in; then it says cycled this turn ✓.',
        tries: [{ label: 'Rack', lab: 'dc', entry: 'wl-lineup', look: 'The gold ↻ Cycle the Line-Up bar over the rows; tap it: five fly to the main deck, five new, 5 Power left, the bar says cycled ✓.' }],
      },
      {
        title: 'TOP CARD! stays until it’s done',
        was: 'An Attack turning over your top card flipped between TOP CARD! and the news of what happened to you, again and again.',
        what: 'Once TOP CARDS! is up it stays (3.5 s or a tap); the news waits for it.',
        tries: [{ label: 'Zilius Zox', lab: 'dc', entry: 'wl-zox', look: 'TAKE IT: TOP CARDS! once, steady; then YOU WERE HIT!.' }],
      },
      {
        title: 'Gentler Attacks, more Defenses',
        was: 'Most Attacks made you discard at random or destroyed your Ongoing cards; six Defenses in 200 cards.',
        what: 'Those Attacks now give a Weakness, put a card from your hand back on top of your deck (you pick), or put a starter on top. Sixteen Defenses. TAKE IT says what the hit costs.',
        tries: [
          { label: 'Warth’s Staff', lab: 'dc', entry: 'wl-topdeck', look: 'INCOMING!: Trickster offered as a Defense, TAKE IT · A CARD BACK ON YOUR DECK; take it and pick a card.' },
          { label: 'Knock out', lab: 'dc', entry: 'wl-knock', look: 'Now from The Spectre: the knock-out sheet as before.' },
        ],
      },
    ],
  },
  {
    decision: 303, hash: '886b69f', date: '2026-11-08',
    subject: 'Playtest fixes, batch 2',
    changes: [
      {
        title: 'The strip, vote kick, In play',
        was: 'Your hero’s name appeared at the right only on your turn; the host could Skip; your Ongoing cards were hidden off-turn.',
        what: 'The same strip every turn with your hero in the YOU pill; tap a player: VOTE TO KICK; Your cards › IN PLAY.',
        tries: [{ label: 'Commander', lab: 'dc', entry: 'wl-commander', look: 'Your hero in the YOU pill; tap Sam: VOTE TO KICK SAM · 0 of 2.' }],
      },
      {
        title: 'Aimed Attacks, Corps colours',
        was: 'Atrocitus put every foe through INCOMING!; cards were cream with a coloured bar.',
        what: 'Pick the card first, then only its owner is attacked; each card takes its Corps colour.',
        tries: [
          { label: 'Knock out', lab: 'dc', entry: 'wl-knock', look: 'The sheet comes before anyone is attacked.' },
          { label: 'Colours', lab: 'dc', entry: 'wl-tags', look: 'The whole card takes its Corps: yellow cards yellow, red red, the text box too.' },
        ],
      },
      {
        title: 'Your cards › In play',
        was: 'Off your turn there was no way to see your Ongoing cards, Locations or commander.',
        what: 'Your cards has an IN PLAY tab on any turn.',
        tries: [{ label: 'In play', lab: 'dc', entry: 'wl-bars', look: 'Tap YOU › Your cards: IN PLAY lists Book of Parallax, Blood Altar, Qward, Odym.' }],
      },
      {
        title: 'YOU WERE HIT!',
        was: 'With nothing above it the sheet ran under the phone’s top, and it covered the table until OK.',
        what: 'It clears the top; ← Look at the table puts it away, and a red ▶ WHAT HAPPENED TO YOU pill brings it back.',
        tries: [{ label: 'Hit', lab: 'dc', entry: 'happened', look: 'TAKE IT; once TOP CARDS! goes, tap ← Look at the table: the table, with the red pill over it; tap the pill: the sheet again.' }],
      },
      {
        title: 'Zilius Zox, Into the Crypt',
        was: 'Zox’s top cards came one screen per player, over the attack; a card gone into a Crypt said Sealed.',
        what: 'All the top cards on one screen, after the attack; the turn sheet says Into the Crypt.',
        tries: [
          { label: 'Zilius Zox', lab: 'dc', entry: 'wl-zox', look: 'INCOMING! first; TAKE IT: one TOP CARDS! screen with Priya’s Punch, Jo’s Kryb and your Carol.' },
          { label: 'Into the Crypt', lab: 'dc', entry: 'wl-into-crypt', look: 'Tap the ribbon: Undying Will’s dashed place says Into the Crypt.' },
        ],
      },
    ],
  },
  {
    decision: 302, hash: 'f61657d', date: '2026-11-08',
    subject: 'Playtest fixes, batch 1',
    changes: [
      {
        title: 'War of Light rules',
        was: 'NEXT OUT moved only when nothing was bought; knock-outs cost +2; destroying and Crypt cards were must.',
        what: 'The oldest card goes every turn; no NEW tag; a knock-out is +1; destroy and bring-back are "you may".',
        tries: [
          { label: 'Line-Up', lab: 'dc', entry: 'wl-lineup', look: 'At the end of this turn Scarecrow goes…; no NEW.' },
          { label: 'Knock out', lab: 'dc', entry: 'wl-knock', look: 'Would cost Sam 8 (7 + 1).' },
        ],
      },
      {
        title: 'Play all',
        was: 'It started new rounds with cards drawn on the way.',
        what: 'Only the hand you pressed it with; it stops at a card that asks.',
        tries: [{ label: 'Play all', lab: 'dc', entry: 'play', look: 'PLAY ALL: Kid Flash’s drawn card stays in your hand.' }],
      },
      {
        title: '"You may" on the cards, +1 on the commander',
        was: 'Destroy and bring-back cards read as musts; a knocked-out commander showed +2.',
        what: 'The text says You may destroy / You may put; the place and KNOCKED OUT! say +1.',
        tries: [
          { label: 'Cards', lab: 'dc', entry: 'wl-crypt', look: 'Read Blood Rage: You may destroy…; White Light: You may put a card from your Crypt….' },
          { label: 'Knocked out', lab: 'dc', entry: 'wl-knocked', look: 'TAKE IT: CALL +1 over your commander’s place, +1 on it after.' },
        ],
      },
      {
        title: 'A player’s sheet: Delirium',
        was: 'Tapping a player in War of Light showed Blackest Night’s Threshold pips.',
        what: 'The seven type marks, and how many more types for their Delirium.',
        tries: [{ label: 'Delirium', lab: 'dc', entry: 'wl-bars', look: 'Tap Sam: three type marks filled, 1 more type for Sam’s Delirium.' }],
      },
      {
        title: 'Krona’s First Appearance, read',
        was: 'Reading the card asking showed only Krona’s card text, not what he asks now.',
        what: 'A red FIRST APPEARANCE line under the card.',
        tries: [{ label: 'Krona', lab: 'dc', entry: 'wl-krona', look: 'On Sam’s phone: YOUR CALL, then tap Krona at the top: FIRST APPEARANCE · Each player destroys… in red under him.' }],
      },
      {
        title: 'Chat, the log, the draft',
        was: 'The chat’s box sat above the table’s bar; the log dragged sideways and clipped its sides; draft names lost their last letter.',
        what: 'The box at the foot of the screen; the log scrolls only up and down; names whole.',
        tries: [
          { label: 'Chat', lab: 'dc', entry: 'talk-bubble', look: 'Tap LOG (it opens on CHAT): the message box at the very foot, no BACK TO THE TABLE under it.' },
          { label: 'Log', lab: 'dc', entry: 'log-sheet', look: 'Tap LOG and drag sideways: it doesn’t move; the tags at the edges aren’t cut.' },
          { label: 'Draft', lab: 'dc', entry: 'wl-draft', look: 'The pick panels: each name whole, its last letter not cut by the slant.' },
        ],
      },
    ],
  },
  {
    decision: 300, hash: '6266be3', date: '2026-11-08',
    subject: 'The whole DC pass, in one place (Rounds A, B, W and the motion)',
    changes: [
      {
        title: 'Round W · cards, gauges, bars, commanders',
        was: 'War of Light cards were plain, and Ongoing cards sat in a row of chips.',
        what: 'Each card coloured by its Corps with the new tags; the Delirium gauge, the pile sheet and Tide’s chip; the TAP and ON pill bars; your commander’s place, its call note and the crowns on foes’ tokens.',
        tries: [
          { label: 'Tags', lab: 'dc', entry: 'wl-tags', look: 'Corps colours, FALLEN, REBORN, TIDE N (gold ✓ when met), DELIRIUM, STAYS.' },
          { label: 'Gauge', lab: 'dc', entry: 'wl-pilesheet', look: 'The type marks on the gauge; tap it: WORKS FROM HERE, CAN RISE, THE REST BY TYPE.' },
          { label: 'Bars', lab: 'dc', entry: 'wl-bars', look: 'TAP and ON pills; the commander’s place at their head; tap a pill for its note.' },
          { label: 'Blackest Night bars', lab: 'dc', entry: 'bn-bars', look: 'TAP and ON in Blackest Night.' },
        ],
      },
      {
        title: 'Lobby',
        was: 'A shelf of set tiles and switches.',
        what: 'Players first, one big seat each; THE GAME card; CHANGE › opens the setup sheet.',
        tries: [
          { label: 'Blackest Night', lab: 'dc', entry: 'bn-lobby', look: 'Seats, THE GAME, CHANGE ›.' },
          { label: 'War of Light', lab: 'dc', entry: 'wl-lobby', look: 'WAR OF LIGHT with its mark, COMMANDER DRAFT.' },
          { label: 'A guest', lab: 'dc', entry: 'bn-lobby-guest', look: 'Read-only, Waiting for the host to start.' },
        ],
      },
      {
        title: 'Round A · news, recap, log, cards shown',
        was: 'Plain panels and a dark log.',
        what: 'YOU WERE HIT! under the seats; NOT A SCRATCH!; the recap sheet from the bar; THE LOG with numbered turns; TOP CARD! and HANDS SHOWN!, which go by themselves.',
        tries: [
          { label: 'Hit', lab: 'dc', entry: 'happened', look: 'YOU WERE HIT!, result tags, OK · GOT IT.' },
          { label: 'Blocked', lab: 'dc', entry: 'attack-block', look: 'Tap BLOCK: NOT A SCRATCH!, ✓ AVOIDED, YOUR DEFENSE.' },
          { label: 'Untouched', lab: 'dc', entry: 'untouched', look: 'TAKE IT with an empty hand: NOT A SCRATCH!.' },
          { label: 'Recap', lab: 'dc', entry: 'recap-full', look: 'SAM’S LAST TURN, four cards, 11 POWER; tap a card to read it.' },
          { label: 'Log', lab: 'dc', entry: 'log-sheet', look: 'Tap LOG: TURN 8 gold, NOW; news lines with tags.' },
          { label: 'Top card', lab: 'dc', entry: 'top-card', look: 'TOP CARD!, goes after 3.5 s.' },
          { label: 'Hands', lab: 'dc', entry: 'sinestro-fa', look: 'OK on Sinestro, then HANDS SHOWN!.' },
        ],
      },
      {
        title: 'Round A · choices, the bar, attacks answered',
        was: 'A header and CHOOSE band; buttons that acted at once.',
        what: 'The drop zone (torn red to destroy, numbered to put in order); answer rows; Two-Face’s coins; PLAY ALL · N, Undo naming its card, BACK TO THE QUESTION; your Attack’s answers on the hand and rack.',
        tries: [
          { label: 'Discard', lab: 'dc', entry: 'choice-discard', look: 'Tap two: they land in the zone, IN THE PILE ↑.' },
          { label: 'Destroy', lab: 'dc', entry: 'choice-destroy', look: 'Red torn zone, RRRIP!, TORN ↑.' },
          { label: 'In order', lab: 'dc', entry: 'choice-order', look: 'Numbered places, 1 is drawn first.' },
          { label: 'Two-Face', lab: 'dc', entry: 'choice-option', look: 'The coins; tap EVEN: CALL EVEN.' },
          { label: 'Play all', lab: 'dc', entry: 'play', look: 'PLAY ALL · N, skips cards that ask.' },
          { label: 'Answered', lab: 'dc', entry: 'watch-attack', look: 'YOUR BANE · 1 OF 2 ANSWERED; the rack’s chips band.' },
        ],
      },
      {
        title: 'Round B · Rise, Crypts, draft, Madness, Haunt, The Unburied',
        was: 'Rise cut between screens, the yard on a short phone was cramped, The Unburied was a TAP pill.',
        what: 'PAY FOR RISE, the card big in the middle, RISEN note; Crypt shelves under 700 tall; the draft rack’s clips; Madness tags in a discard choice; the Haunts badge and list; UNBURIED › and TAKE ›.',
        tries: [
          { label: 'Rise', lab: 'dc', entry: 'bn-rise', look: 'The violet banner, then the card rises big with RISE! and lands.' },
          { label: 'Crypts', lab: 'dc', entry: 'bn-crypts-long', look: 'At 375 × 667: shelves; taller: the yard.' },
          { label: 'Draft', lab: 'dc', entry: 'bn-draft', look: 'Clips on a rail, a shelf under.' },
          { label: 'Madness choice', lab: 'dc', entry: 'bn-madness-choice', look: 'The key line; tap Black Mask: MADNESS · +3 POWER.' },
          { label: 'Madness', lab: 'dc', entry: 'bn-madness', look: 'MADNESS! over the pile, the tag to the burst.' },
          { label: 'Haunts', lab: 'dc', entry: 'bn-haunts', look: '2 HAUNTS; Vandal Savage lit first in ON; tap the badge: the list. Then ☰ › YOUR CARDS › Crypt: HAUNTS · ON WHILE HERE first.' },
          { label: 'Haunt off', lab: 'dc', entry: 'bn-haunt', look: 'A Haunt going off: the ring on the Crypt, +1.' },
          { label: 'Unburied', lab: 'dc', entry: 'bn-unburied', look: 'UNBURIED › on the gauge; the pile: TAKE ›.' },
        ],
      },
      {
        title: 'Round W · knocked out, the Line-Up, the motion',
        was: 'No sheet for knock-outs; no NEXT OUT; no big beats for War of Light.',
        what: 'The knock-out sheet and KNOCKED OUT! news; NEXT OUT, NEW and the Lantern Charge line; CALLED!, FALLEN!, REBORN!, RESTORED! (a Black Lantern side back as its hero: the quick turn), the Line-Up moving on.',
        tries: [
          { label: 'Knock out', lab: 'dc', entry: 'wl-knock', look: 'Atrocitus: a tab a foe, the commander first, KNOCK OUT.' },
          { label: 'Knocked out', lab: 'dc', entry: 'wl-knocked', look: 'TAKE IT: KNOCKED OUT!, then the news with the new price.' },
          { label: 'Line-Up', lab: 'dc', entry: 'wl-lineup', look: 'NEXT OUT ↓, NEW, the Lantern Charge tile.' },
          { label: 'Moves on', lab: 'dc', entry: 'wl-sweep', look: 'End the turn: the oldest card flies to the deck.' },
          { label: 'Called', lab: 'dc', entry: 'wl-commander', look: 'CALLED!: big in the middle, back to its place.' },
          { label: 'Fallen, Reborn', lab: 'dc', entry: 'wl-crypt', look: 'FALLEN! over the Crypt, the tag to the burst; then White Light: a white ring, Jason Todd rises to your hand, REBORN!.' },
        ],
      },
    ],
  },
  {
    decision: 295, hash: '8686328', date: '2026-11-08',
    subject: 'DC: cards shown go by themselves',
    changes: [
      {
        title: 'Cards shown',
        was: 'TOP CARD! and HANDS SHOWN! waited for OK on every phone.',
        what: 'They go by themselves after a few seconds (a gold line drains) and close on any tap.',
        tries: [{ label: 'Power Ring', lab: 'dc', entry: 'top-card', look: 'TOP CARD! goes after 3.5 s without a tap.' }],
      },
    ],
  },
  {
    decision: 294, hash: '0ec7280', date: '2026-11-08',
    subject: 'DC pass, Round A finished, and checked at 430',
    changes: [
      {
        title: 'Two-Face',
        was: 'Even and odd as two rows.',
        what: 'His split screen: paper and ink, a coin each with the costs it means, the card on the seam, what is in your deck; the called coin turns gold, CALL EVEN.',
        tries: [{ label: 'Two-Face', lab: 'dc', entry: 'choice-option', look: 'Tap EVEN: gold with ✓, the bar says CALL EVEN.' }],
      },
      {
        title: 'Put in order',
        was: 'The order was the order you happened to tap, with nothing to say so.',
        what: 'BACK ON TOP OF YOUR DECK, 1 is drawn first; each placed card numbered.',
        tries: [{ label: 'Three cards', lab: 'dc', entry: 'choice-order', look: 'Tap Kick: it lands numbered 1, the next place says 2 Under it.' }],
      },
      {
        title: 'On a big phone',
        was: 'Hands shown, the top card and the choice grid stayed their 390 size at 430.',
        what: 'They grow with the phone.',
        tries: [{ label: 'Hands shown', lab: 'dc', entry: 'sinestro-fa', look: 'At 430 the cards fill the width.' }],
      },
    ],
  },
  {
    decision: 293, hash: '290aa3c', date: '2026-11-08',
    subject: 'DC pass, Round A: the bar, and your Attack being answered',
    changes: [
      {
        title: 'Play all, Undo, back to the question',
        was: 'PLAY ALL and ↶ said nothing more; BACK TO YOUR CALL was a small pill.',
        what: 'PLAY ALL · N (skips cards that ask), ↶ with the card it takes back, and a gold BACK TO THE QUESTION bar with the asking card and where you are.',
        tries: [{ label: 'Play all', lab: 'dc', entry: 'play', look: 'After Super Strength: PLAY ALL · 4, skips cards that ask.' }],
      },
      {
        title: 'Your Attack being answered',
        was: 'Waiting for … in the band.',
        what: 'Over a short hand, YOUR BANE · N OF M ANSWERED with each foe’s answer or … CHOOSING; on the rack a band of chips; END TURN says who it waits for.',
        tries: [{ label: 'Bane', lab: 'dc', entry: 'watch-attack', look: 'As Sam: Jo discarded (▼ DISCARDED), you … CHOOSING; go to the rack: the chips band.' }],
      },
    ],
  },
  {
    decision: 292, hash: '9cdab89', date: '2026-11-08',
    subject: 'DC pass, Round A: choices and option questions',
    changes: [
      {
        title: 'A choice a card asks',
        was: 'The card and its question on top, a CHOOSE band, the cards two across with rings.',
        what: 'A drop zone across the top: picked cards land in it with ↩ BACK, the count, the asking card on the corner; red and torn for destroying. The cards sit three across and a picked one leaves a ghost.',
        tries: [
          { label: 'Discard', lab: 'dc', entry: 'choice-discard', look: 'Tap two cards: they land in the zone, IN THE PILE ↑ where they were, the bar says DISCARD … + ….' },
          { label: 'Destroy', lab: 'dc', entry: 'choice-destroy', look: 'Red torn zone; Vulnerability lands with RRRIP!, TORN ↑; Destroy none beside the bar.' },
        ],
      },
      {
        title: 'An option question',
        was: 'Big buttons that answered as soon as you touched one.',
        what: 'An ink band with the asking card on the corner, the answers as rows; pick one (gold, ✓), then the bar says it.',
        tries: [{ label: 'Two-Face', lab: 'dc', entry: 'choice-option', look: 'EVEN and ODD as rows; tap EVEN, the bar says EVEN.' }],
      },
    ],
  },
  {
    decision: 291, hash: 'ceaeee7', date: '2026-11-08',
    subject: 'DC pass, Round A: cards shown to everyone',
    changes: [
      {
        title: 'Cards shown',
        was: 'A panel in the middle of the screen for a few seconds.',
        what: 'A screen under the seats until OK: HANDS SHOWN! (a group a player, the cards that count ringed gold, a tag each) or TOP CARD! (the card big, what came of it).',
        tries: [
          { label: 'Top card', lab: 'dc', entry: 'top-card', look: 'Sam’s Power Ring: TOP CARD!, Kick big, +3 POWER on the line. OK.' },
          { label: 'Hands', lab: 'dc', entry: 'sinestro-fa', look: 'OK on Sinestro, then HANDS SHOWN!: Sam ▼ DISCARD 1, Jo ▼ DISCARD 2, Heroes ringed with ✓ HERO.' },
        ],
      },
    ],
  },
  {
    decision: 290, hash: 'b89d22e', date: '2026-11-08',
    subject: 'DC pass, Round A: the log is design\'s sheet',
    changes: [
      {
        title: 'The log',
        was: 'WHAT HAPPENED: a dark sheet of plain sentences under each turn\'s name.',
        what: 'THE LOG hangs from under the seats: each turn a heading with its number and Power (the turn on in gold), a small line per thing with its card, whose card did it to whom, and a tag. BACK TO THE TABLE closes it.',
        tries: [
          { label: 'Three turns', lab: 'dc', entry: 'log-sheet', look: 'Tap LOG: PRIYA · TURN 8 gold (NOW · 3 POWER), SAM · TURN 7 with SAM’S BANE → YOU ▼ DISCARDED, BLACK MANTA ★ DEFEATED; tap a line to read its card.' },
        ],
      },
    ],
  },
  {
    decision: 289, hash: '1d6a0ac', date: '2026-11-08',
    subject: 'DC pass, Round A: the recap is a sheet from the bar',
    changes: [
      {
        title: 'Their last turn',
        was: 'A small band over the seats listed what they bought, and closed on any tap.',
        what: 'A sheet that flies up from the bar: their cards with a tag each, the Power they made, a sentence, a gold line draining over 7 s. Tap a card to read it (the clock waits); tap above to close.',
        tries: [
          { label: 'In full', lab: 'dc', entry: 'recap-full', look: 'Robin, Kick, Black Manta (★ DEFEATED), a Weakness (▼ GAVE 2), 11 POWER; tap Robin: the whole card, × CLOSE; the line stops draining.' },
          { label: 'Two buys', lab: 'dc', entry: 'recap', look: 'Two cards sit left, 10 POWER; it drops by itself after 7 s.' },
        ],
      },
    ],
  },
  {
    decision: 288, hash: '52946c9', date: '2026-11-08',
    subject: 'DC pass, Round A: the news sheet and Not a scratch',
    changes: [
      {
        title: 'What happened to you',
        was: 'A plain panel listed what someone else\'s card did to your cards.',
        what: 'Design\'s news sheet under the seats: a red header with the card that did it, each line with whose card it was and a result tag (a word with an arrow), the counts, OK · GOT IT.',
        tries: [
          { label: 'Poison Ivy', lab: 'dc', entry: 'happened', look: 'YOU WERE HIT! with Poison Ivy in the header, WHAT HAPPENED TO YOU, the Weakness stamped, Hand · Deck · Discard chips.' },
        ],
      },
      {
        title: 'Not a scratch',
        was: 'An attack you blocked said nothing; one that missed you said so in a line.',
        what: 'Its own screen: NOT A SCRATCH! on ink rays, the attack stamped ✓ AVOIDED beside your Defense (YOUR DEFENSE), and why.',
        tries: [
          { label: 'Blocked', lab: 'dc', entry: 'attack-block', look: 'Tap BLOCK on the Lasso: after the takeover, Bane stamped ✓ AVOIDED, the Lasso tagged YOUR DEFENSE, two WHY lines (one on a short phone).' },
          { label: 'Untouched', lab: 'dc', entry: 'untouched', look: 'TAKE IT with an empty hand: Bane alone, stamped ✓ AVOIDED.' },
        ],
      },
    ],
  },
  {
    decision: 287, hash: 'ade6e42', date: '2026-11-08',
    subject: 'DC pass: the base game\'s lobby, players first, and the setup sheet',
    changes: [
      {
        title: 'The lobby, players first',
        was: 'The lobby was a shelf of set tiles and switches with small seats in two columns.',
        what: 'One big seat per player with a coloured disc and status, the open seat dashed, the room code beside the title. Every setting is folded into THE GAME, an ink card with a tag per choice; the host\'s CHANGE › opens the setup sheet with the game, the cards and the table\'s switches.',
        tries: [
          { label: 'War of Light', lab: 'dc', entry: 'wl-lobby', look: 'THE GAME: WAR OF LIGHT (its mark), COMMANDER DRAFT, OPEN ROOM. CHANGE ›: Blackest Night greyed (Can’t be played with War of Light), War of Light ticked; DONE closes it.' },
          { label: 'Blackest Night', lab: 'dc', entry: 'bn-lobby', look: 'THE GAME: BASE GAME, + BLACKEST NIGHT, REVISED CARDS, HERO DRAFT, OPEN ROOM. CHANGE ›: BASE SET CARDS with REVISED | PRINTED indented under Blackest Night.' },
          { label: 'A guest', lab: 'dc', entry: 'bn-lobby-guest', look: 'THE GAME says The host sets this; the tray says Waiting for the host to start.' },
        ],
      },
    ],
  },
  {
    decision: 286, hash: '78b6b7c', date: '2026-11-08',
    subject: 'DC pass: the TAP and ON pill bars, and War of Light\'s commander place',
    changes: [
      {
        title: 'The TAP and ON pill bars',
        was: 'Ongoing cards and Locations were chips in a row under the seats, with their buttons as chips beside them.',
        what: 'Two thin bars under the table. TAP holds what you press (ANY, 1× striped, ✕ destroy, PILE, USED ✓); ON holds what just works and the Haunts in your Crypt. Tap a pill: its note with the full text, and the tray says USE ….',
        tries: [{ label: 'Blackest Night', lab: 'dc', entry: 'bn-bars', look: 'TAP: Zsasz ANY, Eclipso 1×, The Rising Dead ✕. ON: The Watchtower, Tomar-Re, then Gentleman Ghost and Vandal Savage in violet. Tap Eclipso: the note hangs from it with 1× A TURN, the hand dims, the tray says Not now | USE ECLIPSO · +2 POWER.' }],
      },
      {
        title: 'War of Light: your commander\'s place, and foes\' crowns',
        was: 'Calling a commander was an ability chip; a called commander sat in the row as a card.',
        what: 'Your commander has its own place at the head of the bars: its Corps header and picture, WAITING, the foot CALL N (gold when you can pay), then 1× · USE or ON in play. Tap it: its note and CALL HER · 4 POWER. Each foe\'s commander is a crown on their token, filled in play, dashed waiting.',
        tries: [
          { label: 'The bars and commander', lab: 'dc', entry: 'wl-bars', look: 'Star Sapphire waits, CALL 4 in gold. Tap her: the note and CALL HER · 4 POWER; press it, and she\'s in play with 1× · USE. Sam\'s token has a yellow crown, Jo\'s a dashed one, Kit\'s a white one.' },
          { label: 'Calling one', lab: 'dc', entry: 'wl-commander', look: 'After the run, Psycho-Pirate sits at the head of the bars with ON in his foot.' },
        ],
      },
    ],
  },
  {
    decision: 285, hash: '52970ce', date: '2026-11-08',
    subject: 'DC pass, round W: the Corps on cards, the new tags, the Delirium gauge and Tide\'s chip',
    changes: [
      {
        title: 'The Corps on War of Light\'s cards, and the new tags',
        was: 'War of Light\'s cards looked like any other card, and Fallen, Reborn, Tide and Delirium were plain bold words.',
        what: 'Each card\'s name bar is its Corps colour, its text box the light tint of its type, and its foot names the Corps. FALLEN, REBORN, TIDE N, DELIRIUM and STAYS are tags; Tide and Delirium turn gold with ✓ when met. Madness and Haunt have Round B\'s new tags. A Punch in a War of Light game is plain cream.',
        tries: [{ label: 'The tags', lab: 'dc', entry: 'wl-tags', look: 'Dex-Starr\'s bar is red, Jason Todd\'s white, Hope Flare\'s blue, Star Sapphire Ring\'s violet; each foot names its Corps. Hope Flare\'s TIDE 3 is gold with ✓, Book of Parallax opens with STAYS, the Punch is cream.' }],
      },
      {
        title: 'The Delirium gauge, the pile sheet and Tide\'s chip',
        was: 'The pile rail counted card types on Threshold\'s pips, and there was no Tide count.',
        what: 'The pile rail shows the seven card types, filled for each type in your pile, with RISE N ›. The pile sheet lists WORKS FROM HERE, CAN RISE and the rest by type. A blue Tide chip under the Power says how many cards went into your pile this turn, gold when a Tide in your hand is met.',
        tries: [
          { label: 'The gauge and pile', lab: 'dc', entry: 'wl-pilesheet', look: 'The rail: 1 MORE FOR DELIRIUM, Hero, Equipment and Starter filled, RISE 1 ›. Tap it: the pile sheet with the types, Sapphire Crystal under WORKS FROM HERE, Deadman under CAN RISE, and Carol Ferris, Punch and Vulnerability by type.' },
          { label: 'Tide\'s chip', lab: 'dc', entry: 'wl-tags', look: 'Under the Power burst: a gold chip, 3 INTO YOUR PILE THIS TURN.' },
        ],
      },
    ],
  },
  {
    decision: 284, hash: 'c3b3350', date: '2026-11-08',
    subject: 'DC: War of Light\'s pictures, picked',
    changes: [
      {
        title: 'War of Light\'s cards have their pictures',
        was: 'Every War of Light card showed its type\'s drawing.',
        what: '179 cards and heroes show the picture you picked; each commander shows its hero\'s. The 24 marked for a redo keep their drawing until a new picture is picked.',
        tries: [
          { label: 'The pile deck', lab: 'dc', entry: 'wl-pile', look: 'Book of Parallax, Fear Gas, Despotellis, Talia and Undying Will show their pictures.' },
          { label: 'A commander', lab: 'dc', entry: 'wl-commander', look: 'Psycho-Pirate, called into the row in front of you, shows his hero picture; Kryb and Despotellis theirs.' },
        ],
      },
    ],
  },
  {
    decision: 283, hash: '56c7325', date: '2026-11-08',
    subject: 'DC: War of Light rebuilt around commanders, Tide and Delirium; 200 cards',
    changes: [
      {
        title: 'Commanders',
        was: 'Each War of Light hero had a small passive ability from the first turn.',
        what: 'Each hero is a commander: it waits beside you doing nothing until you call it into play for its cost in Power, then stays in front of you like an Ongoing card. An Attack that destroys an Ongoing card can knock it out; calling it again costs 2 more.',
        tries: [{ label: 'Calling a commander', lab: 'dc', entry: 'wl-commander', look: 'Three Punches make 3 Power; CALL PSYCHO-PIRATE (a chip in the row in front of you) spends them and puts him in the row. Kryb draws Despotellis and discards it: Madness +2 and a card, and Psycho-Pirate draws a card for a Villain discarded.' }],
      },
      {
        title: 'Delirium, Tide, 200 cards',
        was: 'Violet was Threshold and Linger; Tide counted only cards milled; 150 cards, eight Super-Villains, the base set\'s Kick.',
        what: 'Violet is Delirium (four card types in your pile) and the pile rail counts types for it; Tide counts discards from your hand too; Surveil is in every colour; 200 cards (the six main colours about 30 each); ten Super-Villains, Nekron on top, eight a game; the Lantern Charge (+2 Power, Surveil 1) in the Kick\'s place.',
        tries: [{ label: 'The pile rail', lab: 'dc', entry: 'wl-commander', look: 'The rail says 3 MORE TYPES FOR DELIRIUM, its pips counting card types; the Kick tile says LANTERN CHARGE.' }],
        links: [{ label: 'The whole set', href: 'https://claude.ai/artifact/V5siyXXurQRdNV4PjHZkJk', look: 'The colours, the seven keywords, the commanders with their costs, ten Super-Villains, and all 200 cards.' }],
      },
    ],
  },
  {
    decision: 282, hash: '6aaa308', date: '2026-11-08',
    subject: 'DC: War of Light: unique cards, not copies; a Black Lantern in every colour',
    changes: [
      {
        title: 'Unique cards, and Black Lanterns in every colour',
        was: 'The extra Madness and Fallen came as more copies (a third Fear Gas, a second Bleez), and every Black Lantern front but one was Red.',
        what: 'Eight new single cards carry Madness (11 cards) and Fallen (9) instead; the nine Black Lantern fronts are one per colour, each with its colour\'s kind of effect. 150 cards, 121 designs.',
        tries: [{ label: 'The lobby', lab: 'dc', entry: 'wl-lobby', look: 'The War of Light tile says 150 CARDS · 12 HEROES.' }],
        links: [{ label: 'The whole set', href: 'https://claude.ai/artifact/V5siyXXurQRdNV4PjHZkJk', look: 'Black Lantern sides: nine, one front per colour. Every card: filter Madness or Fallen to see the new cards.' }],
      },
    ],
  },
  {
    decision: 281, hash: '01b6f31', date: '2026-11-08',
    subject: 'DC: War of Light\'s line-up moves on; more Madness, Fallen and Black Lanterns',
    changes: [
      {
        title: 'The line-up moves on',
        was: 'A Line-Up nobody bought from sat unchanged, so few of the deck\'s cards were seen in a game and finding your own Corps was down to luck.',
        what: 'At the end of a turn in which no card left the Line-Up, the card that has been there longest goes to the bottom of the main deck and a new one comes in.',
        tries: [{ label: 'Nothing bought', lab: 'dc', entry: 'wl-sweep', look: 'You end your turn without buying: Scarecrow leaves the Line-Up and Kryb comes in its slot. The log says Scarecrow went to the bottom of the main deck.' }],
      },
      {
        title: 'More Madness, Fallen and Black Lanterns',
        was: 'Madness was on 6 cards and Fallen on 4 of the 135: about two of each seen in a game, and Rage Eternal could never reach its 5 VP.',
        what: 'Madness on 10 cards (Dark Summons in Black), Fallen on 9 (Skallox, a second Bleez, Martyr\'s Light in White), three more Black Lanterns (Ice, Blue Beetle, Superman of Earth-2) and Kryb, one more way to discard in Yellow. 149 cards.',
        tries: [{ label: 'The lobby', lab: 'dc', entry: 'wl-lobby', look: 'The War of Light tile says 149 CARDS · 12 HEROES.' }],
        links: [{ label: 'The whole set', href: 'https://claude.ai/artifact/V5siyXXurQRdNV4PjHZkJk', look: 'Saturation (after Balance): each keyword, want and effect by colour; tap a row for its cards.' }],
      },
    ],
  },
  {
    decision: 280, hash: '28da56f', date: '2026-11-08',
    subject: 'DC: War of Light, a set of its own in the next expansion slot',
    changes: [
      {
        title: 'War of Light in the lobby',
        was: 'The shelf\'s third tile was Task Force X, marked soon.',
        what: 'War of Light: the Lantern Corps at war, a whole set of its own (135 cards, 8 Super-Villains, 12 heroes) played in place of the base set\'s main deck. It and Blackest Night take each other out; adding it turns HERO DRAFT on.',
        tries: [
          { label: 'The lobby', lab: 'dc', entry: 'wl-lobby', look: 'WAR OF LIGHT is added. Tap BLACKEST NIGHT: War of Light goes out. Tap War of Light again: Blackest Night goes out.' },
          { label: 'The draft', lab: 'dc', entry: 'wl-draft', look: 'Players + 1 of its twelve heroes on the rack, each labelled WAR OF LIGHT (text only until design draws its mark).' },
        ],
        links: [{ label: 'The whole set', href: 'https://claude.ai/artifact/V5siyXXurQRdNV4PjHZkJk', look: 'The three decks, the keywords, the balance by Corps, and every card with filters.' }],
      },
      {
        title: 'The pile deck: Madness into Rise',
        was: 'New.',
        what: 'Yellow discards from the hand (Madness goes off); Black plays from the discard pile (Rise costs a discard, so it sets Madness off too).',
        tries: [{ label: 'Madness into Rise', lab: 'dc', entry: 'wl-pile', look: 'Book of Parallax stays; its button discards Fear Gas: 5 Power. Rise Undying Will paying with Despotellis: 8 Power and two cards; Undying Will goes to your Crypt. Talia: 12.' }],
      },
      {
        title: 'The Crypt deck: Fallen into Reborn, and an Attack on an engine',
        was: 'New.',
        what: 'Red destroys its own cards for value (Fallen goes off); White brings them back from the Crypt (Reborn goes off). Some Attacks destroy a foe\'s Ongoing card or Location.',
        tries: [{ label: 'Fallen and Reborn', lab: 'dc', entry: 'wl-crypt', look: 'Blood Rage destroys Dex-Starr: 6 Power, Dex-Starr in your Crypt. White Light: pick Jason Todd: two cards from Reborn, Kyle +1 and a card. Atrocitus: Sam\'s Qward goes to Sam\'s Crypt. 11 Power.' }],
      },
    ],
  },
  {
    decision: 279, hash: '3943759', date: '2026-11-07',
    subject: 'DC: Blackest Night built around its decks; Brainiac, the Crypt picker, keyword tags, the emote hold, the reveal on a PC',
    changes: [
      {
        title: 'Madness, and an Ongoing card\'s button',
        was: 'Black Mask, Spectral Chill and Count Vertigo did a little when discarded; nothing stayed in play but Locations; the Discard deck had no hero.',
        what: 'Madness: a card discarded from your hand or the top of your deck on your turn does its Madness effect. Any card can be Ongoing and stay in front of you; its ability is a button in the row beside your Locations. New heroes The Creeper, Psycho-Pirate and Nightshade.',
        tries: [{ label: 'Madness and Victor Zsasz', lab: 'dc', entry: 'bn-madness', look: 'Play Victor Zsasz: he stays, and a button appears in the row at the top. Use it to discard Black Mask (+1, Madness +3, Psycho-Pirate +1), then Spectral Chill (+1, two cards, +1). 7 Power.' }],
      },
      {
        title: 'Haunts, and Surveil into Madness',
        was: 'A risen card was spent; Surveil only filled the pile.',
        what: 'A Rise card in your Crypt Haunts you. Surveil discards from the top of your deck, so it sets Madness off, and Tomar-Re makes it count as discarding from your hand.',
        tries: [{ label: 'Haunts', lab: 'dc', entry: 'bn-haunt', look: 'Soul Sight surveils 3 (Jade\'s Haunt adds one). Bin Mad Hatter: The Creeper +1 and a card, Mad Hatter plays your next card, Coast City draws. Then Black Mask: Vandal Savage\'s Haunt +1.' },
          { label: 'Rise and Haunt', lab: 'dc', entry: 'bn-rise-276', look: 'Gentleman Ghost rises free and goes to your Crypt; Vandal Savage rises and the Ghost\'s Haunt adds +1. 10 Power.' }],
        links: [{ label: 'Every card #279 changed', href: '#/bn-set?patch=279', look: 'The base set\'s reworked cards with their printed text, and Blackest Night\'s changed ones.' }],
      },
      {
        title: 'The Crypt picker on one screen',
        was: 'With several Crypts on a phone the yard went one Crypt to a row and scrolled, could be dragged sideways, and stopped with a Crypt cut in half.',
        what: 'Every Crypt fits on one screen: the cards shrink to fit and, short of room, each Crypt\'s heading goes on one line. Only very long Crypts on a small phone still scroll, down only, a Crypt snapping whole to the top.',
        tries: [
          { label: 'Four long Crypts', lab: 'dc', entry: 'bn-crypts-long', look: 'Play Nekron. Your 9, Sam\'s 7, Jo\'s 5 and Kit\'s 3 cards all on one screen on a big phone; try to drag the yard sideways: it doesn\'t move.' },
          { label: 'Book of the Black', lab: 'dc', entry: 'bn-crypts-book', look: 'Play Book of the Black. Four Crypts two by two on one screen, even on a short phone; each heading is one line when room is short.' },
        ],
      },
      {
        title: 'Brainiac\'s swap',
        was: 'After Brainiac appeared you couldn\'t tell whether the swap had worked: a card dealt back to its own owner said nothing at all.',
        what: 'WHAT HAPPENED TO YOU lists every card of the swap: your own that came back, what you were dealt and whose it was, and who got yours.',
        tries: [],
        links: [{ label: 'Play it', href: '#/', look: 'In a base set game, buy a Super-Villain until Brainiac appears and pick your two cards: the panel says what came back and from whom.' }],
      },
      {
        title: 'Keyword tags on their line',
        was: 'On the rack and in the hand, "Surveil 1." sat higher than "+1 Power" beside it, and the Threshold and Rise boxes sat off the middle of the line.',
        what: 'Every keyword tag is centred on its line, and Surveil\'s words sit on the same baseline as the rest of the text.',
        tries: [],
        links: [{ label: 'The cards lab', href: '#/bn-cards', look: 'Rows: Elongated Man\'s "+1 Power · Surveil 1." on one line; Superboy\'s RISE box centred. Tiles: the THRESHOLD boxes centred on Life Drain.' }],
      },
      {
        title: 'Hold YOU for emotes',
        was: 'The emote picker shut as soon as you let go of YOU, unless you held so long the phone started selecting text.',
        what: 'Letting go leaves the picker open; a tap outside it still closes it.',
        tries: [{ label: 'Any DC game', lab: 'dc', entry: 'bn-rise-276', look: 'Hold YOU until the ring fills, then let go: the picker stays. Tap outside it: it closes.' }],
      },
      {
        title: 'A new Super-Villain on a PC',
        was: 'On a computer the OK (or YOUR CALL) under a new Super-Villain did nothing.',
        what: 'It works at any screen size.',
        tries: [{ label: 'A Super-Villain revealed', lab: 'dc', entry: 'reveal', look: 'On a computer, Run, then click the button at the bottom.' }],
      },
    ],
  },
  {
    decision: 276, hash: 'a2eeec4', date: '2026-11-07',
    subject: 'DC: Blackest Night patch #276: Rise to the deck or the Crypt, five cards and heroes',
    changes: [
      {
        title: 'Rise, Gentleman Ghost, Resurrection and Hawkman',
        was: 'A Rise card was destroyed after one use; Gentleman Ghost gave back +1 for the card you paid; Resurrection counted Rise cards in your pile, which rising empties; Hawkman made +1 a card and paid a card for each Rise.',
        what: 'After a card rises you pick: destroy it (the Crypt, or its Black Lantern flip) or the bottom of your deck. Gentleman Ghost is +2 and rises with no discard. Resurrection is +2 and plays a Rise card from your own Crypt, which stays there. Hawkman draws the first time each turn.',
        tries: [{ label: 'Rise, Ghost, Resurrection', lab: 'dc', entry: 'bn-rise-276', look: 'Gentleman Ghost rises with no pay step (+2, Hawkman +1 and a card); pick BOTTOM OF YOUR DECK. Vandal Savage rises for the Punch; pick DESTROY: TO YOUR CRYPT. Resurrection shows only your Crypt and plays the Black Lantern Ring. 9 Power.' }],
        links: [{ label: 'The cards this patch changed', href: '#/bn-set?patch=276', look: 'Gentleman Ghost, Resurrection, Cyborg, Hawkman and The Black Racer with their new text.' }],
      },
      {
        title: 'The Black Racer and Cyborg',
        was: 'The Black Racer only drew once a turn; Cyborg drew a card for any Equipment, almost every turn.',
        what: 'The Black Racer is +1 for each card of yours destroyed on your turn, and the first still draws. Cyborg (base set revised only) draws only once he has played both a Super Power and an Equipment.',
        tries: [
          { label: 'The Black Racer', lab: 'dc', entry: 'bn-crypt', look: 'The Battery destroys Super Strength: +1 and a card. Hawk destroys Dove, who flips: +1 more.' },
          { label: 'Cyborg', lab: 'dc', entry: 'bn-cyborg', look: 'The Cape and Cowl: +2, no card. The Kick: +2, Cyborg +1, and now the card.' },
        ],
      },
    ],
  },
  {
    decision: 273, hash: 'ba870e8', date: '2026-11-06',
    subject: 'Blackest Night: The Flash and Green Lantern revised, with a speed lane',
    changes: [
      {
        title: 'The draft: The Flash and Green Lantern, revised',
        was: 'With the base set revised, every lane got cards that pay off but The Flash and Green Lantern: The Flash\'s only perk in a draft was one extra card a turn, and Green Lantern\'s flat +3 fell behind the heroes whose bonus grows.',
        what: 'Only when the base set is played revised. The Flash: +1 Power for each card you play that tells you to draw, and his extra card as before. Green Lantern: +3 at the third card with a different name costing 1 or more, and +1 more for each new name after it.',
        tries: [{ label: 'The draft', lab: 'dc', entry: 'bn-draft-speed', look: 'Your pick first: The Flash, Green Lantern, Nightwing, Black Canary and Star Sapphire on the rack. Tap The Flash and Green Lantern to read their new abilities, then PICK one.' }],
        links: [{ label: 'The cards this patch changed', href: '#/bn-set?patch=273', look: 'Kid Flash and Super Speed under Heroes and Super Powers, The Flash and Green Lantern under Super Heroes, each REVISED with what it printed under it.' }],
      },
      {
        title: 'The speed lane: Kid Flash and Super Speed',
        was: 'Kid Flash and Super Speed only drew a card: nothing for The Flash or Green Lantern to build towards.',
        what: 'Kid Flash: draw a card, and +1 Power after two other cards. Super Speed: draw a card and +1 Power (its Defense as printed). Cheap cards that replace themselves, for both heroes.',
        tries: [
          { label: 'The Flash', lab: 'dc', entry: 'bn-flash', look: 'Punch 1; Kid Flash draws two (one is The Flash\'s) and +1; Super Speed +1 and +1; the second Kid Flash +1 and +1. 6 Power.' },
          { label: 'Green Lantern', lab: 'dc', entry: 'bn-green-lantern', look: 'Kid Flash, a Kick +2, Super Speed +1 and Green Lantern\'s +3, Catwoman +3 and +1 more. 10 Power.' },
        ],
      },
    ],
  },
  {
    decision: 272, hash: '5cb93cd', date: '2026-11-06',
    subject: 'Blackest Night: Nightwing and Black Canary, two heroes for the base set revised',
    changes: [
      {
        title: 'Nightwing: +1 for each Hero',
        was: 'With the base set revised, Heroes were a lane of their own (Catwoman, Blue Beetle, The Watchtower), but no hero you could play as cared about them.',
        what: 'Nightwing, dealt or drafted only when the base set is played revised: +1 Power for each Hero you play during your turn. Batman\'s ability, for Heroes. His picture is the Rework\'s Nightwing for now.',
        tries: [{ label: 'Nightwing', lab: 'dc', entry: 'bn-nightwing', look: 'Two Catwomen (+2 and +3), Kid Flash, a Punch: each Hero shows Nightwing\'s +1 beside its own Power. 9 Power at the end.' }],
        links: [{ label: 'The full set', href: '#/bn-set', look: 'Super Heroes: Nightwing and Black Canary, NEW · BLACKEST NIGHT.' }],
      },
      {
        title: 'Black Canary: +2 for each Attack',
        was: 'No hero cared about Attacks.',
        what: 'Black Canary, dealt or drafted only when the base set is played revised: +2 Power for each card with an Attack you play during your turn, and the first one each turn draws a card. Her picture is the Rework\'s Black Canary for now.',
        tries: [{ label: 'Black Canary', lab: 'dc', entry: 'bn-black-canary', look: 'Scarecrow: +2 and Black Canary\'s +2, and a Kick is drawn. Harley Quinn: +1, +2 after another Villain, and +2 more, with no second card. 9 Power; each foe gains a Weakness.' }],
      },
    ],
  },
  {
    decision: 271, hash: 'fc7f7e4', date: '2026-11-06',
    subject: 'Blackest Night: the full set list, every card revised, new or as printed',
    changes: [
      {
        title: 'The full set list',
        was: 'The revised cards could be seen only one by one on the parts page, and nothing listed the whole set a Blackest Night game plays.',
        what: 'A page with every card in a Blackest Night game: the main deck by type (the base set and Blackest Night together, by cost), the Super-Villains, the Black Lantern sides, the Super Heroes and the starters and stacks. Each card is marked REVISED, NEW · BLACKEST NIGHT or AS PRINTED; a revised card shows what the base set printed under its new text. Tap the tallies or the chips to see only one kind.',
        tries: [],
        links: [{ label: 'The full set', href: '#/bn-set', look: 'At the top: 29 REVISED, the NEW and AS PRINTED tallies (tap one to filter). Scroll the types; tap a revised card to read it in full, then REVISED | PRINTED under it.' }],
      },
    ],
  },
  {
    decision: 270, hash: '01604c1', date: '2026-11-06',
    subject: 'Blackest Night: half the base set revised, with a REVISED mark and a PRINTED option; no attack lets you choose your discard',
    changes: [
      {
        title: 'REVISED or PRINTED in the lobby',
        was: 'Blackest Night came with one base set.',
        what: 'With Blackest Night added, its entry on the lobby shelf has BASE SET CARDS · REVISED | PRINTED (the host taps; REVISED by default). PRINTED plays the base set as printed beside the expansion; no REVISED marks then.',
        tries: [{ label: 'Lobby', lab: 'dc', entry: 'bn-lobby', look: 'Under BLACKEST NIGHT: REVISED (violet) | PRINTED. Tap PRINTED: it turns ink; tap REVISED to go back.' }],
      },
      {
        title: 'The base set, revised',
        was: 'In a Blackest Night game the base set played as printed: the biggest card was nearly always the best buy (Super Strength +5, Doomsday +4), J\'onn J\'onnz copied any Super-Villain for 6, and little rewarded buying for your hero.',
        what: '26 of its 52 cards play differently in Blackest Night games only: each lane (Heroes, Villains, Super Powers, Equipment, many cheap cards, top of the deck, the graveyard) has a cheap card and a payoff; the five Locations add +2 Power on the third of their kind; Doomsday Rises; J\'onn needs two other Heroes.',
        tries: [{ label: 'Heroes lane', lab: 'dc', entry: 'bn-revised', look: 'Run: the Watchtower draws on the first Catwoman; the second is +3; J\'onn J\'onnz is +1, the Watchtower +2, and he plays Ra\'s al Ghul (+3). Doomsday sits in the pile with RISE.' }],
        links: [{ label: 'Every revised card', href: '#/bn-cards', look: 'At the foot: all 29, each with the violet corner; tap one to read it, then REVISED | PRINTED under it.' }],
      },
      {
        title: 'The REVISED mark',
        was: 'Nothing told a player a card no longer said what the base set printed.',
        what: 'A lantern-violet corner folded down at the top right of the text on tiles, rows and minis; a tilted REVISED sticker across the foot of a full cover\'s picture; REVISED | PRINTED under a revised card read in full.',
        tries: [{ label: 'Heroes lane', lab: 'dc', entry: 'bn-revised', look: 'Before Run: the violet corner on every card in your hand and on The Watchtower; tap Catwoman to read her: REVISED on the picture, REVISED | PRINTED below (PRINTED shows "+2 Power" alone).' }],
      },
      {
        title: 'Discards are random',
        was: 'Bane, Darkseid, Sinestro, Hector Hammond, Black Lantern Martian Manhunter, Count Vertigo and Black Lantern Max Lord let the player hit choose what to discard: in a graveyard set, the card they wanted in the pile.',
        what: 'Each now discards a random card, with nothing to choose; Black Manta\'s First Appearance destroys the top card if it costs 1 or more (no "discard your hand" instead).',
        tries: [{ label: 'Bane', lab: 'dc', entry: 'bn-bane', look: 'Run, on Sam’s phone (the player hit): Bane\'s attack comes, TAKE IT, and a random card leaves the hand for the pile: there is nothing to choose.' }],
      },
    ],
  },
  {
    decision: 269, hash: 'ce152ec', date: '2026-11-06',
    subject: 'Blackest Night: Rise shown step by step, Surveil’s flight into the pile, bigger cards from any Crypt',
    changes: [
      {
        title: 'Rise, step by step',
        was: 'Paying for a Rise sent the card straight to the table with RISE!, and nothing showed it being destroyed; a risen card that asks (Jade’s Surveil) opened its choice at once, over all of it.',
        what: 'The card rises out of your discard pile with RISE!, comes back over your hand and waits a moment, is played onto the table, sits there, then goes grey into your Crypt and leaves a dashed place on the table. A choice it asks waits until it has been played.',
        tries: [
          { label: 'Rise', lab: 'dc', entry: 'bn-hand', look: 'Tap DISCARD, RISE on Vandal Savage, pick Black Mask, PAY: watch the pile, your hand, the table, then the Crypt count go up.' },
          { label: 'Rise that asks', lab: 'dc', entry: 'bn-hand', look: 'The same with Jade: her Surveil screen opens only after she lands on the table.' },
        ],
      },
      {
        title: 'Surveil: into the pile',
        was: 'A card tapped from the row into the discard tray was drawn as the small tray card blown up to the big size (its tilt and type with it), then shrunk: it looked wrong. The way back up was fine.',
        what: 'The big card it was flies down, shrinking into the tray, and the small card shows as it lands.',
        tries: [{ label: 'Surveil 3', lab: 'dc', entry: 'bn-surveil-screen', look: 'Run, then tap Life Drain: the big card shrinks into the pile. Tap it in the pile: it grows back into the row, as before.' }],
      },
      {
        title: 'Bigger cards from any Crypt',
        was: 'Book of the Black’s four Crypts sat two by two, so on a short phone each card was about 45 px wide.',
        what: 'When two side by side would make the cards smaller than about 92 px, the stones go one to a row, full width, three cards across (up to 124 px), and the yard scrolls.',
        tries: [{ label: 'Book of the Black', lab: 'dc', entry: 'bn-crypts-book', look: 'Run: each Crypt across the screen with big cards; scroll to Priya’s and pick Jade. At 375 × 667 too.' }],
      },
    ],
  },
  {
    decision: 267, hash: 'aecba71', date: '2026-11-06',
    subject: 'Blackest Night after the user tried it: new names, reading and backing out of choices, Surveil and Crypt fixes',
    changes: [
      {
        title: 'Names and pictures',
        was: 'Eleven Blackest Night cards and heroes shared a name with the base set or Justice League Dark (Solomon Grundy, Green Arrow, Scarecrow, Blue Beetle, Mera, Deadman, Possession…).',
        what: 'New characters with new pictures: Shadow Thief, Vandal Savage, Restless Spirit, Arsenal, Lyssa Drak, Count Vertigo, Dove (and Black Lantern Dove), Black Lantern Max Lord, and the heroes Star Sapphire and The Black Racer.',
        tries: [{ label: 'The Crypt', lab: 'dc', entry: 'bn-crypt', look: 'Run: The Black Racer draws as Super Strength goes to the Crypt; Hawk destroys Dove, who flips to Black Lantern Dove.' }],
        links: [{ label: 'Every card', href: '#/bn-cards', look: 'The new names and pictures among the rest; a Black Lantern side’s foot names its front without “FRONT”.' }],
      },
      {
        title: 'Surveil',
        was: 'A card couldn’t be read (tapping moved it), a cream strip sat between the tray and DONE, a card moved into the pile appeared small at the big card’s corner, and there was no way to look away.',
        what: 'READ on each card, the tray meets the bar, a move starts as the big card and shrinks into the pile (and grows back), and ← Look at the table.',
        tries: [{ label: 'Surveil 3', lab: 'dc', entry: 'bn-surveil-screen', look: 'Run: READ on each card opens it; tap The Spectre: it flies from its place, shrinking into the pile; no strip above DONE.' }],
      },
      {
        title: 'The Crypt picker',
        was: 'The cards were small, fanned at the bottom of each stone, and couldn’t be read; there was no way to look away or back out.',
        what: 'Each Crypt’s cards fill its stone in rows, each with READ; ← Look at the table and ↶ Undo (the card goes back to your hand).',
        tries: [{ label: 'Book of the Black', lab: 'dc', entry: 'bn-crypts-book', look: 'Run: bigger cards with READ; tap Gentleman Ghost’s READ. Without Run: play Book of the Black from your hand, then ↶ Undo puts it back.' }],
      },
      {
        title: 'Undo from a choice',
        was: 'Once a card asked you something, the only way out was to answer.',
        what: '↶ Undo on any choice a card of yours asks you on your turn, while nothing new has been seen; Surveil (it looked at your deck) can’t be undone.',
        tries: [{ label: 'Book of the Black', lab: 'dc', entry: 'bn-crypts-book', look: 'Tap Book of the Black in your hand, PLAY IT, then ↶ Undo at the top right.' }],
      },
      {
        title: 'The Black Lantern flip and the draft',
        was: 'The flip closed itself after 3.4 s; in the draft a tapped hero’s cover waited 160 ms and grew over 320 ms; the side switch read “FRONT · FIRESTORM”.',
        what: 'The flip waits for TO YOUR HAND; the cover grows at once (220 ms) with its picture loaded while the rack deals; the switch names the front alone.',
        tries: [
          { label: 'The flip', lab: 'dc', entry: 'bn-rise', look: 'Run: the takeover stays until TO YOUR HAND.' },
          { label: 'The draft', lab: 'dc', entry: 'bn-draft', look: 'Tap a hero on the rack: its cover is there at once.' },
        ],
      },
    ],
  },
  {
    decision: 266, hash: 'cce9efc', date: '2026-11-06',
    subject: 'Blackest Night redone as a graveyard set (#265), with design’s screens and motion',
    changes: [
      {
        title: 'The lobby',
        was: 'The base set’s lobby had two rows for Blackest Night and a Dealt | Draft switch; JLD was a set picked in the same rows.',
        what: 'BASE GAME or JUSTICE LEAGUE DARK; expansions are added to the base game on a shelf; HERO DRAFT and OPEN ROOM are switches (no HERO DRAFT with JLD). Seats say HOST, VIA OPEN ROOMS or AWAY.',
        tries: [
          { label: 'Host', lab: 'dc', entry: 'bn-lobby', look: 'The shelf with Blackest Night added (✓), the three coming-soon tiles, HERO DRAFT on, the seats in two columns.' },
          { label: 'Justice League Dark', lab: 'dc', entry: 'bn-lobby-jld', look: 'LENGTH instead of the shelf, and no HERO DRAFT switch.' },
          { label: 'A guest', lab: 'dc', entry: 'bn-lobby-guest', look: 'The same lobby read-only, at 55%: “The host adds sets”, THE HOST STARTS.' },
        ],
      },
      {
        title: 'The hero draft',
        was: 'Every hero was laid out in a grid, and the deal had no motion.',
        what: 'Players + 1 heroes deal onto a rack (one goes back in the box), pick panels across the top, one big cover. A tap grows the cover out of the hero; PICK slams PICKED!, the cover shrinks into your panel, the hero is stamped and the next panel lifts.',
        tries: [{ label: 'Your pick', lab: 'dc', entry: 'bn-draft', look: 'The five heroes fly in from the right turning face up; tap Aquaman (the cover grows from his card), then PICK: PICKED!, YOU stamped on him, Jo’s panel lifts.' }],
      },
      {
        title: 'The discard pile, Threshold and Rise',
        was: 'Rise was a chip over the table and Threshold showed nowhere.',
        what: 'A rail under the hand: the discard gauge (pips against the line, THRESHOLD ON in gold, RISE N) and the Crypt count. Tap the gauge for the pile with RISE on each Rise card. When Threshold comes on, the gold floods the gauge and each Threshold tag in your hand turns gold in turn.',
        tries: [
          { label: 'Threshold off, then on', lab: 'dc', entry: 'bn-surveil', look: 'Run: Ganthet fills the pile past 7: the gauge’s seventh pip pops, gold floods left to right, THRESHOLD ON slams, the hand’s tags turn gold.' },
          { label: 'Rise', lab: 'dc', entry: 'bn-rise', look: 'Run: pay for Rise with a card, RISE! rings on the table, then Martian Manhunter is destroyed and you get the BLACK LANTERN! takeover.' },
        ],
      },
      {
        title: 'Surveil',
        was: 'Surveil was two plain choices from a list.',
        what: 'The top cards deal out numbered (1 is the top); tap one to arc it into the ink tray (your discard pile), tap it again to bring it back, ◀ ▶ to set the order; the payoff and the pips count up. DONE slides the rest into the deck.',
        tries: [{ label: 'Surveil 3', lab: 'dc', entry: 'bn-surveil-screen', look: 'Run: three cards turn up; tap The Spectre: it arcs into the tray, lands tilted, +1, Threshold switches on.' }],
      },
      {
        title: 'Playing from a Crypt',
        was: 'A plain list of cards.',
        what: 'A yard of headstones, one per player, each Crypt fanned in its stone. The chosen card lifts on a violet beam; PLAY sends it up to your table, and it drops back into its stone when it has resolved.',
        tries: [
          { label: 'Book of the Black', lab: 'dc', entry: 'bn-crypts-book', look: 'Run: the stones rise and fan in; tap Black Lantern Firestorm: the beam grows, the rest dim; PLAY.' },
          { label: 'Kid Eternity', lab: 'dc', entry: 'bn-crypts-kid', look: 'Only Heroes can be picked; the rest say why across them.' },
        ],
      },
      {
        title: 'The Black Lantern flip, the Crypt and the end',
        was: 'A flip and the Crypt showed only in the log and the score.',
        what: 'Your own flip is a takeover (the card turns to its Black Lantern side); anyone else’s is a lantern band under the strip. Seats show Crypt counts, Your cards has a Crypt tab, and the end adds CRYPT to the count.',
        tries: [
          { label: 'Someone else’s flip', lab: 'dc', entry: 'bn-rose', look: 'Run: Sam’s Hawk is destroyed: the band drops, SAM’S HAWK ROSE, and slides back up.' },
          { label: 'The end', lab: 'dc', entry: 'bn-end', look: 'DECK / CRYPT / WEAK / VILL. / VP, the Crypt’s VP in its own chip.' },
        ],
      },
      // #265, in the same commit: the graveyard set's rules
      {
        title: 'Rise, and a Black Lantern back',
        was: 'Blackest Night’s first version had Madness, Cycling and Flashback, two paid with Power.',
        what: 'A Rise card in your discard pile can be played from it: discard a card from your hand to pay, then it’s destroyed. Five Hero cards are fallen heroes: destroyed, they flip to their Black Lantern side and come back to your hand.',
        tries: [{ label: 'Rise', lab: 'dc', entry: 'bn-rise', look: 'Run: RISE on Martian Manhunter (from the discard pile), discard the Punch: +2 and a card, Hawkman +1, then he comes back to your hand as Black Lantern Martian Manhunter.' }],
      },
      {
        title: 'Surveil and Threshold',
        was: 'Nothing cared how full your discard pile was.',
        what: 'Surveil looks at the top cards of your deck and puts any of them into your discard pile. Threshold cards do more once the pile holds 7 cards.',
        tries: [{ label: 'Surveil, then Threshold', lab: 'dc', entry: 'bn-surveil', look: 'Run: Ganthet puts three cards in the pile (+3), then Cyborg Superman, past the line, draws two.' }],
      },
      {
        title: 'The Crypt',
        was: 'A destroyed card was gone, with its VP.',
        what: 'With Blackest Night a card you destroy goes to your Crypt and still scores; a Weakness goes back to its stack. Deadman draws on the first one each turn.',
        tries: [{ label: 'The Crypt', lab: 'dc', entry: 'bn-crypt', look: 'Run: the Battery destroys Super Strength (to the Crypt, Deadman draws), then Hawk destroys Blue Beetle, who flips.' }],
      },
    ],
  },
  {
    decision: 264, hash: '22f904e', date: '2026-11-05',
    subject: 'Blackest Night: our own expansion for the base set (discard and destroy), two heroes and a hero draft',
    changes: [
      {
        title: 'The hero draft',
        was: 'The base set dealt each player a hero at random, and The Flash went first.',
        what: 'With Blackest Night, or HERO DRAFT in the base set’s lobby, every hero is laid out face up and each picks one in turn. The order across the top says where each will play: the first to pick plays last. Then HEROES DRAFTED!',
        tries: [{ label: 'Your pick', lab: 'dc', entry: 'bn-draft', look: 'Hide the panel: Jo, Priya and Sam pick for themselves, each tile dimming with their name. Tap a hero to read it under the grid, then PICK it: HEROES DRAFTED! with your hero.' }],
      },
      {
        title: 'Madness, Cycling and Flashback',
        was: 'The base set had nothing to do with a card you discarded but leave it there.',
        what: 'A Madness card discarded on your turn is played straight away; on a foe’s turn it goes back into your hand. Cycling and Flashback are chips over the table: Cycling discards the card from your hand and draws; Flashback plays it from your discard pile, then destroys it. Dashed until you have the Power.',
        // replaced the same day by the redesign (#265): its lab situations are gone
        tries: [],
        links: [{ label: 'Solo test mode', href: '/', look: 'Replaced the same day by #265 (Rise, Surveil, Threshold): see that entry.' }],
      },
      {
        title: 'Blackest Night in the lobby',
        was: 'The base set had no options.',
        what: 'Two rows under the set: NO EXPANSION | BLACKEST NIGHT, and HEROES DEALT | HERO DRAFT (always the draft with Blackest Night). 46 cards go into the main deck; Black Hand, Mongul and Nekron are always among the Super-Villains.',
        tries: [],
        links: [{ label: 'Solo test mode', href: '/', look: 'Development tools › Solo test mode, DC Deck-Building: pick BLACKEST NIGHT and START. The draft comes first.' }],
      },
    ],
  },
  {
    decision: 263, hash: 'beac559', date: '2026-11-05',
    subject: 'Development tools: the tutorials and Report an issue for everyone, the rest behind the approval password',
    changes: [
      {
        title: 'Development tools, for everyone and for the owner',
        was: 'Anyone opening Development tools saw every tool: solo test mode, the labs, the size switch and the rest, with the tutorials and Report an issue in among them.',
        what: 'The tutorials and Report an issue come first, and they’re all anyone sees. The rest shows on a phone with the approval password: give it in Owner’s tools at the foot of the page, or approve an issue with it. “Hide the owner’s tools” forgets it.',
        tries: [],
        links: [{ label: 'Home', href: '/', look: 'Tap Development tools: Tutorials, Report an issue, then Owner’s tools. Enter the approval password and the rest appears (the check needs the live site, not the local dev server).' }],
      },
    ],
  },
  {
    decision: 262, hash: 'faf2a92', date: '2026-11-05',
    subject: 'Tutorials: the DC game in two parts, and Middle-earth’s part two, each played to the end',
    changes: [
      {
        title: 'Learn the DC Deck-Building Game',
        was: 'Tutorials had only Duel for Middle-earth; the DC game, either set, had none.',
        what: 'One tutorial in two parts on the real screens: the base set (play, Play All, buy, the Kick stack, END TURN, Priya’s Bane blocked with Lasso of Truth, the shuffle), then a night table for Justice League Dark (Mystic Ritual and Surge, Sealed Defense’s Transform, the score pile). The guide is a Newsstand paper card, dark in the night edition.',
        tries: [],
        links: [
          { label: 'The tutorial', href: '#/tutorials/dc', look: 'Follow it through: tap only what’s lit. When Priya plays Bane, block with the Lasso. After her turn, the recap shows first and the guide waits until it’s gone. In the second part, Transform Sealed Defense and tap the takeover’s INTO YOUR HAND: the guide waits for it too.' },
        ],
      },
      {
        title: 'Middle-earth: chapters II and III',
        was: 'The tutorial stopped in chapter I: chains, Alliances, Landmarks, purple cards and the danger strip were only described.',
        what: 'Part two plays them: a red card free by the sword chain, a second Hobbits card free by the pot and its Alliance tokens, Minas Tirith built, then chapter III one Region short with the strip up, a purple card, and the red card that takes Rhovanion and wins.',
        tries: [],
        links: [{ label: 'Part two', href: '#/tutorials/lotr/2', look: 'Follow it to the win. At the Landmark step the guide lights the Landmarks tab, then Minas Tirith, then Build; at 375 × 667 the views button and its list first.' }],
      },
      {
        title: 'DC: going further, both sets',
        was: 'Part one taught a turn; Locations, destroying, Super-Villains, First Appearances, the end and Justice League Dark’s Ongoing, Seal, Revert, Weaknesses and Nemeses were only mentioned or missing.',
        what: 'Part two plays them, later in a game: the Watchtower, Heat Vision destroying a Vulnerability, Ra’s al Ghul and then Lex Luthor defeated (his First Appearance in between), the game ending and the final count; then Myrra, a Line-Up Seal, Shazam! Reverting, a Weakness sent back and Hecate’s Reward.',
        tries: [],
        links: [{ label: 'Part two', href: '#/tutorials/dc/2', look: 'When Lex Luthor appears, the guide steps aside: tap OK, and it explains. After Lex falls, END TURN ends the game; the final count plays, then the guide comes back over the end screen.' }],
      },
    ],
  },
  {
    decision: 260, hash: 'fb186c4', date: '2026-11-05',
    subject: 'Open rooms, as design drew it: the pill on Home, the room tickets, and the List switch in every lobby',
    changes: [
      {
        title: 'Listing a lobby',
        was: 'The host had a small List pill floating over the lobby’s top bar, and nobody else could tell the room was listed.',
        what: 'The host’s “List in Open rooms” switch is the first row above the lobby’s settings, with a line on what it does; once on, everyone sees a Listed chip after the lobby’s name and the other players a read-only row. A full room says “Full · not listed” and comes back by itself when a seat frees; the switch is off again after the game starts.',
        tries: [],
        links: [{ label: 'Home', href: '#/', look: 'Make a room (any game) and turn the switch on: the knob slides and the Listed chip comes in after “Lobby”. Join from a second phone: it sees the chip and “Sam listed this room”. In 7 Wonders Duel, DC, The Rework and Middle-earth the parts are in the game’s own face.' }],
      },
      {
        title: 'Finding and joining an open room',
        was: 'Home’s line said “or see open rooms (1)” as an underlined link, and the list was plain rows with the room code.',
        what: 'The place card’s helper line ends in a pill with the newest three hosts and “N open”. The list is tickets in the place card’s shape, the game’s colour on the stub; a room that starts, fills or is unlisted turns dark, says why and folds away. A tap opens Join with the room named and its code arriving left to right. With none open, an empty dashed ticket and “Enter a room code”.',
        tries: [],
        links: [{ label: 'Home', href: '#/', look: 'With a room listed on another phone, tap the pill, then the ticket: Join shows “Sam’s room” and the code fills in. Unlist it while the list is open on the other phone: the ticket says “No longer listed”, holds, then collapses to none open.' }],
      },
    ],
  },
  {
    decision: 257, hash: 'e00c62f', date: '2026-11-05',
    subject: 'Tutorials: Development tools lists every game, Duel for Middle-earth’s built',
    changes: [
      {
        title: 'Learn Duel for Middle-earth',
        was: 'No game had a tutorial: only rules sheets, in a different shape in each game.',
        what: 'A guided chapter I on the real screens against a scripted Priya: 21 steps, the table dimmed round what each one points at, four moves of yours (only the lit card or button works), then Play on. It remembers where you left it.',
        tries: [],
        links: [
          { label: 'The tutorial', href: '#/tutorials/lotr', look: 'Next through the sky (Races, Regions, the Quest), watch Priya’s first move, then play the lit cards. Tap outside the lit spot: the panel shakes and nothing happens. Exit at any step, open it again from the list: it carries on there.' },
          { label: 'The list', href: '#/tutorials', look: 'Every game, Middle-earth first with where you left it; Start it over clears it.' },
        ],
      },
    ],
  },
  {
    decision: 239, hash: 'ddb9c46', date: '2026-11-03',
    subject: 'DC: taunts and memes, 24 emotes per hero; the emote picker greys nothing, emotes are smaller, your own come from your hero’s disc',
    changes: [
      {
        title: 'Taunts and memes: 24 per hero',
        was: 'Each hero had 8 emotes.',
        what: 'Each hero now has 24: the 8 reactions, 8 taunts (Point & laugh, Sip, Popcorn, Too slow, Bye-bye, Big brain, Loser L, Shades) and 8 memes (Skill issue, Ratio, Let him cook, +1000 aura, Sus, NPC, Big W, Mewing), drawn as that hero. The tray has REACT | TAUNT | MEME tabs and remembers the last one; one 3 s cooldown covers all three. A taunt plays out of your seat like an emote, as a small picture tile.',
        tries: [
          { label: 'Taunts from the table', lab: 'dc', entry: 'talk-taunts', look: 'Run. Sam (Batman) sends LET HIM COOK, Priya (Aquaman) RATIO, Jo (The Flash) POPCORN: three tiles out of their seats, each that hero.' },
          { label: 'Your own', lab: 'dc', entry: 'talk-taunts', look: 'Hold YOU, tap TAUNT, then MEME: 8 in each, all Cyborg. Send one; close the tray and hold YOU again: it opens on the tab you used.' },
          { label: 'At night', lab: 'jld', entry: 'jld-talk', look: 'Hold YOU: Madame Xanadu’s taunts and memes are there too.' },
        ],
      },
      {
        title: 'No grey behind the picker',
        was: 'Holding YOU opened the picker and greyed the whole game except the seats’ row.',
        what: 'The game stays as it is behind the tray. Tapping anywhere outside it still closes it.',
        tries: [
          { label: 'Hold YOU', lab: 'dc', entry: 'talk-emote', look: 'Run, then hold YOU (top left) until the tray rises: your hand above it isn’t greyed. Tap your hand: the tray closes.' },
        ],
      },
      {
        title: 'Smaller emotes',
        was: 'An emote was a big burst, about 40% of the screen’s width, covering a lot of the table.',
        what: 'They’re three quarters of that size.',
        tries: [
          { label: 'Sam laughs', lab: 'dc', entry: 'talk-emote', look: 'Run. Batman’s laugh is smaller than before and covers less of your hand’s header.' },
          { label: 'Several at once', lab: 'dc', entry: 'talk-several', look: 'Run. Three emotes at once still fit beside each other.' },
        ],
      },
      {
        title: 'Your own messages come from you',
        was: 'On your turn your own short message popped from YOU in the top left corner, not from your hero’s disc by LOG. A message sent with the keyboard up could land in the wrong place.',
        what: 'While your hero’s disc is on the strip (your turn), your own bubbles and emotes come from it; otherwise from YOU. A message sent with the keyboard up comes from your seat too.',
        tries: [
          { label: 'On your phone', lab: 'dc', entry: 'talk-mine', look: 'Run. “Robin is mine” pops from your hero’s disc at the right, beside LOG. Then Sam’s “Not today” from his disc.' },
          { label: 'On Sam’s phone', lab: 'dc', entry: 'talk-mine-theirs', look: 'Run. Watching as Sam: your message pops from your gold pill (whose turn it is), his from YOU at his left, and his LOG counts yours. (The lab names your seat “You”, so both say YOU; in a game it’s your name.)' },
        ],
      },
    ],
  },
  {
    decision: 236, hash: '38dd9bc', date: '2026-11-03',
    subject: 'DC: hero emotes for all 18 heroes and in-game chat, a chime when you’re needed, Play All smooth through a draw and its count landing with its tag, a gained card flies upright, your hand while Black Manta asks',
    changes: [
      {
        title: 'Every hero’s own emotes',
        was: 'Only Batman’s 8 were drawn; every other hero showed design’s stand-in (the burst, their picture, the word).',
        what: 'Design drew all 18 heroes, base set and Justice League Dark: each has their own face, hair, costume and hands in the same 8 poses.',
        tries: [
          { label: 'Several at once', lab: 'dc', entry: 'talk-several', look: 'Run. Sam is Batman, Priya Aquaman, Jo The Flash, Deepika’s bubble Green Lantern’s colour: each emote is that hero.' },
          { label: 'At night', lab: 'jld', entry: 'jld-talk', look: 'Run. Sam plays Ragman: his WOW! is Ragman, hood, wraps and patches.' },
          { label: 'Your own', lab: 'jld', entry: 'jld-talk', look: 'Hold YOU (Madame Xanadu): the tray shows her 8.' },
        ],
      },
      {
        title: 'A chime when you’re needed',
        was: 'Nothing told you when it was your go, unless you were looking.',
        what: 'Three rising notes when your turn begins; two higher ones when an attack is coming to you or a question is waiting for you that you didn’t cause. Not for a question from a card you just played. Your phone plays sound only after you’ve tapped once, and not on silent.',
        tries: [
          { label: 'Your turn begins', lab: 'dc', entry: 'your-turn', look: 'Turn the sound up. Run: as Jo’s turn ends and yours begins, three rising notes.' },
          { label: 'An attack', lab: 'dc', entry: 'attack-block', look: 'Run: as Bane’s INCOMING! comes up, two quick high notes.' },
        ],
      },
      {
        title: 'Play All through a draw',
        was: 'When Play All drew cards (Kid Flash, The Watchtower), the hand stood still for about two seconds while everything else finished, then the new cards came in slowly one by one.',
        what: 'Drawn cards are dealt in faster during Play All, and each is played as soon as it’s face up, while the next is still being dealt. The pause after a draw is about half what it was. A card that asks something still waits until every card has landed.',
        tries: [
          { label: 'Play All', lab: 'dc', entry: 'play-all', look: 'Tap PLAY ALL. After Kid Flash, two cards fly in from your deck and flip; the first is played as soon as it’s face up, with no long stop. The Penguin still goes last.' },
        ],
      },
      {
        title: 'Your hand while Black Manta asks',
        was: 'Defeating the Super-Villain before Black Manta: as your turn ended, Manta asked you to destroy your discarded card or discard your hand, and looking at your cards showed PLAYED (empty), your deck and discard, not your hand.',
        what: 'While your turn is ending, YOUR CARDS shows your new hand.',
        tries: [
          { label: 'Black Manta appears', lab: 'dc', entry: 'manta-fa', look: 'Run, tap YOUR CALL, then ← Look at the table and Your hand (bottom right): HAND shows the 5 cards you drew, so you can see what DISCARD YOUR HAND would cost.' },
        ],
      },
      {
        title: 'Hero emotes',
        was: 'There was no way to react at the table.',
        what: 'Hold YOU on the seats’ row: a ring fills, then a tray of your hero’s 8 emotes rises. Tap one and it pops out of your seat on every phone for about 2 s, with your name under it and a ring on your seat; then the tray greys and counts 3 s back. Batman’s 8 are drawn, and for now every hero uses them until design draws the rest. Emotes play over everything, an attack and the final count included, and never take a tap.',
        tries: [
          { label: 'Sam laughs', lab: 'dc', entry: 'talk-emote', look: 'Run. Batman’s laugh grows out of Sam’s disc, hangs under it with SAM under it and a yellow ring on his disc, then goes back in. Then hold YOU (top left): a gold ring fills, the tray rises; tap GG. It plays from your seat, and the tray greys and counts 3, 2, 1.' },
          { label: 'Several at once', lab: 'dc', entry: 'talk-several', look: 'Run. Three emotes 300 apart, smaller than one alone: Priya’s beside Sam’s, Jo’s a row lower, and Deepika’s bubble under them. Each points back at its seat.' },
          { label: 'Over an attack', lab: 'dc', entry: 'talk-attack', look: 'Run. Sam’s Bane takes over your screen, then his COME ON! and Priya’s “Ouch.” play over it, clear of BLOCK and TAKE IT.' },
          { label: 'At night', lab: 'jld', entry: 'jld-talk', look: 'Run. Sam (Ragman) sends WOW!, then Priya and Sam bubbles; Sam’s hangs under his emote.' },
        ],
      },
      {
        title: 'Chat in the LOG sheet',
        was: 'No chat.',
        what: 'LOG opens a sheet with LOG | CHAT tabs. CHAT has the messages (yours on the right in gold), split by turn, nine quick phrases that send at once, and a box. A message of 40 characters or fewer also pops as a bubble over the sender’s seat for 3 s; every other phone’s LOG gets a red count. The sheet opens on CHAT when something’s unread.',
        tries: [
          { label: 'A bubble and a long message', lab: 'dc', entry: 'talk-bubble', look: 'Run. Priya’s “Don’t buy that!” pops from her disc and LOG shows a red 1 that pops; Jo’s long message makes it 2, with no bubble. Tap LOG: it opens on CHAT with both. Tap a phrase, or type and SEND: yours sit on the right.' },
        ],
      },
      {
        title: 'Muting',
        was: 'Nothing to mute.',
        what: 'Tap a player’s seat: MUTE <NAME> at the top hides their emotes and bubbles (their messages still land in CHAT, without the badge), and their disc gets a slashed balloon. The menu (tap YOU) has TABLE TALK: Emotes and Chat bubbles for everyone. Saved on this phone, for every game.',
        tries: [
          { label: 'Mute Priya', lab: 'dc', entry: 'talk-bubble', look: 'Before Run, tap Priya’s disc and switch MUTE PRIYA on; close. Run: no bubble from Priya and no badge for her; Jo’s long message makes the badge 1. Switch it off again afterwards.' },
        ],
      },
      {
        title: 'The Play All count lands with its tag',
        was: 'During Play All, a card worth several Power (+5) made the count, and TO THE RACK’s number, count up one at a time after its tag had already landed, so the button lagged behind.',
        what: 'The count and the button roll straight to the new number as the tag lands.',
        tries: [
          { label: 'Play All', lab: 'dc', entry: 'play-all', look: 'Tap PLAY ALL. As each +N POWER tag reaches the star, the star and RACK · N → change together, in one roll; a +5 goes straight to its total.' },
        ],
      },
      {
        title: 'A gained card flies upright',
        was: 'A card gained rather than bought (Dark Knight, Cheetah, Princess Diana) flew from its Line-Up row as the row itself, squeezed sideways.',
        what: 'It flies as a card, upright, from the middle of its row, as a watched buy does.',
        tries: [
          { label: 'Sam plays Dark Knight', lab: 'dc', entry: 'gain-watched', look: 'Run. Utility Belt and the Batmobile leave their rows as upright cards and fly to Sam’s seat.' },
        ],
      },
    ],
  },
  {
    decision: 235, hash: 'f0ae7ee', date: '2026-11-03',
    subject: 'DC: the host’s Skip appears only after 30 s away, the log says who skipped whom, the lobby’s room code fits small phones, and you can look away from an attack',
    changes: [
      {
        title: 'Look away from an attack',
        was: 'An attack covered the whole screen until you blocked or took it: you couldn’t check your hand or the table first.',
        what: 'Every attack screen (choosing a Defense, INCOMING! on its way, the hit) has ← LOOK AT THE TABLE at the top, as a choice does. The table shows underneath, with a gold ▶ BACK TO YOUR CALL · <CARD> pill to return. Looking answers nothing: the others still wait for you.',
        tries: [
          { label: 'Block it', lab: 'dc', entry: 'attack-block', look: 'Run. On INCOMING!, tap ← LOOK AT THE TABLE: Sam’s turn and the rack show, with ▶ BACK TO YOUR CALL · BANE above the bar. Tap it: the attack is back, BLOCK still there.' },
          { label: 'No Defense, Priya deciding', lab: 'dc', entry: 'attack-no-defense', look: 'Untick Others answer and Run. Look at the table, then back: the same INCOMING! returns.' },
          { label: 'A hit', lab: 'dc', entry: 'attack-take', look: 'Run. Look at the table from Scarecrow’s screen, then BACK TO YOUR CALL · SCARECROW.' },
        ],
      },
      {
        title: 'Skip waits 30 s, and is logged',
        was: 'Players were skipped at random. The host’s Skip appeared the instant the turn’s player closed their phone, even for a second, and at night it sat on the ribbon’s “Tap to spread it out” line: a tap meant for the ribbon, or for the bottom bar as the button came in, ended their turn.',
        what: 'Skip shows only once the player has been away 30 s without a break, so closing a phone for a moment never brings it up. A skip now goes in the log (“Ann skipped Sam’s turn (away)”): if a turn still goes missing, the log says whether Skip did it.',
        tries: [
          { label: 'Sam skipped', lab: 'dc', entry: 'skipped', look: 'Run. Sam plays Punch, then his turn ends and it’s Priya’s. Tap LOG: the last lines should say you skipped Sam’s turn (away). (The 30 s wait needs phones: in a game, close the turn player’s phone; the host’s Skip should come only after half a minute.)' },
        ],
      },
      {
        title: 'The lobby’s room code fits',
        was: 'On smaller phones the big room code in the DC lobby ran off the edge of its box: six letters at full size are wider than a 375-wide phone has room for.',
        what: 'The code is as big as it fits: full size on a big phone, a little smaller on an iPhone 14, smaller again on an SE. The box stays the same height.',
        tries: [],
        links: [{ label: 'A DC room', href: '/', look: 'Tap DC Deck-Building, give a name and Create room. The whole code should sit inside the white box with room each side, on any phone; wide letters (W, M) shrink it a bit more.' }],
      },
    ],
  },
  {
    decision: 234, hash: 'b9d159d', date: '2026-11-03',
    subject: 'DC: Play All one card at a time again, revealed hands shown, the recap and news at once, a watched buy flies as a card, a hit that did nothing says so, an attack you closed never comes back, away players always waited for, a watching phone that lost its connection reconnects, the ribbon’s newest card inside it',
    changes: [
      {
        title: 'Play All keeps your hand',
        was: 'Since the last change Play All played your whole hand in one move: every card left your hand at once, and a card drawn on the way was dealt and played in the same breath, which looked broken.',
        what: 'One card at a time again, each starting 0.3 s after the last while that one is still flying (not cut short), so your hand empties card by card and the Power ticks up as each lands. Cards drawn on the way are dealt in, face down then turned over, before they’re played. A card that asks something goes last. Undo takes back one card.',
        tries: [
          { label: 'Play All', lab: 'dc', entry: 'play-all', look: 'Tap PLAY ALL. Your hand should stay, losing one card at a time: The Watchtower, Punch, Kick, Kid Flash, Vulnerability. Then the two cards they drew are dealt in and played, and The Penguin last. The Power should tick up card by card to 10.' },
        ],
      },
      {
        title: 'It didn’t affect you',
        was: 'An attack that hit you but had nothing to do to your cards (Bane with an empty hand) just ended, with nothing to say so.',
        what: 'Once it’s over, WHAT HAPPENED TO YOU says “Bane didn’t affect you.” under whose card it was.',
        tries: [
          { label: 'Bane, your hand empty', lab: 'dc', entry: 'untouched', look: 'Run and tap TAKE IT. A moment later the panel should say SAM’S BANE, Bane didn’t affect you., with Bane’s picture. Tap OK.' },
        ],
      },
      {
        title: 'An attack you closed doesn’t come back',
        was: 'Closing Scarecrow quickly while others were still blocking or choosing, it sometimes came up a second time.',
        what: 'The screen counted how many hit popups to skip, and the count came apart when the other phones’ answers arrived out of step. It now remembers which attack you closed, so neither it nor its hit shows again. Not reproduced in the lab (one table can’t race): try it in a game.',
        tries: [
          { label: 'No Defense, Priya deciding', lab: 'dc', entry: 'attack-no-defense', look: 'Run and tap TAKE IT as soon as you can. The attack should go and not come back as Priya answers; then your choice of card to discard.' },
        ],
      },
      {
        title: 'Away players are always waited for',
        was: 'After 30 s the host’s phone answered for an away player out of their turn (no Defense, the fewest cards, the first option), so The Joker’s pass was chosen for them.',
        what: 'Nothing is decided for an away player any more: the game waits for them to come back. The lines that counted down now say they’re away and the game is waiting. On their own turn the host can still press Skip.',
        tries: [
          { label: 'No Defense, Priya deciding', lab: 'dc', entry: 'attack-no-defense', look: 'Untick Others answer and Run. Under the attack, Priya’s line should say she’s deciding, with no countdown. (Away needs two phones: in a game, close one during an attack and the others should wait with no timer.)' },
        ],
      },
      {
        title: 'A watching phone that lost its connection',
        was: 'One player’s phone kept showing someone else’s turn while everyone else saw it was his, until he closed and reopened the app: his connection had died without the phone noticing, and as he was only watching he wrote nothing, so the last fix never fired.',
        what: 'Every open app now checks every 20 s that the server still answers. If it doesn’t within 6 s, the phone reconnects and the room comes back up to date by itself. In every game. Nothing to see in a lab: try it on phones.',
        tries: [
          { label: 'Your turn begins', lab: 'dc', entry: 'your-turn', look: 'The lab has no connection to lose: this only checks the hand-over still plays as before. The real check is a game where a phone sat on the lock screen for a while comes back and catches up within about 20 s.' },
        ],
      },
      {
        title: 'Revealed hands are shown',
        was: 'Sinestro appearing (and Deathstroke, Parallax, The Anti-Monitor) said each player revealed their hand, but nobody saw anyone’s hand; nor Darkseid’s revealed Villain, Brainiac’s card from each hand, Sinestro’s top of the main deck or Klarion’s top 3.',
        what: 'A panel shows every revealed hand, a row per player, the cards that count ringed in gold with what they count for (Hero, Discarded) and the rest dimmed. The single cards show in the panel used for cards turned over. Every card in both sets that reveals something was checked.',
        tries: [
          { label: 'Sinestro appears', lab: 'dc', entry: 'sinestro-fa', look: 'Run, then tap OK on Sinestro. A panel should show SINESTRO · REVEALED with four rows (your hand, Sam’s, Priya’s, Jo’s); Robin, Green Arrow and Man of Steel ringed in gold with Hero under them, everything else dimmed.' },
          { label: 'Parallax appears', lab: 'dc', entry: 'parallax-fa', look: 'Run, then tap OK on Parallax. PARALLAX · REVEALED should show every hand, the cards costing 2 or less ringed and marked Discarded; only after it has gone, WHAT HAPPENED TO YOU lists your discards.' },
          { label: 'Darkseid appears', lab: 'dc', entry: 'darkseid-fa', look: 'Run, then tap OK on Darkseid. DARKSEID · REVEALED should show the Villain each of you, Sam and Jo revealed (The Penguin, The Penguin, Harley Quinn), each marked A Villain: no discard. Priya has none and discards two.' },
          { label: 'Sam plays Brainiac', lab: 'dc', entry: 'brainiac-play', look: 'Run. BRAINIAC · REVEALED should show the card taken from each hand: your Kick and Priya’s Robin marked Played, Jo’s Watchtower marked A Location: not played. Then Sam plays Kick and Robin.' },
          { label: 'You play Sinestro', lab: 'dc', entry: 'sinestro-play', look: 'Tap Sinestro in your hand, then PLAY. SINESTRO REVEALS should show THE MAIN DECK: Robin, marked A Hero: +3 Power, destroyed, and your Power go up by 3.' },
          { label: 'Klarion', lab: 'jld', entry: 'jld-klarion', look: 'Run. KLARION REVEALS should show your top 3 cards (on every phone: watch as Sam to check), then your choice of one costing 3 or less to draw.' },
        ],
      },
      {
        title: 'The recap and the news come at once',
        was: 'SAM’S LAST TURN and WHAT HAPPENED TO YOU waited for all the motion on screen to finish, then another second, so they came well after the moment.',
        what: 'The recap shows as soon as the turn changes. The panel of what was done to you waits only for the motion that did it, 1.2 s at most, and never covers cards being shown.',
        tries: [
          { label: 'Sam buys two', lab: 'dc', entry: 'recap', look: 'Run. SAM’S LAST TURN should drop in the moment Sam’s turn ends, not a few seconds later.' },
          { label: 'Bane, your hand empty', lab: 'dc', entry: 'untouched', look: 'Run and tap TAKE IT: the panel should follow within about a second.' },
        ],
      },
      {
        title: 'A watched buy flies as a card',
        was: 'Watching someone buy from the Line-Up, the row they bought flew to their seat or the ribbon’s BOUGHT slot still as a row, squeezed flat and sideways.',
        what: 'The row says BOUGHT! where it is, then the card itself, upright, flies from it to them.',
        tries: [
          { label: 'Watch someone buy', lab: 'dc', entry: 'watch-buy', look: 'Run. X-Ray Vision’s row should stamp BOUGHT!, then an upright X-Ray Vision card should fly from it into the BOUGHT slot on the ribbon, not the flat row.' },
        ],
      },
      {
        title: 'The ribbon’s newest card stays inside it',
        was: 'Watching another player’s turn, the newest card on the ribbon (gold ring) poked out a little below the band.',
        what: 'That card is a touch smaller (86 high, not 96), so tilted and ringed it fits inside the band.',
        tries: [
          { label: 'The ribbon and the log', lab: 'dc', entry: 'ribbon', look: 'Run and watch Sam play. The gold-ringed newest card should sit inside the dark band, nothing showing below its gold edge.' },
          { label: 'Justice League Dark’s ribbon', lab: 'jld', entry: 'jld-watch-ribbon', look: 'Run. The newest card on the ribbon should sit inside the band.' },
        ],
      },
    ],
  },
  {
    decision: 233, hash: '8ad9742', date: '2026-11-03',
    subject: 'DC: long names on the top bar are condensed to fit, LOG stays on it, a tap anywhere on the recap closes it, and the final count holds its gold chips',
    changes: [
      {
        title: 'Long names condensed; LOG stays on the top bar',
        was: 'Watching, with You’re next showing, a long name on the seat whose turn it is pushed LOG off the right of the screen.',
        what: 'A name on the top bar is condensed to the room it has: its type shrinks a little, then its letters are squeezed narrower, so CHARLOTTE shows whole even at 375 wide; only a name too long even for that is cut. The turn’s seat is the one that gives way, so You’re next and LOG always show. Justice League Dark’s seats drop the ▶ under 400 wide (the light border says whose turn it is) to leave the name the room.',
        tries: [
          { label: 'Jo’s turn, you’re next', lab: 'dc', entry: 'your-turn', look: 'Before Run: the top bar should read YOU, two discs, ▶ JO, You’re next, then LOG, all on the screen. Jo is short: the real check is a game with a long name (Charlotte) on a narrow phone, where it should be squeezed but whole.' },
        ],
      },
      {
        title: 'Time to read the gold chips',
        was: 'In the final count, a +5 UTILITY BELT or +6 BIZARRO chip was up for under a second before the next kind of card was counted.',
        what: 'A kind of card with a chip in anyone’s row stays up 2.2 s longer: the cards and the VP come in as before, then the chip holds, about 3 s in all.',
        tries: [
          { label: 'The end', lab: 'dc', entry: 'the-end', look: 'Run. During EQUIPMENT & SUPER POWERS and then WEAKNESSES, the gold chip in your row should stay long enough to read before the next kind is counted.' },
        ],
      },
      {
        title: 'Tap anywhere on the recap to close it',
        was: 'On a phone, tapping SAM’S LAST TURN away from its corner could do nothing.',
        what: 'A button covers the whole recap, so a tap anywhere on it (its title, its cards, the gaps) closes it.',
        tries: [
          { label: 'Sam buys two', lab: 'dc', entry: 'recap', look: 'Run. When SAM’S LAST TURN shows, tap one of its cards, not the corner: it should close.' },
        ],
      },
    ],
  },
  {
    decision: 232, hash: '4cc03d4', date: '2026-11-03',
    subject: 'DC: Play All in rounds, Locations first; the final count names what Bizarro and the +5 cards earned; the recap closes on a tap; answers and writes that went missing',
    changes: [
      {
        title: 'Play All, faster and in time',
        was: 'One card every 420 ms after each write came back, cutting the last card’s flight and Power tag short, so the count jumped. Locations went wherever they were in your hand, and a card that asked something covered the cards still landing.',
        what: 'Every card in hand goes in one move, close behind each other, each +N POWER reaching the count as it lands. A Location goes first, so it draws on the rest. A card that asks something waits until it’s the only one left. The cards drawn on the way are the next round. Undo now takes back a whole round.',
        tries: [
          { label: 'Play All', lab: 'dc', entry: 'play-all', look: 'Tap PLAY ALL. The Watchtower should play first, though it’s last in your hand, then Punch, Kick, Kid Flash and Vulnerability close behind, the Power ticking 1, 2, 3, 4 as each tag lands. The two cards drawn (Punch, Super Strength) play next, and only then The Penguin and its question.' },
        ],
      },
      {
        title: 'What Bizarro and the +5 cards earned',
        was: 'The final count added a Utility Belt’s or Green Arrow’s 5 VP, or Bizarro’s 2 per Weakness, into the total with nothing to say so, and Bizarro’s VP came with the Super-Villains.',
        what: 'As each kind is counted, a card that cashed in gets a gold chip in its row: its picture, +5 UTILITY BELT and why (4 other Equipment). Bizarro’s VP now come with the Weaknesses: +6 BIZARRO, +2 for each Weakness, so that row reads +3 rather than −3.',
        tries: [
          { label: 'The end', lab: 'dc', entry: 'the-end', look: 'Run and watch your row. During EQUIPMENT & SUPER POWERS a gold +5 UTILITY BELT chip should slam in beside the cards, and during WEAKNESSES a +6 BIZARRO chip, with the row’s gain reading +3.' },
        ],
      },
      {
        title: 'The recap closes on a tap',
        was: 'SAM’S LAST TURN said Tap for the log, and a tap opened the log.',
        what: 'It says Tap to close, and a tap closes it. LOG beside the seats still opens the log.',
        tries: [
          { label: 'Sam buys two', lab: 'dc', entry: 'recap', look: 'Run. When SAM’S LAST TURN shows, its corner should say Tap to close; tap it and it goes, with no log opening.' },
        ],
      },
      {
        title: 'The attack doesn’t come back after TAKE IT',
        was: 'Sometimes, after TAKE IT, the attack came up again as the other players answered: your answer hadn’t reached the room (refused while another write of your phone was under way, or lost on the way).',
        what: 'A question you’ve answered is never shown again. If it’s still open afterwards, your phone sends the answer again by itself (three tries, then it asks you again). Not reproduced here: this checks the usual path still works; the real test is a game on phones.',
        tries: [
          { label: 'No Defense, Priya deciding', lab: 'dc', entry: 'attack-no-defense', look: 'Run. INCOMING! comes to you at once; tap TAKE IT. As Priya answers and the attack lands, the attack should not come up again: you go straight on to your choice of card.' },
          { label: 'Scarecrow, TAKE IT', lab: 'dc', entry: 'attack-take', look: 'Run and tap TAKE IT: UGH, a Weakness into your discard, and the attack shown only once.' },
        ],
      },
      {
        title: 'END TURN reaches the other phones',
        was: 'Sometimes END TURN passed the turn on your phone but no one else’s. Most likely the phone’s connection to Firebase had died without anyone noticing (often after the lock screen): Firebase shows your own move at once and holds it until it can send.',
        what: 'If a move isn’t taken by the server within 4 s, or you come back to the app after 10 s away, the phone reconnects and the held move goes through, in every game. Seats may flicker to away for that moment. Nothing to see in a lab: try it on phones, locking one for a while mid-game and then playing on.',
        tries: [
          { label: 'End your turn', lab: 'dc', entry: 'end-turn', look: 'The lab is local, with no connection to lose: this only checks END TURN still hands over as before (your cards swept, the Line-Up refilled, Sam’s turn). The real check is two phones, one locked for a minute before its END TURN.' },
        ],
      },
      {
        title: 'No gap between the log’s turn titles',
        was: 'Scrolling the log on a phone, a thin gap showed above the turn title stuck at the top, with the white text of the rows scrolling through it.',
        what: 'The stuck title now covers a few pixels above itself, which closes the hairline a phone’s rounding left. The lab’s log is too short to scroll: check it in a real game with a few turns logged.',
        tries: [
          { label: 'The ribbon and the log', lab: 'dc', entry: 'ribbon', look: 'Run, then tap LOG beside the seats. The turn title should sit flush at the top of the list; with enough turns to scroll, no rows should show above it.' },
        ],
      },
    ],
  },
  {
    decision: 230, hash: '6f0d682', date: '2026-11-02',
    subject: 'Lord of the Rings: watch the other player choose an Alliance token, and see which one they keep',
    changes: [
      {
        title: 'Which token they took',
        was: 'Two seals flashed over the table and one flew to their bar, too quickly to tell which token it was or what it did.',
        what: 'The token window opens on your phone too while they choose. Then it says what they kept, marks that token and holds it long enough to read, before its seal flies to their bar.',
        tries: [
          { label: 'Priya chooses a token', lab: 'lotr', entry: 'pAlliance', look: 'Run. After the popup the window should open with Priya is choosing and every token readable. About 4 seconds later it should read Priya keeps, with one token ringed and the others dimmed, then its seal flies to Priya’s bar. Run again and tap Look around, then Their choice, to check you can leave and come back; Continue moves on early.' },
        ],
      },
    ],
  },
  {
    decision: 229, hash: 'c205f85', date: '2026-11-02',
    subject: 'DC: the base set’s situations open in the changes lab, and its debugging panel no longer takes the ribbon’s taps',
    changes: [
      {
        title: 'The base set’s ribbon opens',
        was: 'The changes lab only offered the ribbon in Justice League Dark, and in the base set’s lab the debugging panel sat over the top of the screen and took taps meant for the ribbon.',
        what: 'The base set’s situations open here like any other, and its lab has no debugging panel (?dcmotion brings it back). #228’s base-set tries are all in its list now too.',
        tries: [
          { label: 'Open the ribbon', lab: 'dc', entry: 'ribbon', look: 'Run and wait for Sam’s four moves. Tap the dark band across the screen: it opens into the cards in full, numbered in the order played. Tap one to read it and Back: the sheet is still there. Tap WHAT THEY DID for the log, then swipe down or tap above the sheet to close it.' },
        ],
      },
    ],
  },
  {
    decision: 228, hash: '78feb88', date: '2026-11-02',
    subject: 'DC, both sets: attacks you can play on through, Play All, what happened to you, the ribbon, the final count, S23 sizes',
    changes: [
      {
        title: 'Play on while they answer',
        was: 'Your attack froze your turn until every player had answered it.',
        what: 'You keep playing and buying while they answer. END TURN says who it waits for and comes back once they have.',
        tries: [
          { label: 'Attack and carry on', lab: 'jld', entry: 'jld-attack-play-on', look: 'Run. Dreamstone and then the Punch should both land while the others are still answering. Untick Others answer and Run again, then go to the rack: END TURN should read WAITING ON 3.' },
          { label: 'Base set: attack and carry on', lab: 'dc', entry: 'attack-play-on', look: 'Run. Bane, the Punch and the Kick should all go through while they answer.' },
        ],
      },
      {
        title: 'Everyone hit, at once',
        was: 'With no Defense you saw nothing until the players who had one had finished deciding.',
        what: 'INCOMING! comes to you as the attack is played, with who is still deciding in the line under it. Everyone hit then makes the effect’s choice together.',
        tries: [
          { label: 'No Defense', lab: 'jld', entry: 'jld-attack-no-defense', look: 'Run. INCOMING! should come up at once, saying NO DEFENSE IN HAND, without waiting for Priya.' },
          { label: 'Base set: no Defense', lab: 'dc', entry: 'attack-no-defense', look: 'Run. INCOMING! should come up at once. Tap TAKE IT: you should choose your card to discard straight after.' },
        ],
      },
      {
        title: 'Play All',
        was: 'Every card had to be opened and played on its own.',
        what: 'PLAY ALL beside the rack button plays your hand one card after another. It stops for a card that asks something and goes on after your answer.',
        tries: [
          { label: 'Play your hand', lab: 'jld', entry: 'jld-play-all', look: 'Hide the panel and tap PLAY ALL. The cards should fly one by one. Mystic Ritual asks about Surging; answer, and the rest should follow. The Weakness stays in your hand.' },
          { label: 'Base set: play your hand', lab: 'dc', entry: 'play-all', look: 'Hide the panel and tap PLAY ALL. The Penguin asks you to discard two; answer, and the rest should play. STOP halts it.' },
        ],
      },
      {
        title: 'What happened to you',
        was: 'A card discarded, destroyed or Sealed from your side could go by without you knowing.',
        what: 'A panel lists what someone else’s card did to your cards and whose card it was, and stays until you tap OK. Cards you picked yourself aren’t on it.',
        tries: [
          { label: 'Nergal hits you', lab: 'jld', entry: 'jld-happened', look: 'Run and tap TAKE IT. Once the top card has been shown, WHAT HAPPENED TO YOU should list the Weaknesses you gained, under Sam’s Nergal.' },
          { label: 'Base set: Poison Ivy hits you', lab: 'dc', entry: 'happened', look: 'Run and tap TAKE IT. The panel should list your discarded top card and the Weakness, under Sam’s Poison Ivy.' },
        ],
      },
      {
        title: 'What they bought, and the log',
        was: 'When a turn ended, what that player bought went with it.',
        what: 'Their last turn shows over the top of the screen for a few seconds. LOG beside the seats opens everything that’s happened, turn by turn, on any screen. Tap a row to read its card.',
        tries: [
          { label: 'Sam buys two', lab: 'jld', entry: 'jld-recap', look: 'Run. When Sam’s turn ends, SAM’S LAST TURN should show the two cards with BOUGHT under them. Tap it to close it.' },
          { label: 'Base set: Sam buys two', lab: 'dc', entry: 'recap', look: 'Run. When Sam’s turn ends, SAM’S LAST TURN should show Robin and a Kick with BOUGHT under them. Tap it to close it.' },
        ],
      },
      {
        title: 'The ribbon in the base set',
        was: 'Watching in the base set showed the cards on a band with one line of words, and nothing to open.',
        what: 'The base set has the ribbon: the cards, the latest in gold with what it did, what they bought, their Power. Tap it for the cards in full, and WHAT THEY DID for the log (in both sets).',
        tries: [
          { label: 'The log tab here too', lab: 'jld', entry: 'jld-watch-ribbon', look: 'Run, hide the panel and tap the ribbon, then WHAT THEY DID. You should see each thing Sam did, newest turn first.' },
          { label: 'Base set: open the ribbon', lab: 'dc', entry: 'ribbon', look: 'Run and wait for Sam’s four moves. Tap the dark band across the screen: it opens into the cards in full. Tap WHAT THEY DID for the log; tap a card or a row to read it.' },
        ],
      },
      {
        title: 'The final count',
        was: 'The base set had no count at all, and Justice League Dark’s was over in under four seconds.',
        what: 'The screen goes dark and each kind of card is counted into each row, the rows changing places as the lead changes, the Super-Villains last. Then AND THE WINNER IS…, the trembling, and the winner. A tap skips it.',
        tries: [
          { label: 'The whole count', lab: 'jld', entry: 'jld-final-count', look: 'Run and wait about 16 seconds. Tap nothing until the winner has landed.' },
          { label: 'Base set: the whole count', lab: 'dc', entry: 'the-end', look: 'Run and wait about 16 seconds. It ends on THE END.' },
        ],
      },
      {
        title: 'Sizes on a Galaxy S23',
        was: 'On a 360-wide phone under 740 high, Justice League Dark’s hand cut off card text and left a strip under the bar, the base set’s watching screen pushed the Kick and Super-Villain under the bar, and seats and Seal mode’s bar were crushed.',
        what: 'Hand cards take the height there is, watching drops the words the ribbon repeats, lists scroll inside their frame instead of being cut, and the seats and bars tighten. Checked at 360 wide and 780, 720 and 640 high.',
        tries: [
          { label: 'Five seats', lab: 'jld', entry: 'jld-five-seats', look: 'Hide the panel. Five seats and LOG should all fit, with every word on your first hand card readable.' },
          { label: 'Base set: five seats', lab: 'dc', entry: 'five-seats', look: 'Hide the panel, then Run to see the seats on someone else’s turn: LOG should stay on the screen.' },
        ],
      },
    ],
  },
  {
    decision: 227, hash: '443f6c5', date: '2026-11-02',
    subject: 'Lord of the Rings: look around before making a choice',
    changes: [
      {
        title: 'Look around during a choice',
        was: 'A choice covered the table, and there was no way to check the map, the cards played or the Landmarks before answering it.',
        what: 'Every choice has Look around on its top edge. The choice lowers, every view works, and Your choice brings it back with what you’d selected still selected.',
        tries: [
          { label: 'An Alliance token', lab: 'lotr', entry: 'choiceAlliance', look: 'Press Hide. Tap the other token, then Look around. Try the tabs, and open a card: it can be read but has no Play or Discard. Press Your choice: the sheet rises with the token you picked still ringed.' },
          { label: 'Placing units', lab: 'lotr', entry: 'choiceUnits', look: 'Press Hide. Tap a Region on the map, then Look around, then Your choice. The Region should still be chosen, and Place should still work.' },
          { label: 'The Ents', lab: 'lotr', entry: 'choiceEnts', look: 'Press Hide. Press Look around. The bars should still show it’s your turn, not Priya’s. Press Your choice, and carry on through the three actions.' },
        ],
      },
    ],
  },
  {
    decision: 226, hash: 'd41aca0', date: '2026-11-02',
    subject: 'Lord of the Rings: a card tapped straight after another no longer vanishes, and the Landmarks cost what the tiles print',
    changes: [
      {
        title: 'Tapping between cards quickly',
        was: 'Tap a card while the last one was still flying home and the new card vanished from the row. Its read was open but invisible, parked at the last card’s place, and the next tap brought it back.',
        what: 'The new card opens a read of its own, and the last one finishes its flight beside it.',
        tries: [
          { label: 'Tap, close, tap another', lab: 'lotr', entry: 'chapter2', look: 'Press Hide. Tap a front card, tap the dark area to close it, and tap another front card at once. The second card should lift up and read as usual while the first lands back in its place. Do it fast a few times: no card should stay missing from the row.' },
        ],
      },
      {
        title: 'The printed Landmark costs',
        was: 'Six of the seven Landmark costs were our estimates, and said so in their reads.',
        what: 'All seven are the costs on the tiles, six skills each. Their effects were already right.',
        tries: [
          { label: 'A Landmark’s read', lab: 'lotr', entry: 'landmarkReady', look: 'Press Hide, open the Landmarks view and tap a Landmark. Its cost should show six skills and no longer say it hasn’t been checked.' },
        ],
      },
    ],
  },
  {
    decision: 225, hash: 'aa6d175', date: '2026-11-01',
    subject: 'Harmonies: a motion lab, with every major moment of a game',
    changes: [
      {
        title: 'A lab for Harmonies',
        was: 'There was no way to see a Harmonies moment without playing a game up to it.',
        what: 'A new lab sets up each moment, from the deal to the count, on a pretend table through the real rules. It’s in Development tools › Motion labs.',
        tries: [
          { label: 'Taking a dish', lab: 'harmonies', entry: 'take-dish', look: 'Press Run. The dishes fold away, your board grows into their room, and the three tokens are in the tray.' },
          { label: 'Your turn comes round', lab: 'harmonies', entry: 'your-turn', look: 'Press Run. Dela’s dish refills token by token, the row fills its gap, and “Your turn” drops in.' },
          { label: 'The count', lab: 'harmonies', entry: 'count', look: 'Press Run. The game ends and the tally counts up, category by category.' },
        ],
      },
      {
        title: 'A token drops in, however it was placed',
        was: 'The drop-and-settle only played on a space you tapped yourself.',
        what: 'It plays whenever one of your tokens lands on your board, so the lab’s Run shows it too. Playing by tapping is unchanged.',
        tries: [
          { label: 'Placing tokens', lab: 'harmonies', entry: 'place', look: 'Press Run. Each of the three tokens should drop onto its space and settle.' },
        ],
      },
    ],
  },
  {
    decision: 224, hash: '346852c', date: '2026-11-01',
    subject: 'Justice League Dark: no fade at the right of your hand, and a dot for each card',
    changes: [
      {
        title: 'The fade is gone',
        was: 'Your hand row faded to dark over its right edge, which looked like a shadow on the card there and flickered as a card landed in it.',
        what: 'The row has no fade: cards are drawn in full colour up to the screen’s edge. The cut-off card and the page dots still show that it swipes.',
        tries: [
          { label: 'Back to the right of the screen', lab: 'jld', entry: 'jld-circle', look: 'Hide the panel. The second card in your hand should be in full colour to the screen’s edge. Tap it, then press Back: it should land with no flicker on its right side. Each card keeps its small hard shadow.' },
        ],
      },
      {
        title: 'A dot for each card',
        was: 'The dots under your hand counted screenfuls, so five cards showed three dots.',
        what: 'There is one dot per card, and the lit one follows your swipe from the first card to the last.',
        tries: [
          { label: 'Count the dots', lab: 'jld', entry: 'jld-circle', look: 'Hide the panel. YOUR HAND says 5, and there should be 5 dots under the cards. Swipe along: the lit dot moves, reaching the last dot at the end of the row.' },
        ],
      },
    ],
  },
  {
    decision: 223, hash: 'f06d657', date: '2026-11-01',
    subject: 'Justice League Dark: a smoother turn on Back',
    changes: [
      {
        title: 'The second half of the turn',
        was: 'After the card went edge-on, it snapped nearly flat within a few frames, so the end of the flip looked like it skipped.',
        what: 'The second half leaves edge-on at the speed the first half arrived, then eases in to land, and the whole move takes a little longer.',
        tries: [
          { label: 'Close a card', lab: 'jld', entry: 'jld-circle', look: 'Hide the panel. Tap Channel the Green, then press Back. The turn should run at an even pace through edge-on and settle gently onto its place, with no jump after the halfway point.' },
        ],
      },
    ],
  },
  {
    decision: 222, hash: '79fb964', date: '2026-11-01',
    subject: 'Justice League Dark: Back turns sooner with its shadow, the next card under a swipe again; 7 Wonders Duel’s full name on Home',
    changes: [
      {
        title: 'Back turns sooner, and its shadow stays',
        was: 'The turn started slowly and late, and the card’s shadow appeared only as it landed, which flickered.',
        what: 'The card starts turning as soon as you press Back and is edge-on well before halfway. It carries its shadow all the way in.',
        tries: [
          { label: 'Close a card', lab: 'jld', entry: 'jld-circle', look: 'Hide the panel. Tap Channel the Green, then press Back. The turn should begin at once, and the hard black shadow at the card’s lower right should be there through the second half of the turn, with no change as it lands.' },
        ],
      },
      {
        title: 'Going down the stack',
        was: 'As you started to swipe a card away, the next card jumped up on top of it.',
        what: 'The next card stays underneath, and the card you’re swiping stays on top until it’s gone.',
        tries: [
          { label: 'Swipe forward', lab: 'jld', entry: 'jld-circle', look: 'On your phone: hide the panel, tap your seat, then YOUR CARDS. Drag the big card slowly left: it stays on top, and the next card shows only where it has moved away. Press the right arrow too: same thing.' },
        ],
      },
      {
        title: '7 Wonders Duel on Home',
        was: 'Home called the game 7 Wonders.',
        what: 'Home now says 7 Wonders Duel.',
        tries: [],
        links: [{ label: 'Open Home', href: '#/', look: 'Find the game on Home’s stack: its box should read 7 Wonders Duel on one line, not cut off.' }],
      },
    ],
  },
  {
    decision: 221, hash: '89fe5cd', date: '2026-11-01',
    subject: 'Justice League Dark: Back turns the card over, going back brings a card on top, a Seal’s draw shown, a watched Seal in the middle, END TURN straight to watching',
    changes: [
      {
        title: 'Back turns the card over',
        was: 'The big card faded into the small one on the way down, which looked clumsy, and the fade at the right of your hand popped on as it landed.',
        what: 'The card turns over as it shrinks: the big card goes edge-on and the hand’s card turns in. It carries the row’s fade with it, so nothing pops when it lands.',
        tries: [
          { label: 'Close a card', lab: 'jld', entry: 'jld-circle', look: 'Hide the panel. Tap Channel the Green, the second card, then press Back. It should turn over once on the way down and land with its right side already fading into the row, with no change at the end.' },
        ],
      },
      {
        title: 'Going back in Your cards',
        was: 'Swiping back showed the card before underneath, as going on does, so the pile seemed to run the wrong way.',
        what: 'Going on, you pull the top card off the next one. Going back, the card before comes in on top from the left, following your finger. The arrows do the same.',
        tries: [
          { label: 'Swipe both ways', lab: 'jld', entry: 'jld-circle', look: 'On your phone: hide the panel, tap your seat, then YOUR CARDS. Press the right arrow once. Now drag the big card slowly right: it stays put, and the card before slides in over it from the left. Let go early and it slides away; past a third and it lands. Then drag left: the top card comes off the one beneath.' },
        ],
      },
      {
        title: 'A Seal that draws says so',
        was: 'Sealing Word of Power from the Line-Up drew your card with nothing to show for it, as your hand isn’t on the rack.',
        what: 'Once the card lands, WORD OF POWER · DRAW 1 pops up, and a card flies into ← Hand, which slams with +1 CARD. On your table the card deals into your hand as it did, after the Seal has landed.',
        tries: [
          { label: 'Seal Word of Power', lab: 'jld', entry: 'jld-seal-draw', look: 'Press Run. Watch for the pill above the bar, then the card back flying into ← Hand and +1 CARD. They come after SEALED!, not with it.' },
        ],
      },
      {
        title: 'Watching a Seal, in the middle',
        was: 'Another player’s Seal happened at the very top of the screen, around their seat, where a phone’s notch can hide it.',
        what: 'The card swells to the middle of your screen, as their plays do, with its magic circle and SEALED!, then folds up into their seat, which pops.',
        tries: [
          { label: 'From his hand', lab: 'jld', entry: 'jld-watch-seal', look: 'Press Run. After Papa Midnite lands on the ribbon, Ankh Portal swells to the middle with SEALED!, then folds up into Sam’s seat.' },
          { label: 'From the Line-Up', lab: 'jld', entry: 'jld-watch-seal-lineup', look: 'Press Run. After Soul Siphon lands, Word of Power swells from its place to the middle, then folds up into Sam’s seat. Its place stays dashed.' },
        ],
      },
      {
        title: 'END TURN goes straight to watching',
        was: 'END TURN took you back to your hand, flickered, dealt cards face down, and only then moved on.',
        what: 'The watching screen slides straight in over the rack. The Line-Up refills and the turn hands over there.',
        tries: [
          { label: 'End your turn', lab: 'jld', entry: 'jld-end-turn', look: 'Press Run and wait for the buy. Then press END TURN. The next thing you should see is Sam’s watching screen sliding in from the right. Your hand should never show.' },
        ],
      },
    ],
  },
  {
    decision: 220, hash: '698408e', date: '2026-11-01',
    subject: 'Justice League Dark: Back turns into the hand’s card, the next card under a swipe, no banners on your turn, counts on time',
    changes: [
      {
        title: 'Back turns the big card into the hand’s card',
        was: 'The big card shrank all the way down still looking big, then popped into the small hand card at the end.',
        what: 'As it travels and shrinks, the big card fades into the hand’s own drawing of that card, so it arrives already looking right.',
        tries: [
          { label: 'Close a card', lab: 'jld', entry: 'jld-circle', look: 'Hide the panel. Tap Channel the Green, then press Back. It should arrive looking like the small hand card, with no pop when it lands.' },
        ],
      },
      {
        title: 'The next card lies under the one you swipe',
        was: 'Swiping showed nothing behind the card until you let go, and the next card then slid in from the side. After the opening, the card might not follow your finger at all.',
        what: 'Going on, the card follows your finger from the first touch and the next card is right there under it, growing slightly as you drag. Let go and the top card flies off it. The arrows do the same.',
        tries: [
          { label: 'Swipe', lab: 'jld', entry: 'jld-circle', look: 'On your phone: hide the panel, tap your seat, then YOUR CARDS. Drag the big card slowly left: the next card should show beneath at once. Let go early and it springs back; past a third and it flies off.' },
        ],
      },
      {
        title: 'Nothing comes over from the other page',
        was: 'A Surge’s banner, and anything else still playing, stayed on screen when you turned to the rack.',
        what: 'Turning to the rack or back ends what was playing on the page you left.',
        tries: [
          { label: 'Turn during a Surge', lab: 'jld', entry: 'jld-surge-beam', look: 'Press Run. As soon as the bolt strikes, press TO THE RACK: the rack should slide in clean, with no bolt, SURGE! or banner over it.' },
        ],
      },
      {
        title: 'No banners on your own turn',
        was: 'SURGE · LINE-UP and SEALED · NAME banners popped up over your own screen, saying what the animation had just shown.',
        what: 'They’re gone from your own turn. SURGE! and SEALED! still stamp where the card lands, and the +1 LINE-UP badge stays on TO THE RACK.',
        tries: [
          { label: 'Seal and Surge', lab: 'jld', entry: 'jld-seal-lineup', look: 'Press Run. The Surge and the Seal should play with no teal banner across the screen.' },
        ],
      },
      {
        title: 'Seen from another player’s phone',
        was: 'Nothing was wrong here: you asked to see it.',
        what: 'No banners here either, as it’s only the player’s own Transform that tells you in words. These three situations show it from your phone during Sam’s turn.',
        tries: [
          { label: 'Sam Surges', lab: 'jld', entry: 'jld-watch-surge', look: 'Press Run. His card swells to the middle and lands on the ribbon. The small main deck icon jolts, SURGE!, the grid re-flows and the new card flips in with its SURGED tag.' },
          { label: 'Sam Seals from his hand', lab: 'jld', entry: 'jld-watch-seal', look: 'Press Run. Papa Midnite lands on the ribbon, then Ankh Portal swells to the middle with SEALED! and folds up into his seat pill, which pops.' },
          { label: 'Sam Seals from the Line-Up', lab: 'jld', entry: 'jld-watch-seal-lineup', look: 'Press Run. After his Surge, Word of Power swells from its place to the middle with SEALED!, then folds up into his seat pill. Its place is dashed.' },
        ],
      },
      {
        title: 'Transform and Revert count on time',
        was: 'The medal’s number changed well after its +1 or −1 had popped up.',
        what: 'The number rolls at the same moment as the tag.',
        tries: [
          { label: 'Transform', lab: 'jld', entry: 'jld-transform', look: 'Hide the panel, tap Billy Batson, PLAY IT, then Transform, and pick Ankh Portal if asked. Watch the round medal at the lower left: +1 and the number roll together.' },
          { label: 'Revert', lab: 'jld', entry: 'jld-revert', look: 'Hide the panel, tap Shazam!, PLAY IT. On the REVERT screen, the medal goes up with +1, then down with −1, each with its tag.' },
        ],
      },
      {
        title: 'No Billy at the end',
        was: 'Pressing the button on Transform or Revert brought the old card back for a moment as the screen faded away.',
        what: 'The screen fades away just as it stood, with the old card still gone.',
        tries: [
          { label: 'Press OK', lab: 'jld', entry: 'jld-transform', look: 'Do the Transform above and wait for the button. Press INTO YOUR HAND and watch where Billy stood at the upper left: he should not reappear.' },
        ],
      },
      {
        title: 'Refills only when it will',
        was: 'Every empty place said “refills at the end of the turn”, even with five cards left, when the refill adds nothing.',
        what: 'A place says so only if the refill will reach it. Otherwise it says just Bought or Sealed.',
        tries: [
          { label: 'A buy after a Surge', lab: 'jld', entry: 'jld-bought-six', look: 'Press Run. After the buy there are five cards and one dashed place, which should say only Bought.' },
          { label: 'A buy with no Surge', lab: 'jld', entry: 'jld-buy-grid', look: 'Press Run. After Papa Midnite is bought there are four cards, so its dashed place should still say Bought · refills at the end of the turn.' },
        ],
      },
    ],
  },
  {
    decision: 219, hash: '19e130d', date: '2026-11-01',
    subject: 'Justice League Dark: its fixes tried in the changes lab, and no debugging panel in its motion lab',
    changes: [
      {
        title: 'No debugging panel',
        was: 'The Justice League Dark lab drew a block of frame rates and timings over the top of the screen, covering the title and the seats.',
        what: 'It’s off in that lab. Adding ?dcmotion to the address brings it back if it’s wanted later. The base set’s lab and solo test mode keep theirs.',
        tries: [
          { label: 'The lab’s screen', lab: 'jld', entry: 'jld-circle', look: 'Hide the panel. The top of the screen should show the seats, with no dark block of small green text over them.' },
        ],
      },
    ],
  },
  {
    decision: 218, hash: 'b54ac6c', date: '2026-11-01',
    subject: 'Justice League Dark: ten motion fixes from the phone',
    changes: [
      {
        title: 'Back from a card read in full',
        was: 'Pressing Back cut straight to your hand, with no motion, and your place in a swiped hand row was lost.',
        what: 'The big card shrinks back onto its place in your hand (or its tile or stack on the rack), and the hand row stays swiped where it was.',
        tries: [
          { label: 'Close a card', lab: 'jld', entry: 'jld-circle', look: 'Hide the panel. Swipe your hand along until Mystic Ritual shows, tap it, then press Back. The big card should shrink onto Mystic Ritual’s own place, and the row should still be swiped along, not back at the start.' },
        ],
      },
      {
        title: 'The stacks in Your cards',
        was: 'The small stacks across the top had the top of their outline cut off, except the one selected. It showed in Safari, so check this on your phone.',
        what: 'Every stack is drawn whole, selected or not.',
        tries: [
          { label: 'The stacks', lab: 'jld', entry: 'jld-circle', look: 'Hide the panel. Tap your own seat at the top left, then YOUR CARDS. Look at the SCORE stack, which isn’t selected: its pale outline should run unbroken along the top edge. Tap DECK and SCORE in turn: neither should lose its top edge.' },
        ],
      },
      {
        title: 'The arrows in Your cards',
        was: 'The arrows were drawn from the font, which chops their points, and they sat close to the screen’s edge.',
        what: 'The arrows are drawn shapes with full points, a little further in from the edge. The circles around them were whole in both browsers tried, so if they looked clipped on your phone, this is the one to check.',
        tries: [
          { label: 'The arrows', lab: 'jld', entry: 'jld-circle', look: 'Hide the panel. Tap your own seat, then YOUR CARDS. On the DECK pile, look at the round arrows beside the big card: sharp full points, and each whole circle on screen, not flattened at the sides.' },
        ],
      },
      {
        title: 'Discarding the top of your deck',
        was: 'Choosing Discard it after a reveal showed nothing: the card was just gone.',
        what: 'The revealed card flies down from where it was shown to the discard pile, which slams.',
        tries: [
          { label: 'Discard it', lab: 'jld', entry: 'jld-discard-top', look: 'Press Run. When Ankh Portal shows in full with two buttons, tap Discard it. The page slides away to the right while that card shrinks and flies to the tiny discard pile beside YOUR HAND. The pile slams and now shows its picture.' },
        ],
      },
      {
        title: 'A Surge from your table',
        was: 'A thin line ran to TO THE RACK, quickly and easily missed.',
        what: 'A thick forked bolt of lightning strikes down from the circle to TO THE RACK, a little slower, with a bigger SURGE! where it lands.',
        tries: [
          { label: 'The bolt', lab: 'jld', entry: 'jld-surge-beam', look: 'Press Run. It plays Mystic Ritual and chooses Surge for you. Watch the jagged bolt draw itself down over your hand from the foot of the circle, then the button slam, SURGE!, and the +1 LINE-UP badge.' },
        ],
      },
      {
        title: 'SEALED waits for the card',
        was: 'The SEALED banner and the count on your medal changed as soon as the card set off.',
        what: 'Both wait until the card has landed in your score pile.',
        tries: [
          { label: 'Watch the count', lab: 'jld', entry: 'jld-seal-lineup', look: 'Press Run. Keep your eye on the 2 SEALED pill and the card: the pill should still say 2 while Word of Power flies, and turn to 3 only as it arrives.' },
        ],
      },
      {
        title: 'Sealing from the Line-Up',
        was: 'After SEAL IT, the big card was what lifted and flew, over the rack.',
        what: 'The small tile from the Line-Up lifts and flies, as it was drawn. Tapping a tile still opens it to read first; the SEAL strip on the tile skips that.',
        tries: [
          { label: 'SEAL IT', lab: 'jld', entry: 'jld-seal-lineup', look: 'Hide the panel. Tap Soul Siphon, then PLAY IT. When the rack turns in, tap the Word of Power tile, then SEAL IT. The rack should show at once, with the small tile lifting off its place and shrinking into the pill. No big card should fly.' },
        ],
      },
      {
        title: 'The seal dial',
        was: 'A tiny gap in the blue could show at the top of the dial on your hand screen. It did not show in the browsers tried, so this fixes the likely cause: check it on your phone.',
        what: 'A full dial is now one plain colour, so nothing can show at the top.',
        tries: [
          { label: 'The dial', lab: 'jld', entry: 'jld-circle', look: 'Hide the panel. Look closely at the top of the round seal dial on the lower right of the circle: the blue should be unbroken right up to the rim.' },
        ],
      },
      {
        title: 'Screens turn instead of cutting',
        was: 'A choice (Papa Midnite, Billy Batson’s Transform), Seal mode and the Transform and Revert screens replaced the table with a jump, about a second and a half after the play.',
        what: 'A choice comes about a second after the play and slides in as a page, then slides off when you answer. Seal mode slides in from your hand. Transform and Revert open as a circle, and a Revert waits for its card to land.',
        tries: [
          { label: 'A choice: Papa Midnite', lab: 'jld', entry: 'jld-seal-hand', look: 'Hide the panel. Tap Papa Midnite, then PLAY IT. The card lands, then about a second later the choice slides in from the right over your table. Tap Ankh Portal and press the SEAL button: the page slides off to the right as the card flies to the dial.' },
          { label: 'Seal mode', lab: 'jld', entry: 'jld-seal-lineup', look: 'Hide the panel. Tap Soul Siphon, then PLAY IT. After the card lands and the Surge plays, the rack with its SEAL strips should slide in from the right, not jump.' },
          { label: 'Transform', lab: 'jld', entry: 'jld-transform', look: 'Hide the panel. Tap Billy Batson, then PLAY IT. His Transform question slides in. Tap Transform: pick a card to discard if it asks, then the TRANSFORM! screen opens as a circle from the middle. Press INTO YOUR HAND: it fades away over your hand.' },
          { label: 'Revert', lab: 'jld', entry: 'jld-revert', look: 'Hide the panel. Tap Shazam!, then PLAY IT. He should land on the circle, his Power reach the middle and he Seals into the dial, all on your table. Only then does REVERT open as a circle.' },
        ],
      },
      {
        title: 'The circle holds still',
        was: 'The whole ritual circle pulsed each time Power was added.',
        what: 'It stays still; only the number in the middle reacts. The soft glow behind it still breathes slowly, as it always has.',
        tries: [
          { label: 'Add Power', lab: 'jld', entry: 'jld-play-ring', look: 'Press Run. As each card’s +2 reaches the middle, the rings and the cards on them should not move. The number pops and rolls, and the small rays burst, and that’s all.' },
        ],
      },
    ],
  },
  {
    decision: 217, hash: 'f9b1fc1', date: '2026-11-01',
    subject: 'Harmonies: our cards drop the diamond and the row of four, with four new habitats',
    changes: [
      {
        title: 'Two and three spaces only',
        was: 'Swan, Bison and Pheasant were diamonds of four spaces and the Eel a row of four, which are hard to build more than once or to overlap with anything else.',
        what: 'All four have new habitats no other card asks for. Eel: water beside a 2-high mountain. Swan: a triangle of water, tree and bush. Bison: a bend of field, 1-high mountain and tree. Pheasant: a bend of field, bush and tree. The published cards keep their diamonds.',
        tries: [],
        links: [{ label: 'See the cards', href: '#/harmonies-cards', look: 'Under Reworked, find Eel, Swan, Bison and Pheasant. Each should show two or three spaces, with its first version dimmed under Used to be. Eel’s four-step ladder runs past the edge of the card in the Short phones size, as other four-step cards do.' }],
      },
    ],
  },
  {
    decision: 216, hash: 'f93877e', date: '2026-11-01',
    subject: 'Harmonies: ten of our own animal cards reworked, and the fork retired',
    changes: [
      {
        title: 'Our five and six player cards',
        was: 'Many of our cards cost far too many tokens for what they paid. The five weakest of all 48 were ours, and the row of four and the fork fitted few places on a board.',
        what: 'Ten cards have cheaper habitats, better ladders or both. No card uses the fork now, and only the Eel keeps the row of four. The published cards and our spirits haven’t changed.',
        tries: [],
        links: [{ label: 'See the cards', href: '#/harmonies-cards', look: 'Under Reworked, each card is shown large and at the sizes the game uses, with what it used to be, dimmed, last. Check every habitat is easy to read at the small sizes. Lynx and Marmot have four-step ladders, which run past the edge of the card in the Short phones size, as the published four-step cards do.' }],
      },
    ],
  },
  {
    decision: 215, hash: 'ecfac08', date: '2026-11-01',
    subject: '7 Wonders Duel: a notch for each step of the front line',
    changes: [
      {
        title: 'A notch for each step',
        was: 'The road marked only the middle and every third step, so you had to guess how far the pawn was from a token or a capital.',
        what: 'Every step has a notch, the middle and every third still taller, and the pawn’s pole stands on one. A token on the road covers the notch under it.',
        tries: [{ label: 'The front line', lab: 'duel', entry: 'ageII', look: 'Hide the panel. Between the capitals: evenly spaced short notches, taller ones at every third step, and the flag’s pole exactly on a notch with nothing showing beside it.' }],
      },
    ],
  },
  {
    decision: 214, hash: '66f5198', date: '2026-11-01',
    subject: '7 Wonders Duel: every Wonder is chosen and flies to its slot, both sets shown before Age I; all the tokens in one panel; the opponent’s skyline in colour; cities scroll during a move; long names condensed; the flown card gone as it lands',
    changes: [
      {
        title: 'Every Wonder is chosen, and flies',
        was: 'The last Wonder of each round was handed out without choosing, two taken together appeared at once, and the last pick jumped straight to Age I, so you first saw the other player’s full set by opening their city.',
        what: 'Every Wonder is chosen, the last too. Each one taken, by either player, flies from the offer to its slot, one at a time. After the eighth, both sets stay on screen until you tap On to Age I.',
        tries: [
          { label: 'The last Wonder', lab: 'duel', entry: 'draftLast', look: 'Hide the panel. One Wonder is left: nothing should happen until you tap it and tap Take. It should fly down to your last slot, then the screen says All eight are taken and lists both sets. On to Age I goes to the table.' },
          { label: 'Two at once', lab: 'duel', entry: 'draft', look: 'Hide the panel. Tap two Wonders, then Take. They should fly one after the other, and what’s left closes up. Tick The other seat keeps playing to watch Priya’s picks fly too.' },
        ],
      },
      {
        title: 'All the progress tokens together',
        was: 'Tapping a token beside the tree showed only that token.',
        what: 'It opens a panel with every token still in play, the one you tapped ringed. Tokens a player has already taken are in that player’s city.',
        tries: [{ label: 'Tap a token', lab: 'duel', entry: 'ageII', look: 'Hide the panel. Tap any token beside the tree: all five should be listed with what they do, the tapped one ringed in yellow.' }],
      },
      {
        title: 'The opponent’s skyline',
        was: 'Their buildings were dark silhouettes with a tiny coloured window, standing in front of the sky’s little grey Wonders.',
        what: 'Their buildings are in their cards’ colours, as yours are, and the sky’s decoration is gone from the table. Wonders they’ve built still show, dark against the sky.',
        tries: [{ label: 'Age III', lab: 'duel', entry: 'ageIII', look: 'Hide the panel. Under the top plate: coloured buildings, nothing behind them, and only the Wonders Priya has built.' }],
      },
      {
        title: 'The card that flies to your city',
        was: 'After it landed, a faint small copy of the card stayed over the skyline for more than a second.',
        what: 'It fades to nothing as it lands, while the little building rises.',
        tries: [{ label: 'Priya builds', lab: 'duel', entry: 'mBuild', look: 'Run. The card should shrink into the top skyline and be gone as the building rises, with nothing left floating there.' }],
      },
      {
        title: 'A city scrolls while a move plays',
        was: 'While a move or a moment played on the table, an invisible skip layer lay over the city too, so your finger did nothing for a couple of seconds.',
        what: 'That layer is now only on the table. A city with little in it still has nothing to scroll.',
        tries: [{ label: 'Scroll during a move', lab: 'duel', entry: 'mDiscard', look: 'Run, then within half a second hide the panel and tap your status plate to open your city. Drag the city while Priya’s move plays: it should scroll throughout.' }],
      },
      {
        title: 'Long names condensed',
        was: 'A long player name pushed the science count off the status plate and ran across the draft’s lines. A Wonder’s slot in the draft cut its name off (“Great …”).',
        what: 'A player shows as their first name, 12 characters at most, across the whole game. A Wonder’s slot shows its name whole, on two lines. This lab’s names are short, so a long player name needs a real room.',
        tries: [{ label: 'The slots', lab: 'duel', entry: 'draftLast', look: 'Hide the panel. Every name in the slots should read whole, Great Lighthouse on two lines.' }],
      },
    ],
  },
  {
    decision: 213, hash: '03889a5', date: '2026-11-01',
    subject: 'Justice League Dark: a card that asks you something flies in first, and the choice waits until everything it set off has played. 7 Wonders Duel: narrower cards in a tall tree, no outlines for taken cards, takeable cards fly from the lineup. Lord of the Rings Duel: tighter red cards',
    changes: [
      {
        title: 'Justice League Dark: a play that asks you something',
        was: 'A card that asks a question, like Soul Siphon or Mystic Ritual, appeared on the circle with no flight. A Surge meant for the rack played over your hand, and the choice cut in after a second whatever was still playing. It all looked like one blink.',
        what: 'The card flies onto the circle first, then what it set off plays, like the Surge’s beam to TO THE RACK. Only then does the choice come up, and the rack turns in like a page if it’s a Seal from the Line-Up.',
        tries: [],
        links: [{ label: 'Open Justice League Dark’s lab', href: '#/dc-lab/jld', look: 'Pick 2, Surge then Seal from the Line-Up, and Run. You should see Soul Siphon fly to the circle, the beam and SURGE! at TO THE RACK, the rack turn in, a pause, then Word of Power lifting and sealing. Also try 3, 4, 7, 15, 16 and 17: each card should fly in before anything else happens.' }],
      },
      {
        title: 'Age III’s cards are narrower',
        was: 'Age III’s rows are shorter, so its cards in the tree were wide and squat, with the Guilds’ symbols crushed to fit.',
        what: 'A card keeps the same shape in every Age, so a tall tree’s cards are narrower. The × is gone from the Guilds’ and coin cards’ symbols, which leaves room for the rest.',
        tries: [{ label: 'Age III', lab: 'duel', entry: 'ageIII', look: 'Hide the panel. The tree’s cards should be about the same shape as Age I’s, and the Guild’s symbols should fit without being crushed.' }],
      },
      {
        title: 'Taken cards leave nothing behind',
        was: 'Every card already taken from the tree left a faint outline.',
        what: 'A taken card’s place is now simply empty.',
        tries: [{ label: 'Age II, mid-Age', lab: 'duel', entry: 'ageII', look: 'Hide the panel. There should be no empty outlines in the tree, only the cards still there.' }],
      },
      {
        title: 'A takeable card flies from the lineup',
        was: 'Tapping a takeable card in the tree flew it out of the tree and back, and a yellow ring round the cards behind it showed as it returned.',
        what: 'It now comes from its place in the lineup below and goes back there, and the tree’s yellow marks are gone before the card returns.',
        tries: [
          { label: 'On your turn', lab: 'duel', entry: 'ageII', look: 'Hide the panel. Tap a white-outlined card in the tree. It should rise from the lineup, not the tree. Tap Put it back: it should return to the lineup, with no yellow in the tree.' },
          { label: 'On their turn', lab: 'duel', entry: 'ageII', seat: 'them', look: 'Hide the panel. Tap a white-outlined card in the tree. It should come from the lineup to read, leaving a gap there, and go back into that gap.' },
        ],
      },
      {
        title: 'Lord of the Rings Duel: tighter red cards',
        was: 'A red card’s number, flag and two Regions ran from edge to edge of its strip.',
        what: 'They sit closer together, leaving a margin each side.',
        tries: [{ label: 'A red card', lab: 'lotr', entry: 'chapter2', look: 'Hide the panel. Find the red card in the tree: its symbols should sit together in the middle, still readable.' }],
      },
    ],
  },
  {
    decision: 210, hash: '17609aa', date: '2026-10-31',
    subject: '7 Wonders Duel: the tree shows what each card does and every card pops out; the science tokens stand beside it; no more See all. Lord of the Rings Duel: a tab change you can see',
    changes: [
      {
        title: 'The tree shows what each card does',
        was: 'The small tree only showed each card’s colour, with its mark half hidden by the row in front. To know more you opened See all, a separate screen.',
        what: 'See all is gone. As in Lord of the Rings Duel, each face-up card is all its colour, with what it does in white (dark on yellow) along the strip that stays showing. The tree is a little larger than before, and scales with the phone.',
        tries: [
          { label: 'Age I', lab: 'duel', entry: 'ageI', look: 'Hide the panel. Every face-up card in the tree should be one solid colour with readable white symbols, and six open cards should still fit below it.' },
          { label: 'Age III', lab: 'duel', entry: 'ageIII', look: 'Hide the panel. This is the tightest tree, with seven rows. The Guilds’ long effects should shrink to fit inside their cards, not spill out.' },
        ],
      },
      {
        title: 'Tap any face-up card in the tree',
        was: 'Tapping anywhere on the tree opened See all. You couldn’t tap a single card, and nothing moved.',
        what: 'The card you tap pops out of its place to read in full, and flies back when you put it down. If others lie over it, it slots back in behind them, as in Lord of the Rings Duel. A card you can take right now opens the usual build, discard and Wonder choices, rising from the tree.',
        tries: [
          { label: 'A card with others over it', lab: 'duel', entry: 'ageII', look: 'Hide the panel. Tap a card in the top row that has cards over it. It should grow from its own place and its slot should stand empty. Tap Put it back: it should fly above the cards in front, then slide down behind them, with their rounded corners and white outlines untouched.' },
          { label: 'A card you can take', lab: 'duel', entry: 'ageII', look: 'Hide the panel. Tap a white-outlined card in the tree. The build screen should open. (Since #213, the card rises from the lineup.)' },
        ],
      },
      {
        title: 'The science tokens stand beside the tree',
        was: 'The science tokens in play were only listed inside See all.',
        what: 'They now stand in a column each side of the tree, always in view. Tap one to read what it does.',
        tries: [{ label: 'The tokens', lab: 'duel', entry: 'ageII', look: 'Hide the panel. You should see three tokens left of the tree and two right. Tap one: a panel should say what it does. In Age III, with fewer left, the columns should just get shorter.' }],
      },
      {
        title: 'Lord of the Rings Duel: changing tabs',
        was: 'Changing tabs looked like no animation at all: a short blank, then the new view in about a twentieth of a second.',
        what: 'The new view now fades in rising, over about a third of a second, with no blank first.',
        tries: [{ label: 'Change tabs', lab: 'lotr', entry: 'chapter2', look: 'Hide the panel. Tap between Table, Map, Everything played and Landmarks. Each view should visibly fade in as it rises, while the lit pill slides along the tab bar.' }],
      },
    ],
  },
  {
    decision: 209, hash: 'c933353', date: '2026-10-31',
    subject: 'Lord of the Rings Duel: the cards in front keep their rounded corners as a covered card slides behind them',
    changes: [{
      title: 'No more black corners',
      was: 'During the slide, the cards in front looked squared off: their rounded corners filled in with black, then went back to normal when the slide ended.',
      what: 'The edge that hides the sliding card now follows the curve of each card’s corners, so the sliding card shows in those notches, as it does at rest.',
      tries: [{ label: 'Read a covered card, close it', lab: 'lotr', entry: 'chapter2', look: 'Hide the panel. Tap a card in the tree that has others over it, then close it. Watch the top corners of the cards in front as the card slides down behind them: they should stay rounded, with no black, and not change when the slide ends. Half speed makes this easier to see.' }],
    }],
  },
  {
    decision: 208, hash: 'e4ee0ac', date: '2026-10-31',
    subject: 'Lord of the Rings Duel: a covered card slides behind the white outline of the cards in front too',
    changes: [{
      title: 'The white outline stays on top',
      was: 'As the card slid down, it covered the white outline along the top of the selectable cards in front of it, until the slide ended and the outline came back.',
      what: 'The edge that hides the card now sits along the top of that outline, not the top of the card inside it.',
      tries: [{ label: 'Read a covered card, close it', lab: 'lotr', entry: 'chapter2', look: 'Hide the panel. Tap a card in the tree that has a white-outlined card over it, then close it. The outline should stay whole and unbroken for the whole slide. Half speed makes this easier to see.' }],
    }],
  },
  {
    decision: 207, hash: 'd8c372e', date: '2026-10-31',
    subject: 'Lord of the Rings Duel: a covered card slides down behind the cards in front, never over them',
    changes: [{
      title: 'The slide goes behind from its first frame',
      was: 'As the card slid down into its place, it covered the cards in front of it for a moment, then popped behind them part way through the slide.',
      what: 'The edge that hides the card no longer moves with it. It is fixed along the top of the cards in front before the slide starts, and the card slides down behind that edge.',
      tries: [{ label: 'Read a covered card, close it', lab: 'lotr', entry: 'chapter2', look: 'Hide the panel. Tap a card in the tree that has others over it, then close it. Watch the bottom of the card as it slides down: it should disappear along the top of the cards in front, with no moment on top of them and no pop. Try it at full speed as well as half speed.' }],
    }],
  },
  {
    decision: 206, hash: '3095ab4', date: '2026-10-31',
    subject: 'Lord of the Rings Duel: a covered card clears the cards in front before it slots in behind them',
    changes: [{
      title: 'A covered card goes straight in behind',
      was: 'Coming up from below, the card slowed down while still overlapping the cards in front of it, sat over them for a moment, then popped behind them as it slid in.',
      what: 'It rises clear above those cards first, then drops. It only starts being cut away at the moment it touches their top edge.',
      tries: [{ label: 'Read a covered card, close it', lab: 'lotr', entry: 'chapter2', look: 'Hide the panel. Tap a card in the tree that has others over it, then close it. It should pass the cards in front quickly, stop above them, then drop in behind them, without ever resting on top of them. The panel’s half speed makes this easier to see.' }],
    }],
  },
  {
    decision: 205, hash: '640a6fd', date: '2026-10-31',
    subject: 'Lord of the Rings Duel: a covered card slots back behind the tree, the enemy bar outlined, long names give way to resources; a clearer changes lab, one button for the motion labs',
    changes: [
      {
        title: 'A covered card slots back into the tree',
        was: 'Closing a card from further up the tree, it was cut down to its top strip while still flying, so all you saw reach the tree was a little header bar.',
        what: 'The whole card flies up, shrinking to its mini, stops just above its place, then slides down behind the cards covering it. Its place in the tree stays empty while you read it.',
        tries: [{ label: 'Read a covered card, close it', lab: 'lotr', entry: 'chapter2', look: 'Hide the panel. Tap a card in the tree that has others over it, then close it. You should see the whole card all the way up, then its lower part disappear behind the cards in front as it drops in. Nothing should pop at the end.' }],
      },
      {
        title: 'The art stays put after changing tabs',
        was: 'After going to the Landmarks page and back, the art on the row’s cards shifted slightly left, showing a pale line down each card’s right edge. It showed on your phone, but I couldn’t reproduce it in Chromium or desktop WebKit, so the cause isn’t confirmed.',
        what: 'Two fixes for the likely causes: the table no longer stays in an animated state after the tab change, and the art now runs a pixel past the window on every side, so a small shift can’t show an edge.',
        tries: [{ label: 'Landmarks and back', lab: 'lotr', entry: 'dTick', look: 'Tap Run and wait for the move to finish. Note the cards’ right edges, tap the Landmarks tab, then the Table tab. The art should not move and there should be no pale line. This needs your phone: tell me if it still happens.' }],
      },
      {
        title: 'The enemy’s bar is outlined top and bottom',
        was: 'Only the bottom of the opponent’s bar had its line, so it looked open at the top.',
        what: 'The top has the same line as the bottom: red on their turn, faint otherwise.',
        tries: [{ label: 'On Priya’s turn', lab: 'lotr', entry: 'priyaTurn', look: 'Look at the top bar: a red line along both its top and bottom edges.' }],
      },
      {
        title: 'Long names give way, not the resources',
        was: 'A long name kept its full width, so skills, chains and tokens collapsed into “+3” counts to fit beside it.',
        what: 'The name shortens with “…” first. The resources only collapse if they still don’t fit with the name at its shortest.',
        tries: [{ label: 'A 20-letter name', lab: 'lotr', entry: 'longName', look: 'Look at the top bar: “Bartholomew…” cut short, with her skills, chains and tokens shown in full where they fit.' }],
      },
      {
        title: 'A revealed card keeps its white outline',
        was: 'A card turned over in the tree lost the white outline that marks it as takeable, until you changed tabs and came back.',
        what: 'The outline is there as soon as the card’s turn and flash have finished.',
        tries: [{ label: 'A card turns over', lab: 'lotr', entry: 'rStay', look: 'Tap Run. When the new card has flown down, its mini in the tree should have the same white outline as the other takeable ones.' }],
      },
    ],
  },
  {
    decision: 204, hash: '613653f', date: '2026-10-31',
    subject: 'Lord of the Rings Duel: every chapter deals face down with no flash, cards fly down from the tree, tabs slide with their cards, a danger strip that stays up',
    changes: [
      {
        title: 'Chapter I deals too',
        was: 'The first chapter was already on the table when its opening lifted; only later chapters dealt.',
        what: 'It deals like the others, and the other player’s first move waits until it has finished.',
        tries: [
          { label: 'The start of a game', lab: 'lotr', entry: 'opening', look: 'It plays as this opens: the sides, then chapter I, then the deal. ↺ Reset plays it again. Tap to skip the opening: it should still deal.' },
          { label: 'Priya moves straight away', lab: 'lotr', entry: 'pOpening', look: 'Tap Run. Her popup should come only once the opening and the deal have finished.' },
        ],
      },
      {
        title: 'Minis deal face down',
        was: 'Minis flew in already showing their face, then flipped from front to front, so the flip showed nothing.',
        what: 'Every mini flies in showing its back, and the face-up ones turn from back to face as they land.',
        tries: [{ label: 'A chapter’s last card', lab: 'lotr', entry: 'rEnd', look: 'Tap Run. After Priya’s popup and the chapter opening, watch the tree: all backs flying in, then the face-up ones turning. Half speed is in the panel.' }],
      },
      {
        title: 'No flash before the deal',
        was: 'As an opening lifted you saw the whole new table for a moment, then a flicker, then the deal.',
        what: 'The opening lifts onto an empty table, and the deal starts from there.',
        tries: [{ label: 'A chapter’s last card', lab: 'lotr', entry: 'rEnd', look: 'Tap Run, and watch the moment the chapter opening lifts: no cards should show until they start flying in.' }],
      },
      {
        title: 'A card joining the row flies down from the tree',
        was: 'The new card just appeared in the lineup. A face-up card that got uncovered had no animation at all, and a mini revealed mid-chapter flipped front to front.',
        what: 'On either phone, the card leaves its mini in the tree and flies, growing, to its place in the row. A mini turning over goes from its back to its face first.',
        tries: [
          { label: 'A card that turns over first', lab: 'lotr', entry: 'rStay', look: 'Tap Run. After Priya’s popup: the mini turns from its back to its face, then the card flies down into the gap.' },
          { label: 'A face-up card, uncovered', lab: 'lotr', entry: 'rUncovers', look: 'Tap Run. With nothing to turn over, it should fly straight down.' },
          { label: 'From the player who took', lab: 'lotr', entry: 'rStay', seat: 'them', look: 'Tap Run. On Priya’s phone: the same flight.' },
        ],
      },
      {
        title: '“Reveals n” slides with its card',
        was: 'When cards slid around, the pill popped back into place after they had stopped.',
        what: 'A card that moves carries its pill with it, already showing its new count. A card that stays still still updates with the small pop.',
        tries: [
          { label: 'Four become three', lab: 'lotr', entry: 'rDown', look: 'Tap Run, and watch the pills as the cards slide into one row: they stay on their cards, with no pop afterwards.' },
          { label: 'A take that reveals two', lab: 'lotr', entry: 'rShift', look: 'Tap Run. The pill rides on the card that slides.' },
        ],
      },
      {
        title: 'The dot on a brazier both sides hold',
        was: 'The small dot was always red, even on Sauron’s phone where the flame is red too.',
        what: 'It’s the other side’s colour: yellow on Sauron’s phone, red on the Fellowship’s.',
        tries: [
          { label: 'As Sauron', lab: 'lotr', entry: 'sharedRegion', seat: 'them', look: 'In the Regions’ row: a red flame with a yellow dot.' },
          { label: 'As the Fellowship', lab: 'lotr', entry: 'sharedRegion', look: 'The same brazier: a yellow flame with a red dot.' },
        ],
      },
      {
        title: 'The danger strip stands still',
        was: 'The warning bar vanished during every move, then replayed its whole wipe animation.',
        what: 'It stays up through every move, and its number rolls when it changes. It only wipes in for a new danger.',
        tries: [
          { label: 'A move with the strip up', lab: 'lotr', entry: 'dHold', look: 'Tap Run. The table resets once as it starts; from there the strip should not move or wipe, all through the move.' },
          { label: 'A step closer', lab: 'lotr', entry: 'dTick', look: 'Tap Run. Once the move has played, “2 steps” should roll to “1 step”, with no wipe.' },
        ],
      },
    ],
  },
  {
    decision: 201, hash: 'bca6ed8', date: '2026-10-31',
    subject: 'Lord of the Rings Duel: every move told in the popup, a table that stands still, rings one by one; motion labs for it and 7 Wonders Duel',
    changes: [
      {
        title: 'The popup tells every move',
        was: 'Only some of the other player’s moves opened the popup, so a plain green or blue card could pass without you seeing what it was.',
        what: 'Whatever they take, the popup opens: the card flies up from its slot into the window, and when the popup times out (or you tap it) flies on to where it belongs.',
        tries: [
          { label: 'A green card', lab: 'lotr', entry: 'pGreen', look: 'Tap Run. It flies on from the window to its brazier.' },
          { label: 'A blue card', lab: 'lotr', entry: 'pBlue', look: 'Tap Run. It flies on to the Nazgûl’s token, and the road walks.' },
          { label: 'A yellow card', lab: 'lotr', entry: 'pYellow', look: 'Tap Run. It flies to mid-screen and breaks into coins.' },
          { label: 'A grey card', lab: 'lotr', entry: 'pGrey', look: 'Tap Run. It flies into her skills on the top bar.' },
          { label: 'A purple card', lab: 'lotr', entry: 'pPurple', look: 'Tap Run. The popup first, then her maneuvers.' },
          { label: 'A discard', lab: 'lotr', entry: 'pDiscard', look: 'Tap Run. The card burns where it stands in the window, and its coins rise from the burn onto her coin.' },
          { label: 'A Landmark', lab: 'lotr', entry: 'pLandmark', look: 'Tap Run. The Landmark in the popup, then the map sheet.' },
        ],
      },
      {
        title: 'The popup keeps its time',
        was: 'The other player choosing a Region a second later cut the popup short.',
        what: 'It stays its full time, and until they choose it says which Regions are on offer.',
        tries: [{ label: 'A red card', lab: 'lotr', entry: 'pRed', look: 'Tap Run. Priya picks about a second in. The popup stays its full time, reading “Choosing … or …”, then the map sheet follows.' }],
      },
      {
        title: 'The opening holds the popup',
        was: 'A first move made during the chapter opening played out underneath it, unseen.',
        what: 'The move waits until the opening has gone.',
        tries: [{ label: 'Priya moves during the opening', lab: 'lotr', entry: 'pOpening', look: 'Tap Run. Priya moves while the opening plays; the popup comes only once it has gone. Try tapping to skip the opening, too.' }],
      },
      {
        title: 'The table stands still',
        was: 'The sky, the road and the tree slid up and down as the number of front cards changed.',
        what: 'They never move, whatever the cards do.',
        tries: [
          { label: 'Three cards left', lab: 'lotr', entry: 'rDown', look: 'Tap Run. Four become three: one row, larger, in the middle. Keep your eye on the road: it doesn’t move.' },
          { label: 'A danger strip', lab: 'lotr', entry: 'dangerQuest', look: 'The strip takes its band from the cards, which are a little smaller; the road stands where it does on every other screen. Play a card by hand: the cards keep their size through the move.' },
          { label: 'A chapter’s last card', lab: 'lotr', entry: 'rEnd', look: 'Tap Run. The next chapter deals into the same frame.' },
        ],
      },
      {
        title: 'One row floats, larger',
        was: 'A short row sat at the bottom with cards the same size as ever, leaving a gap above it.',
        what: 'Three cards or fewer sit in one row in the middle of the same space, growing as there are fewer.',
        tries: [
          { label: 'Three cards', lab: 'lotr', entry: 'rThree', look: 'One row, floating in the middle.' },
          { label: 'Two cards', lab: 'lotr', entry: 'rTwo', look: 'One row of two, larger.' },
          { label: 'One card', lab: 'lotr', entry: 'rOne', look: 'A single card, at its largest.' },
        ],
      },
      {
        title: 'No more 2 × 2 → 3 × 1 → 2 × 2',
        was: 'Taking from four cards slid the others into a row of three, then back to 2 × 2 once the new card was revealed.',
        what: 'A take that will reveal a card holds that card’s place, so nothing closes up only to open again.',
        tries: [
          { label: 'Four cards, reveals one', lab: 'lotr', entry: 'rStay', look: 'Tap Run. The other three don’t move at all.' },
          { label: 'A take that reveals two', lab: 'lotr', entry: 'rShift', look: 'Tap Run. The row grows, so the others slide, once, straight to their places, still in left-to-right order.' },
          { label: 'From your own phone', lab: 'lotr', entry: 'rStay', seat: 'them', look: 'Priya’s phone: the same take, from the player who made it. Tap Run, or play it by hand from her read.' },
        ],
      },
      {
        title: 'Rings drawn one by one',
        was: 'The 3-ring card showed “3” and a ring.',
        what: 'It shows three ring icons, on the card and in the tree.',
        tries: [{ label: 'The 3-ring card', lab: 'lotr', entry: 'pThreeRings', look: 'Three rings on the card; tap Run to see them in the popup too.' }],
      },
      {
        title: 'Regions on the tree’s red cards',
        was: 'A red card covered in the tree only showed “1 + flag”.',
        what: 'It shows its Regions beside that, in the strip you can see. At 375 wide there’s only room for the count and Regions.',
        tries: [{ label: 'Look at the tree', lab: 'lotr', entry: 'rStay', look: 'The red cards in the tree, above the row. Tap one to read it.' }],
      },
      {
        title: 'Motion labs for both games',
        was: 'Neither game had a way to watch a move on its own.',
        what: 'Pick a move, tap Run, watch it from either seat, on a table of its own.',
        tries: [
          { label: 'Middle-earth’s lab', lab: 'lotr', entry: 'pBlue', look: 'Use the panel’s list for any other move or situation. Half speed is in the panel.' },
          { label: '7 Wonders Duel’s lab', lab: 'duel', entry: 'mBuild', look: 'Use the panel’s list for any other move or situation.' },
        ],
      },
    ],
  },
  {
    decision: 199, hash: '8c4cc3b', date: '2026-10-29',
    subject: 'Lord of the Rings Duel: every Alliance token has its own picture in C4',
    changes: [{
      title: 'Each Alliance token’s own picture',
      was: 'Two tokens of one Race showed the same picture.',
      what: 'The choice of Alliance token shows each token’s own picture.',
      tries: [{ label: 'Choosing a token', lab: 'lotr', entry: 'choiceAlliance', look: 'The tokens on offer: no two pictures match, even for the same Race.' }],
    }],
  },
  {
    decision: 198, hash: 'bc3cf3b', date: '2026-10-28',
    subject: 'Lord of the Rings Duel: the read lands exactly on its slot, and the chapter opening fades out fully',
    changes: [{
      title: 'A read lands exactly',
      was: 'Closing a read, the card landed slightly off and snapped into place, especially if you’d pressed and held it first.',
      what: 'Reading a card leaves its space empty, and closing it flies the card back onto its slot with no snap.',
      tries: [{ label: 'Read a card, close it', lab: 'lotr', entry: 'chapter2', look: 'Hide the panel, tap a front card, then close its read. Press and hold a card before you let go, too.' }],
    }],
  },
]
