# Tend: Valley Road, every screen

The chosen look for Tend, written so it can be built without opening `index.html`.
Status: a design for approval. Nothing here is built in the app yet.

- `index.html`: the design board (self-contained, open it from disk). All drawing code is in its one `<script>`: the icon dictionary `I`, `pano()`, `farm()`, `manifest()`, `dig()`, `water()`, `stage()` and the live phone.
- `shots/w1100-*.png`, `shots/w400-*.png`: each group at 1100 px and 400 px page width.
- `shots/phones/NN-group-name.png`: each of the 41 phones alone at 390 x 844.
- `shots/live-*.png`: the interactive phone after scripted taps.

Data comes from `src/data/tend/` (`sheets.ts`, `items.ts`, `tasksA.ts`, `neighbors.ts`, `fishing.ts`, `objectives.ts`). Names and costs below are copied from there.

## 1. The idea

The printed pastel sunset becomes one valley drawn in four layers. A road along the bottom is the navigation: six stops, and travelling between them slides the valley. Each stop shows one board.

Six principles:

1. The stage never moves: panorama, board, hand, road, bar are the same five bands at every stop and every phone size.
2. The road is the navigation. A red dot on a stop means something there can be paid now.
3. The whole farm fits the width: 11 columns, 35 px squares at 390 wide (39 at 430, 34 at 375). No panning.
4. What you hold sits in the hand row: the running task as a card, the neighbor cards as a fan, then goods.
5. Family colour means the same thing everywhere (goods, awnings, stalls, task cards).
6. Things travel to where they pay: a good flies from the hand to its box and lands as a cross; a find flies back to the hand.

## 2. Colours and type

Type: Bricolage Grotesque (500, 700, 800) inside the phone; minimum 12 px; key numbers 800 weight. Shapes: 1.5 px ink borders, hard shadows `0 3px 0` (no blur), radii 7 to 14 px.

| Token | Hex | Use |
| --- | --- | --- |
| ink | #23202F | text, borders, dark buttons |
| cream | #F7F1E3 | chips, sheets, light buttons |
| sand | #F1DCC3 | phone background, hand row |
| road | #E7C39E, dashes #B98A6A | the road band |
| farm | #6BBF4A (tint #CDEABC) | farm goods, Tend, farm awnings, Done button |
| mining | #F2B84B (tint #FBE3AE) | mining goods, Mine, tool awnings |
| fish | #5EB5DC (tint #C6E4F4) | fish goods, Fish, rod awnings |
| social | #E5524E (tint #F6C4C1) | cards, heart, payable box edge, red dot |
| badge | #5B2A6E (tint #D9C2E3) | medals, badge awnings |
| wood | #7A4A6A (tint #DEC6D6) | log, stump, Chop |
| gold | #FFE27A (shadow #B98A10) | selection, legal squares, Energy, Place |
| sky bands, top to bottom | #5E5AA6 #7C63AE #A870B0 #D27FA6 #F09A92 #F7B88C #FBD69A | flat bands, no gradient blur |
| sun | #FFE9A8 with two pale rings | sits 3 px lower each round |
| far mountains | #D88FA6, lit faces #F3B9A8 | layer 1 |
| mid hills | #B583B6, #9A78B4, small trees #8565A6 | layer 2 |
| near ground | #7DBB8E, rim #B9E0A8 | layer 3 |
| front grass | #3E7A62, #4E8A6E | layer 4 |
| farm grass | #80BE92 / #8CC79A checker, off-sheet #5FA07C | farm board |
| tilled soil | #B8797A (watered #8C5568) | farm board |
| board backgrounds | Woods #3B2440, Farm #F1DCC3, Pond #1F5F8A, Mines #4A3320, Shop #F3E2C6, Depot #3A2850, Geode #4A4458 | |
| player colours (stand-in) | #E5524E, #5EB5DC, #F2B84B, #6BBF4A | lobby and results |

Task card colours: Tend #6BBF4A, Chop #7A4A6A (cream text), Mine #F2B84B, Fish #5EB5DC.

## 3. The stage (390 x 844, y in px)

| Zone | y | Height | Contents |
| --- | --- | --- | --- |
| Panorama | 0 | 156 | Four layers. Title chip top-left at (10, 50): place name 16 px/800 on ink, one 12 px line under it. Coin and energy chip top-right: coin icon, count 20 px/800, divider, bolt, count. Two clouds drift. |
| Edit band (only in Edit) | 124 | 32 | Gold and cream diagonal stripes, dashed ink edges, "EDIT ON · rule checks are off", a "Turn off" button. |
| Board | 156 | 474 | The stop's board. Scrolls inside itself where noted (a 4 px scroll thumb at the right). |
| Belt or mode strip (Farm only) | 580 | 50 | Overlays the foot of the board zone (the farm itself is 420 tall, so nothing is covered). |
| Hand row | 631 | 60 | Task card 112 x 56 tilted -2 degrees; neighbor fan 44 x 56 with a count; goods as 44 x 50 tiles in the family tint with a count badge. |
| Road | 692 | 68 | Six stops, 65 px each: a 30 px disc in the stop's colour with a small icon, 12 px label. Current stop has a cream and ink double ring. A small rover sits above the current stop. Dashed centre line. |
| Bar | 764 | 46 | No task: Undo (92 wide, cream) + Finish round (ink). Task running: Undo + Energy +1 (gold, 128 wide) + "Done with Tend" (green). |
| Home indicator space | 810 | 34 | empty |

Stops, left to right: Woods (#B98AAE, tree), Farm (#6BBF4A, barn), Pond (#5EB5DC, drop), Mines (#F2B84B, pick), Shop (#E5524E, awning), Depot (#B58BE8, crate). Titles: The Woods / "Chop level 3 of 10"; Homestead / "Round 5 · Season 1"; The Pond / "Rod: plus"; The Mines / "Mine level 2 of 10"; Commissary / "the farm ledger"; Zenith Depot / "Cargo · N points".

Panorama landmarks on the near layer, one per stop, 150 px apart: purple pine cluster with a stump; red barn, cream silo, windmill, fence; pond with reeds and a jetty; amber mountain with a timbered mine mouth and an ore cart; cream shop with a red striped awning and a sign; cream rocket with a teal nose on a pad with crates.

Short phone (375 x 667): the panorama shrinks to a 56 px strip; farm squares are 34 px (408 tall); the other four bands keep their sizes.

## 4. Screens

### Group 1: Farm (Homestead)

The board is the printed farm, 11 x 12, 35 px squares, in a 385 x 420 rounded panel. Outline rows (`#` is a square):
`#########..`, `#########..`, `##########.`, `##########.`, `##########.`, `#########..`, `###########`, `###########`, `..#########`, `..#########`, `....#####..`, `....#####..` (107 squares). Printed fences at (row, col) 0,0 0,1 0,2 0,3 1,0 2,0 3,0. Printed tilled squares: rows 10 and 11, columns 4 to 6. Off-sheet cells are darker green with bushes.

A crop is a soil block with one small icon per square and a 24 px die at its top-right corner (white; yellow when the face gives its good). An animal is a pale pen (#B5DDA4) with one large animal and its die. Sizes and dice: small crop 2x2 (Pineapple; faces 1, 2*, 3, X*), medium 3x3 (Pink lotus; 1, 2*, X*), large 4x4 (Orange nest; 1, 2*, X*), trellis crop 2x2 (Blue bird berries; 1, 2*, 3, X*), small animal 2x2 (gives Tiny orange sprout; 1, 2*, 3, R*), medium 3x3 (Purple flower; 1, 2*, R*), large 4x4 (White bucket; 1, 2*, R*). Starred faces give the good.

The belt: seven 50 x 48 pockets: Till, Fence, Plant (opens sizes), Animal (opens sizes), Water, Move, Grow. The chosen pocket is ink.

1. Fresh sheet: empty farm with printed fences and tilled squares; coins 0, energy 0; hand shows the cream "Tasks, 2 cards to do" card and no goods.
2. Mid-game: large crop at (1,1) on face 2 (yellow), watered medium crop at (0,6) face 1, pineapples at (6,0) face 3, berries on a trellis at (3,8) face 2 (yellow), hens in a pen at (7,8) ringed by fences. Hand: Tend card "2 left", fan, Log x2, Orange rock, Pineapple. Red dot on Shop. Bar in task form.
3. Tilling: three picked squares numbered 1 to 3 with dashed cream edges. The belt is replaced by an ink mode strip: tool icon, "Tilling / 3 picked · 1 Tend action each", Cancel, gold "Till 3".
4. Planting a medium crop: every legal top-left square has a cream dot with an ink ring; the chosen 3x3 is a dashed gold block with the crop icon and a die on 1. Strip: "Plant: medium 3 x 3 / Tap a dotted square · 1 action", Cancel, Plant.
5. Watering: waterable crops get a 3 px blue outline. Strip: "Watering / Tap a crop · 1 Tend action", Stop. A dotted arc carries an Orange nest from the large crop to the hand.
6. Tool belt, Plant open: a cream fly-out above the belt with five buttons: Small 2x2, Medium 3x3 (chosen, green), Large 4x4, Trellis x1, Berries.
7. Edit mode: the edit band under the panorama; everything else as mid-game with no task.

### Group 2: Shop (Commissary)

Board background #F3E2C6, scrolls inside its frame. A box is a 30 px white square with the good it costs drawn faintly inside. States: plain; next on a track (gold ring); payable now (2.5 px dashed red edge, pulsing, icon full strength); crossed (ink X over a sand fill).

1. Top of the ledger. Four tracks, each a header (icon, name, "N of M crossed") over a row of 34 px boxes:
   - Chop: coin, coin, Log x4, Stump x2, Bone, Pink jar (3 crossed).
   - Mine: coin, coin, Blue rock x2, Orange rock x2, Purple crystal x2, Geode x2 (2 crossed).
   - Left neighbor: Log, Purple card, Stump, Fossil, Bone, Red card, Heart, Pink jar (1 crossed).
   - Right neighbor: Blue rock, Red card, Orange rock, Purple crystal, Geode, Purple card, Heart, Rainbow rock (2 crossed).
   - Then "Energy bars · +1 action once per task": three small shopfronts Bar 1 to 3, each 3 coins (Bar 1 paid and "ready", Bar 2 one coin paid).
   - The Trellis and Small animals fronts peek in below.
2. Shopfronts. Each cost area is a card 181 wide with a striped awning in its family colour (name left, progress right), then one line per purchase: its boxes, then the reward icon and a green tick when the line is done. Two columns:
   - Trellis (4 lines: Log, Log, coin), Small animals (4 lines: 2 coins), Medium animals (3 lines: 3 coins), Large animal (1 line: 4 coins), Upgraded rod (Log, 3 coins; makes the catch a plus), Upgraded rod 2 (Stump x2, 2 coins; makes it 3x3).
   - Shown state: two trellis lines done and the third payable; one hen line done and the next half paid; medium line payable; rod done.
3. Tools, lures and the bridge: Upgraded tools, Upgraded hatchet, Upgraded pick axe (each two lines: Orange rock, Red card, coin, coin; then Purple crystal, Purple card, coin, coin; each line +1 action for Tend, Chop or Mine). Lures (choose one line): 3 coins + Pink jar, or 3 coins + Rainbow rock (+1 Fish action). Broken bridge (two lines: Log, coin, Blue rock; Log, coin, Orange rock; opens the River). A last card "Orders: projects and badges are at the Depot".
4 and 5. The other home for Orders (alternative, if they stay on the Shop): the nine projects as rows, then the nine badges as cards. Same content as Depot Orders below.

### Group 3: Depot (cargo)

Board background #3A2850, cream text. A two-way switch at the top: Manifest | Orders.

Manifest: 8 rows x 12 columns of 29 px boxes, split by cream rules into three stalls of four columns. Above each stall: "Stall N" and its points, underlined in its family colour. Under each: "farm boxes x0 / others 1 each", "farm boxes x2", "fish boxes x0" (stalls: columns 0-3 farm 0, 4-7 farm 2, 8-11 fish 0). Left gutter: the row's free task icon, rows 1 to 8: Tend, Fish, Chop, Mine, Tend, Fish, Chop, Mine; it turns green when the row is full. Placed goods are polyomino pieces in the family tint with an ink outline and the good's icon on one box. Shapes by good: 1 box (Tiny orange sprout, Pineapple, rocks, crystal, small sea creatures, Red card), 2 in a line (Fossil, 2-coin fish, Purple card, Orange medal), 3 in a line (Pink lotus, Bone, Orange shell, 3-coin fish, Blue and red medal), L of 3 (Purple flower, Blue bird), U of 5 (Orange nest, White bucket, Purple medal), T of 4 (Blue gem, Blue ribbon medal), 2x2 square (Rainbow rock, Pink jar, dragonfly, axolotl, Heart). Log and Stump have no shape.

1. The manifest: 13 pieces placed; a text panel under the grid: "Tap a good in your hand, then a box…", "Row 1 · 11 of 12", "Boxes filled 33 of 96".
2. Placing preview: the Red-orange masked fish is selected in the hand (ink outline); a dashed gold 3-box ghost sits on the grid; panel: icon, "Red-orange masked fish · 3 boxes · 1 of 2 ways", buttons Rotate, Place (gold, wide), Cancel.
3. A full row gives a free task: row 1 is full, a gold glow runs across it, its gutter mark is green, a gold pill "Free Tend task" and a dotted arc go to the Tasks card, which reads "1 free task".
4. Orders: nine project rows (name, boxes, reward):
   Intern Program 3 coins (any free task); Seasoned Explorer Stump, Fossil, Bone, Pink jar (doubles a badge); Buyback Program 3 coins (wild); Wood 1 coin; Exo Wood 3 coins; Red Blueprint 3 coins; Copper 1 coin; Iron 3 coins; Purple Blueprint 4 coins.
   Then nine badge cards (purple awning: name, points), each with three lines of three goods and a medal per line: Basic Woods 5, Basic Mines 10, Basic Fishing 5, Adv. Woods 5, Adv. Mines 10, Adv. Fishing 10, Plants 15, Animals 15, Generalist 20. Line contents are in `sheets.ts`; the lines drawn in the mockup are stand-ins.

### Group 4: Woods and Mines

Board: one status line ("Dig a square next to an open one" / "13 of 49 open"), then the 7 x 7 scratch grid of 48 px squares with a column of round cost marks down the left (1 for rows 1-3, 2 for rows 4-7), then two lines of rules text. Covered squares are striped foil (Woods #B58BB0 then #8F6590 for rows 4-7; Mines #E9B45E then #C98A3A). A square that can be dug now has a 3 px gold inner edge and shows its cost. Open squares are dark and show the find: nothing, Log, Stump, Mushroom (+1 action and a coin), Fossil, Bone, Blue gem, Geode, green level-up arrow, +1 or +2 actions. The bottom row opens the Lake (Woods) or Grotto (Mines).

1. The Woods, Chop running: plum Chop card in hand "2 left"; bar in task form.
2. The Mines, Mine running: a Fossil flying to the hand on a dotted arc.
3. The Mines with no task: grid at 60%, no gold edges, a cream banner over it: "No Mine task is running. Start one from your Tasks card." with an "Open Tasks" button; bar is Undo, Finish round.

### Group 5: Pond and Geode

Board background #1F5F8A. Top: four place tabs (Pond chosen; River "bridge", Lake "woods", Grotto "mines" are locked and name what opens them). Then the 5 x 5 water grid of 50 px squares with white column numbers above and black row numbers at the left. Right of the grid: gold "Roll for me" button, a note "Rod: plus, the square and its four sides", a note "2 catches left this task". Under the grid: two rows of six 42 px die faces 1 2 3 4 5 T: "Black die, picks the row" (black faces) and "White die, picks the column" (cream faces). T is wild. The chosen face lifts 3 px with a gold ring; after a roll the others dim.

Pond grid, row by row (dash is empty water): Blue sea creature, Blue sea creature, Log, Red-orange masked fish, Blue sea creature / Blue sea creature, Red-orange masked fish, -, -, Blue sea creature / Blue sea creature, -, -, Blue sea creature, Blue sea creature / -, Yellow fish, Blue sea creature, Blue sea creature, Yellow fish / Yellow fish, Blue sea creature, -, Yellow fish, -.

1. Set the dice: black is on 2, white not chosen.
2. Rolled: black 2, white T named as column 2. The centre square has a thick gold edge, its four neighbours a thin gold edge and gold wash. The caught square shows a tick and its fish flies to the hand.
3. The Geode card: grey board #4A4458, title "Geode card / from the mines · no action", "Open a geode" and "Back to the Pond", the same grid and dice. Geode grid: Orange shell, Bone, Orange shell, Blue gem, Orange shell (twice) / Bone, Rainbow rock x3, Blue gem / Bone, Fossil x3, Blue gem / Fossil, Bone, Fossil, Blue gem, Fossil. Rolled 3 and 4: a Rainbow rock flies to the hand.

### Group 6: Sheets

A sheet is a cream panel with 22 px top corners and a grab handle, rising from the bottom over a 62% ink veil (rgba(35,32,47,.62)). Title 24 px/800 left; right: "Look around" (outlined) and "Close" (ink), both 44 tall.

1. Tasks: an Edit toggle beside Look around. Two task cards, each: coloured name bar, top half (task tags like "Mine x2 or Chop x2", then buttons "Do Tend", "Do Fish", "Skip the top"), a dashed divider, bottom half (condition with a tick circle and "you have N", reward icons, Claim). Shown: Axe Miner (Mine or Chop; 3+ mining levels; 2 Logs) with its top done, Farm Fisher (Tend or Fish; 1+ trellises; Yellow fish) not started. Under them "Free tasks waiting": "Free Tend · row 1", "Free any · Intern".
2. Neighbor cards: two cards side by side (160 x 196): header "Left · Mara" / "Right · Jules", the good or the two goods with "or", footer "Neighbor bonus 1" (blue) or "2" (pink). Under each: "Give to Mara" and what it crosses. Then "Given this game".
3. A good in hand: title is the good's icon and name (Orange rock). Five 50 px rows: Fence "4 squares"; Till "coins only" (greyed); Sell "1 coin"; Place in cargo "1 box · goes to the Depot"; Drop "lost for good" (red). Groundskeeping values: coin = 1 till or 1 fence; Blue rock or Log = 3 fences; Orange rock = 4; Stump or Purple crystal = 5.
4. Place a good (Edit only): every good that has a shape as a 56 x 58 tile in its family tint with its shape drawn in small squares, grouped Farm, Mining, Fish, Social, Badge.

### Group 7: Round flow

These are full screens: a 156 px panorama with the title chip, a step pill row under it (Neighbors, Choose, Work, Finish; the current step is an ink pill), then a sand panel.

1. Neighbor phase: "A gift from your left neighbor, Mara": the card and two buttons "Take Blue bird" / "Take Purple flower". "Your cards · draw two, keep one for the right": the held card and two drawn cards. Swap. "Done with neighbors" (dim until settled).
2. Choose 2 of 5: five cards 120 x 200 in rows of three and two: name bar in the task colour, option tags, condition with a tick if already met, reward. Chosen cards lift 12 px with a gold edge. "Take these two". Cards shown (season 1): Axe Miner, Farm Fisher, Social Butterfly (Tend, Chop or Fish; 2+ neighbor rewards; Red card), Energy Enthusiast (gain 2 coins; 1+ energy bars; any free task), Grower (Tend or Fish; 1+ cargo columns; 3 coins).
3. Performing a task: the Farm stage with the Tend card "1 left", Water chosen, bar Undo, Energy +1, Done with Tend. Actions = 1 + tool upgrades (lure for Fish) + 1 with energy.
4. Finish round: a short sheet "Finish round 5?" naming the goods that will be lost, "Keep playing" and "Finish round".
5. Waiting: sheet "Round 5 done" with a row per player (colour disc, name, "finished" with a tick or "still working"); the bar reads "Next round · waiting for 2" dimmed.
6. Season scoring (start of rounds 6 and 10, and after 12): three season marks (current one ink), "Objectives this season" as rows with name, rule and points (Left Sampler 6 per type of good in stall 1; Socialite 3 per neighbor request; Cruncher 4 per energy bar), "Your season 1" total at 34 px, the table, "On to round 6".
7. Final results: winner card, a table per player (S1, S2, S3, Stall, Badge, Total), a "Your game" strip of six tiles, "See my sheets" and "Play again".

### Group 8: Lobby and Home

1. Create or join: a 420 px panorama at 1.35 scale with "Tend" at 76 px/800 in cream with a hard ink shadow and "a season in the valley · 1 to 6 players". Then: Your name, green "Start a room", "Or join one" with a code field and Join, "Each player uses their own phone. No bots."
2. Waiting room: 200 px panorama, "Room code" in six boxes, six seats in two columns (colour disc, name, "host · you" or "ready"; open seats dashed), the Advanced tasks switch, three numbered steps, green "Start the season".
3. Home tile: on the More games shelf, a 358 x 150 tile showing the valley with "Tend" and "1-6 players".

### Group 9: Travel

Four frames of Farm to Mines (two stops) at 0, 300, 600 and 900 ms, then one live phone. At 300 ms the travel is 15% done (far 7 px, mid 18, near 45, front 58); at 600 ms 85% (38, 102, 255, 332); at 900 ms the layers have moved 45, 120, 300 and 390 px.

The live phone: tapping a stop travels; tapping a crop waters it (die ticks, a yielding face sends its good to the hand); the hen pen gives a sprout; a dashed box at the Shop takes its good or a coin from the hand and gets stamped; a gold-edged square in the Woods or Mines scratches off; Roll for me rolls and lights the catch area; the dashed piece at the Depot places the fish.

## 5. Motion

Only transform, opacity and clip-path animate. Curves: slide `cubic-bezier(.65,0,.35,1)`, settle `(.2,.8,.2,1)`, land `(.3,1.4,.5,1)`, in `(.4,0,1,1)`.

| Moment | Time | What moves |
| --- | --- | --- |
| Travel | 900 ms slide | Layers pan at 0.15, 0.4, 1 and 1.3 of a stop (22.5, 60, 150, 195 px per stop). The rover slides along the road. The old board fades to 50% over 500 ms; the new one swaps in and rises 16 px over 320 ms settle. Always 900 ms, however many stops. |
| Stamp | 420 + 240 ms | The good flies from the hand to its box on an arc 70 px high (settle); the cross drops from scale 1.6 and -8 degrees to rest (land). A finished line's reward flies to the hand. |
| Scratch | 320 ms in | Foil wipes off with `clip-path: inset(0 0 0 100%)`; five flakes fall over 420 ms; the find pops 0.4 to 1.25 to 1 (280 ms land) and flies to the hand. A level-up arrow flies to the Shop stop. |
| Water | 280 + 300 ms | A drop falls; each crop icon squashes 0.9, 1.14, 1; the die flips to its next face. |
| Roll | 600 + 420 ms | Both dice tumble through faces, then the row, column and catch area light. |
| Sheet | 420 ms settle | Rises from the bar; the veil fades to 62% in 240 ms. |
| Golden hour | 58 to 74 s | Clouds drift linearly; crop icons sway 4 degrees on 3.6 s; animals bob 3 px on 2.4 s. |
| Reduced motion | 120 ms | Travel, stamps and wipes become short fades; drift, sway and pulses stop. |

## 6. Icons

All icons are inline SVG on a 24 x 24 grid: flat shapes, one lighter face, no outlines except a 3 px cream edge drawn behind the shape (left off on small UI marks). Used at 24, 32 and 44 px.

Goods (37): farm: Tiny orange sprout (two orange leaves on a stem), Pineapple-like fruit, Purple flower (five petals, yellow centre), Blue bird, Pink lotus flower, Orange nest with flower, White bucket. Mining: Blue rock, Orange rock, Purple crystal (three shards), Fossil (spiral on a brown disc), Bone, Orange shell (scallop), Blue gem (cut diamond), Rainbow rock (striped), Pink jar (corked). Fish: Blue sea creature (branching coral with eyes), Purple sea creature (round, horned), Yellow fish, Pink fish (curled shrimp), White and orange bird-like fish (beak, purple crest), Blue orb creature (ringed orb with fins), Red-orange masked fish (dark mask, crown fin), Green sea serpent (S-curve), Pink and white creature (squid), Grey-green creature (turtle-like), Green dragonfly-like creature, Pink axolotl. Social: Red-white card, Purple-white card, Red heart. Wood: Log, Stump (with a leaf). Badge: Orange-red medal, Blue and red medal, Blue ribbon medal (rosette), Purple medal (star).

Others: coin (gold with a Z), geode token, mushroom, level-up arrow, +1 and +2 action discs, energy bolt, Tend sprout, Chop axe, Mine pick, Fish hook, hoe (Till), fence, trellis, watering can, move arrows, sun (Grow), hen, sheep, cow, wild star, gift, the rover, lock, tree, barn, shop awning, crate, tick, X.

## 7. What changes from today's screens

- Field, Ledger and Cargo tabs become six stops (Farm, Shop, Depot, plus Woods, Pond, Mines).
- The In hand tray becomes the hand row, present at every stop, with the task card and neighbor cards in it.
- The Woods, Mines, Fishing and Geode overlays become stops; they can be visited without a task (read-only).
- Tasks, Neighbor cards and the good menu become sheets over a 62% veil with Look around.
- The 6 x 2 tool grid becomes a seven-pocket belt; Plant and Animal open a fly-out for sizes.
- The task strip moves into the bar (Undo, Energy +1, Done).
- Goods are painted icons instead of initials on chips; the farm-ledger theme is retired for Tend.

## 8. Open choices

1. Where Orders (projects and badges) live: at the Depot as a second page (recommended, group 3 screen 4), or at the foot of the Shop (group 2 screens 4 and 5).
2. The bar swapping Finish round for Energy +1 and Done while a task runs.
3. The 56 px panorama strip on the 375 x 667 phone.

## 9. Stand-ins

Creature and good art is drawn from each item's name (the printed icons were unclear in the photos). Player names, scores, the "Your game" tiles, the lines inside the badge cards, the create and join screen, the Home shelf around the tile, and how many objectives show per season are placeholders.
