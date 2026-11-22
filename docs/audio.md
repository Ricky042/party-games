# Sound and haptics

One engine for every game (decision 411). All sound is Web Audio synthesis: there are no sound files. Screens never touch
the `AudioContext`; they call a cue by name.

## What is in `src/audio/`

- `types.ts`: a game's sound pack is a table of cues (each draws a short sound with the synth), plus an optional haptic per cue. Haptics: `tap`, `select`, `confirm`, `turn`, `alert`, `impact`, `success`, `fail`, `heartbeat`.
- `settings.ts`: muted, sfx volume, ambience volume, three category volumes (`ui`, `play`, `score`; #415), haptics on/off, kept in localStorage `pg-audio`.
- `haptics.ts`: Android uses `navigator.vibrate`; iOS 18 gets a checkbox-switch tick, which only works inside a tap.
- `synth.ts`, `engine.ts`: one `AudioContext`, unlocked on the first tap. Each cue is throttled to once per 40 ms, at most 10 voices at once (each call holds its voice for 500 ms), a limiter on the output, silent while the page is hidden. iOS `audioSession` is `ambient`, so the silent switch is obeyed.
- `useSound.ts`: the hook screens use. `packs/shared.ts` holds the shared cues (always loaded), used only by games with no pack of their own: a game in `PACK_LOADERS` never borrows a shared sound, even while its pack loads (`claimOwnPack`), so no two games share a sound; `packs/index.ts` is a lazy loader (`PACK_LOADERS`, `loadPack`, `loadAllPacks`): each game's pack is its own chunk, loaded when its screen first plays a cue (`cue()` and `useSound()` kick the load). `derive/` holds pure code that turns a screen's own timings into cues.
- Engine v2 (#413): `synth.ts` instruments (string/Karplus-Strong, drum, metal/bell/gong, flute, horn, pad, rattle, noise, `loopNoise`, `loopTone`) with per-voice pan and wet send; `engine.ts` has a shared room reverb and echo, ambience beds (`startAmbience`, hook `useAmbience`), an `onCue` listener and `fadeScene()`. A pack may carry a `trim` table (per-cue loudness) and a `scenes` list (cues that are long scores): `fadeScene()` fades them out, called when a cinematic closes (`nile/Cinema.tsx`).
- Categories (#415): a pack may declare `categories` (cue to `ui`, `play` or `score`, default `play`); each has its own slider next to the sfx volume. A game's in-game Sound panel lists them (Duel: `SoundPanel` and `DUEL_MIX` in `components/duel/Views.tsx`; DC: `components/dc/SoundView.tsx`). `src/components/AmbienceRows.tsx` is an ambience on/off row in the sound lab and the Duel lab. `src/audio/tapSfx.ts` is the delegated tap listener shared by Duel and DC.
- Synth additions for DC (#414): `fm`, `swept`, `timp`, `organ`, a horn attack.
- Flowing voices (2026-11-22): `synth.ts` has `adsr`, `filterEnv`, `delayedVibrato` and `chorus`; `voices.ts` builds instruments that hold and swell on them: `bowed`, `ensemble`, `synthPad`, `reed` (clarinet, oboe, flute), `formantChoir` (vowels, with a morph), `marimba`, `steelDrum`, `epiano`, `lead`. They also stand in for recorded instruments still loading.
- The ear (`tools/audio/ear.ts`, `npm run ear -- <dc|duel|shared|voices> <cue or glob>… [--key G-lydian] [--tag before]`): renders cues offline through the real pack, room and limiter (node-web-audio-api) into `A:claude-workear<pack>`: a WAV, a spectrogram over a waveform, and sustain ratio, decay, onsets, gaps and energy outside the key. Claude cannot hear, so every sound pass is checked with it; sustain under 0.35 reads as plucky.
- Recorded instruments (planned, War of Light first): sources in `A:/claude-work/samples` (VSCO-2-CE and VCSL, CC0; MuseScore_General, MIT, credit). Files go in `public/audio/<game>/`, never precached (`globIgnores`), cached on first use (CacheFirst, `pg-audio-v1`), `immutable` on Vercel (`vercel.json`). Games may reuse a recorded instrument; only the music must differ.
- The sampler (`sampler.ts`, built 2026-11-22): a bank (`bank.ts`, a manifest the prep tool writes) holds zones with a measured root, a range, round-robin takes and a baked loop. `note`, `chordOf` and `line` (legato, 80 ms overlap) play it through the Synth (pitch option, pan, room); until an instrument has decoded, its `fallback` voice plays and the first ask starts the download. `wantBank` fetches the core instruments on the first tap; at most 24 sample voices sound at once. A pack lists its banks in `banks` so the ear tool decodes them before rendering.
- War of Light bank (`banks/dcWol.ts`, written by `npm run prep:samples`): violins, violas, cellos, pizz, horn, flute, clarinet, harp, timpani (hits and rolls), glock, wine glass, bowed vibraphone, chimes, choir (ah, oo; rendered from MuseScore_General with FluidSynth). Budget: 3 MB, 200 s, core 100 s; the bank test holds it. Cues on it live in `packs/dcWol.ts`, fetched when the flavour turns War of Light: `set:wol`, `gameStart:wol`, all nine `ring:<corps>` (each corps bends the Oath its own way: yellow's tritone, red's broken B flat, blue's flute, violet's sigh, orange's greedy climb, indigo's bowed vibraphone, black's chime and sinking choir, white's octave) and the moves `yourTurn`, `powerLand`, `deal`, `turnPass@wol`. The sampler's 24-voice cap counts only voices overlapping a new note's start, since a cue books all its notes up front. Credits: `public/audio/CREDITS.md`. Ratings: the "War of Light Sound Ratings" artifact.
- `audio.test.ts`: tests.
- UI: `src/components/SoundSettingsRows.tsx` (in the You sheet and DC's menu, SOUND and VIBRATION) and the lab `src/screens/SoundLab.tsx` at `/#/sound-lab`. The lab lists each pack by game (its `name`), then by what each cue is for (its `groups`, built from the pack's cue-name lists; a cue in no group shows under Other), with each game's ambience in its section. DC leads with War of Light (the set being worked on: its opening, moves, rings, heroes and Super-Villains, and the `lantern` bed), then what every set shares, then the other sets. Its Back returns to Home's Development tools (`src/screens/homeView.ts`). A new pack sets `name` and `groups`.

## Rules

- No two games share a sound. A game with its own pack has its own version of every name it plays (DC has its own sheetIn, sheetOut, toast, countdown, tick, win, lose and draw); the shared pack is only for games with none.
- No sound or haptic may depend on secret role information. In a hidden-role game the same cue plays on every phone.
- Write no sound code in a screen: add a cue to the game's pack.
- A cue inside an animated show is timed from that show's own times (`derive/duelShow.ts`), never a second set of guesses; its timers are cleared on unmount so a skip stops them.
- A turn cue plays only once the last move has played out and the table is idle, never on a reload.
- Every game's pack needs a cue-name contract file and a test that the pack has every cue. No sound on first render or reload.
- Check by ear in `/#/sound-lab`, then on a phone with the silent switch both ways.

## Packs done

- **7 Wonders Duel** (`packs/duel.ts` and `duelKit.ts`, 'Nile at dusk', about 92 cues, #412, #413): D Phrygian-dominant scale, a `nile` ambience bed, a sound for every tap, tab, sheet, lift, beat and take-show step, 14 moment scores and 12 Wonder scores (`wonder:<short>`). Haptics: lift select, build confirm, shield / warTab / pawnStep impact, tokenLoss alert, a Wonder and the wins success, the losses fail.
  - **Cue-name contract:** `derive/duelCues.ts` names every cue; a test checks the pack has each one. `derive/duelShow.ts` (tested) times a take's cues from the show's own times; `src/screens/duelBeats.ts` times the settle and deal cues.
  - **Wiring:** `src/components/duel/useDuelSfx.ts` is one delegated click listener reading `data-sfx` (`data-sfx="none"` is silent; `data-sfx-ignore` marks lab chrome). `DuelAudio.tsx` mounts it (in `App.tsx`'s Duel block, `DuelSituationScreen`, `DuelLab`). Also wired: `nile/TakeShow.tsx`, `nile/Cinema.tsx`, the end screen (`winPanel`, `countRow`), the lobby (join, leave, startGame, error), the draft.
  - **Not wired on purpose:** plateLand, pillar, pillarPair, warTrail, tokenLift (the take show's cues cover them); deckTap (nothing to tap).
  - **Lab:** a SOUND pill in `/#/duel-lab` (`DuelSoundPanel.tsx`): live cue log, sound settings, an audition button for every cue. "Sound lab" is linked from Home's dev tools and the motion labs list.
  - **No noise (#415):** the user did not like the scraping sound, so the Duel pack has no noise-based whoosh, rustle, rattle hiss, drum noise or sand (all soft tones now), and the cicada-like crickets and reed hiss are gone from the Nile bed.
  - **Sound panel (#415):** the in-game menu has a Sound panel in the Nile's look: sound volume, ambience, sliders for interface, game sounds and scene music, and vibration.
  - **Awaiting the user's listening feedback:** nobody has heard it (agents can't hear).
- **DC Deck-Building Game** (`packs/dc.ts`, `dcKit.ts`, `dcThemes.ts`, loader in `packs/index.ts`; #414): about 200 cues in ui/play/score. Noise is allowed since 2026-11-22 (the user: the old rule came from Duel's scrapey rowing and water, not DC); keep noisy layers quiet so they never mask other sounds.
  - **Cue contract:** `derive/dcCues.ts` (+ test). Per-set variants `name@bn`, `@jld`, `@wol` are tried first by `dcCue` in `components/dc/sound.ts`.
  - **Themes:** 38 hero motifs and 45 Super-Villain themes (each unique, tested), 9 Lantern corps rings, `gameStart` and set stingers. Four ambience beds by set: gotham, crypt, mystery, lantern.
  - **Words to sounds:** `derive/dcWords.ts` maps the motion beats' words to sounds, with an `SfxGate` priority gate; the sequencer drops sfx steps on skip.
  - **Wiring:** delegated taps (`audio/tapSfx.ts`, `useDcSfx.ts`); `DcAudio.tsx` mounted in `App.tsx` outside the keyed screen, `DcSituationScreen`, `DcTutorial`, `DcMotionLab`. Screen events in `DcGameScreen`: yourTurn, incoming (once per attack id, the same sound whether or not you hold a Defense), call, hero picks, draftOpen and gameStart only if the lobby was seen, markPlaying. Overlay mount cues via `dcAuto` / `useMountCue`. `FinalCount` plays count sounds, a drumroll and win or lose themes only if the play was watched (`sawPlay`). The old `buzz()` calls are cue haptics now.
  - **UI:** the DC Sound page (`SoundView.tsx`) replaces the menu's SOUND and VIBRATION items; the DC lab has a SOUND panel (`screens/DcSoundPanel.tsx`, right-edge tab) with audition groups and a live log.
  - **Not wired:** `zone` (JLD organ swell), `yourCardPlayed`, and sounds for log kinds transform, revert, control, pass, swap, salvage, cycle, flashback, offering, morbid, delirium, surveil and end beats.
  - **Rule:** hidden information never changes a sound.
  - **Awaiting the user's listening feedback:** nobody has heard it (agents can't hear).

## The plan (user's rulings, 2026-11-22)

1. Per-game packs: 1a DC (done, #414; awaiting a listen) and Heat; 1b Harmonies, Tend, Wingspan; 1c Duel (done, #412, #413; awaiting a listen) and Middle-earth; 1d Clocktower, Prey, Fake Artist, What On Earth, Skull, Spyfall, Two Rooms.
2. Ambience.
3. Generalise talk (`src/talk`): a rules change, so it needs `firebase deploy --only database`.
4. Per-game emotes and chat. Planned levels: Clocktower, Prey, Fake Artist, What On Earth and Skull emotes only (Clocktower none at night); Spyfall and Two Rooms none while playing; board games emotes and chat.
5. Then the What's new sheet, the tutorial engine, then bots (only in games where a bot can really play). Infamy stays on hold until after all of this.
