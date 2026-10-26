# Building with Party Games' design system

Party Games is a phone app for playing party and board games round a real table: one phone per player. Design every
screen for a portrait phone, 375 × 812 (it must also fit 375 × 667), with no page scrolling. Read
`guidelines/design-context.md` before composing a screen: it has the rules this page only summarises.

## Setup: the lamp

Everything is drawn on a dark table lit by one game's lamp. Wrap each screen in `GameThemeProvider` with that game's
flavor; without a flavor you get the hub's neutral brown lamp.

```jsx
const { GameThemeProvider, getGame, useGameTheme, Screen, TopStrip, ActionTray, PrimaryButton, Token, RoomCode, type, colors } = window.PartyGames

function Lobby() {
  return (
    <GameThemeProvider flavor={getGame('spyfall')}>
      <Screen style={{ minHeight: 812 }}>
        <TopStrip phase="Lobby" />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, padding: '32px 16px' }}>
          <RoomCode code="K7QM2X" centered noShare />
          <p style={{ ...type.body, color: colors.smoke, margin: 0 }}>Read the code aloud.</p>
          <Token name="Dela" initials="DE" you />
        </div>
        <ActionTray safeBottom={false}><PrimaryButton label="Start game" /></ActionTray>
      </Screen>
    </GameThemeProvider>
  )
}
```

Game ids for `getGame`: `botc` (Clocktower: gold "you", Cinzel titles), `fakeArtist`, `whatOnEarth`, `spyfall`,
`twoRooms`, `prey`, `harmonies`, `skull`, `duel`, `dc`, `wingspan` (coming soon). Each flavor has `lamp`, `cardBack`,
`emblem`, `shortName`. `duel` (7 Wonders Duel) and `dc` (the DC Deck-Building Game) have their own look inside the
game, not drawn with these parts: use their flavor only for their Home box and Create room, never for their game
screens.

Do not use `Screen`'s `fixedHeight` in a design: it pins the screen to the browser window. Give `Screen` a
`minHeight` instead. `Sheet` and `Toast` are fixed to the window too: put them in a box with
`transform: 'translateZ(0)'` and a set height to keep them inside a frame.

## What's here: one design system, grouped by game

The parts are grouped. **Shared** and **Lobby** are used by every game drawn with the lamp; **Home** is the hub (Home,
More games, Create room's box, Join room). Each game then has its own group with the parts only it uses, starting
with its lobby object. Build a game's screen from its own group first, then Shared. Never use one game's parts in
another game.

- **Home:** `TabletopScene` is the whole of Home (pass `mainGames` and `homeExtras`); `MoreGamesScene` is More games
  (`moreGames()`). At most five games on the stack and two beside it.
- **A lobby** is always `LobbyLayout`. A game with a lobby object passes it as `scene` (Fake Artist
  `SketchbookScene`, Spyfall `DossierScene`, Skull `PubScene`, Two Rooms `DoorsScene` around a `TokenGrid`, What On
  Earth `BoardScene` around a `TokenGrid` or two `BoardSide`s); otherwise pass `seats={<TokenGrid … />}`. Settings
  go in one `SettingsStrip` (`strip`) that opens a `Sheet`; the page never scrolls. `LobbyLayout` is fixed-height:
  in a design, hold it in a 375 × 812 box with `transform: 'translateZ(0)'` and `'--pg-app-h': '812px'`.

## Start from the real screens

Every game has a part that runs its real screens on a local table, in situations played through the game's own
rules (Sam is you and hosts; nothing invented): `ClocktowerScreen`, `DuelScreen`, `HarmoniesScreen`, `DcScreen`,
`FakeArtistScreen`, `SpyfallScreen`, `SkullScreen`, `TwoRoomsScreen`, `WhatOnEarthScreen`. Each takes a
`situation` (listed in its doc). They are fixed-height: hold one in a 375 × 812 box with
`transform: 'translateZ(0)'` and `'--pg-app-h': '812px'`. Design changes as edits to what these show, and take a
part's data from the game's helper object (`clocktower`, `duel`, `harmonies`, `dc`), never invented.

## Clocktower (Trouble Brewing, Bad Moon Rising)

Drawn with the lamp (`getGame('botc')`) plus a sky that changes with the phase: pass `skyPhase` to
`GameThemeProvider` (`'lobby'`, `'reveal'`, `'night'` with `lightsDown`, `'dawn'`, `'day'`, `'execution'`,
`'resultGood'`, `'resultEvil'`). The sky is fixed-position: put the provider inside a box with
`transform: 'translateZ(0)'`. "You" is gold here, titles are Cinzel (`typeFor(lamp)`), characters are `Medallion`s
(`surface` `'day'`, `'night'` or `'bone'`). Data: `clocktower.situation(id)` (a GameState), `clocktower.roles`,
`clocktower.scriptRoles('troubleBrewing' | 'badMoonRising')`, `clocktower.roleCounts(n)`. Prey is not in scope.

## Harmonies

The lamp (`getGame('harmonies')`) with its own art: `HexBoard` (side `'A'` rivers or `'B'` islands), stacked
tokens, `AnimalCard`, `SpiritCard`, the `SupplyBoard`. Data: `harmonies.situation(id)`, `harmonies.cardById`,
`harmonies.seats(st, harmonies.you, { scores })`, `harmonies.scorePlayer`, `harmonies.habitatMatches`.

## DC Deck-Building Game: its own look

The Newsstand: comic newsprint, Bangers display type, ink outlines, hard shadows. Not the lamp, not the Shared
parts: `DcFrame` is the ground (it fills the app height; pass `height: 'auto'` for a part), `DcBottomBar` with
`DcPrimaryButton` / `DcSecondaryButton` / `DcWaitingButton`, `Shout`, `Caption`, `Pill`, `CardFace`.
Justice League Dark is the night edition: wrap in `<DcNight.Provider value>` and use `DcFrame on="ink"`. Colours
and type: `dc.color`, `dc.font`, `dc.night`. A card's face data: `dc.face('robin')`; a table: `dc.situation(id)`.
Card art loads from the live app (botc-controller.vercel.app); never use the publisher's card images.

## 7 Wonders Duel: its own look

Inside the game, Duel is not drawn with the lamp or the Shared parts. It has its own skin (Horizon: Forum titles,
Figtree text, a sky that turns from dawn to dusk over the three Ages) and its own controls: `DuelScene` (the
screen), `DuelBackdrop`, `DuelBar` (not TopStrip), `DuelButton` (not PrimaryButton), `DuelPanel` (not Sheet),
`DuelMoment`. Colours come from `duelSkin` (`duelSkin.you.colour` is your gold, `duelSkin.them.colour` their lapis,
`duelSkin.plate` panels, `duelSkin.card` card faces, `duelSkin.ages[age]` the sky and ground); type sizes from
`duelType`. A surface outside `DuelScene` needs `style={{ ...duelSkinVars }}`. Only its Home box and Create room use
the lamp (`getGame('duel')`).

**Start from the real screens:** `<DuelScreen situation="ageII" />` (also `lobby`, `draft`, `ageI`, `ageIII`,
`progress`, `endCivilian`, `endMilitary`, `endScience`; `seat="opponent"` for Priya's phone) runs the game itself.
For a part's data use `duel`: `duel.situation(id)` is that game's state, and `duel.slotViews(st, duel.you)`,
`duel.citySummary(st, pid, duel.you)`, `duel.cardPrice` + `duel.costViewOf`, `duel.cards`, `duel.wonders`,
`duel.progress` give exactly what the screens show. Never invent cards, prices or names.

## Styling: inline styles from the tokens, no class names

There is no utility-class vocabulary to write. Style your own layout with inline `style` objects built from the
exported tokens; the components style themselves.

- **Lamp colours** (change per game): `const { lamp } = useGameTheme()`, then `lamp.table` (screen background),
  `lamp.raised` (sheets, rows, inputs), `lamp.pool`, `lamp.accent`, `lamp.deep`, `lamp.hud`, `lamp.night`, and
  `lamp.you` / `lamp.onYou`.
- **Fixed colours**: `colors.chalk` (text and icons), `colors.smoke` (secondary text, on the table only),
  `colors.bone` with `colors.ink` text (the face of a card), `colors.good`, `colors.evil` (also danger),
  `colors.highlighter`. Translucent: `chalkA(0.1)`, `inkA(0.35)`.
- **Type**: spread a step into a style: `type.moment`, `type.title`, `type.heading`, `type.caption`, `type.lead`,
  `type.body`, `type.label`, `type.small`, `type.token`, `type.code`, `type.clock`, `type.tally`. Use
  `typeFor(lamp)` instead of `type` inside Clocktower so titles come out in Cinzel.
- **Shape and space**: `radius.card` (14), `radius.button` (10), `radius.sheet` (24), `space[1]`…`space[7]`
  (4, 8, 12, 16, 24, 32, 48), `gutter` (16), `cardShadow`, `cardEdge`.

## Rules the components can't enforce

- **Yellow is you.** `lamp.you` appears only on your own `Token` (`you`), the one `PrimaryButton` on a screen, and
  the `ActionTray` edge (`yourTurn`). Never use it for anything else, and never put two primary buttons on a screen.
- One `LampPool` per screen, under the one thing that needs attention. It needs a `position: relative` parent.
- Sentence case everywhere; no capitals for emphasis, no emoji: use `Icon` (`name="check"`, `"close"`, `"back"`,
  `"plus"`, `"minus"`, `"share"`, `"sliders"`, `"book"`, `"person"`, `"leave"`, `"eye"`, `"alert"`, and the game
  emblems `"clocktower"`, `"brush"`, `"saucer"`, `"pin"`, `"doors"`, `"skull"`, `"harmonies"`, `"duel"`).
- Face-down cards show `PrintedCardBack` with the game's own `id={flavor.cardBack}` and `lamp={flavor.lamp}`.
- Fonts (Bodoni Moda, Recursive, Cinzel) load from Google Fonts through `styles.css`.

## Where the truth is

`components/<group>/<Name>/<Name>.prompt.md` and `.d.ts` for each part's props and when to use it; `guidelines/design-context.md` for
the system's rules; `styles.css` (and `_ds_bundle.css` behind it) for the motion classes the components use.
