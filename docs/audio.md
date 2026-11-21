# Sound and haptics

One engine for every game (decision 411). All sound is Web Audio synthesis: there are no sound files. Screens never touch
the `AudioContext`; they call a cue by name.

## What is in `src/audio/`

- `types.ts`: a game's sound pack is a table of cues (each draws a short sound with the synth), plus an optional haptic per cue. Haptics: `tap`, `select`, `confirm`, `turn`, `alert`, `impact`, `success`, `fail`, `heartbeat`.
- `settings.ts`: muted, sfx volume, ambience volume, haptics on/off, kept in localStorage `pg-audio`.
- `haptics.ts`: Android uses `navigator.vibrate`; iOS 18 gets a checkbox-switch tick, which only works inside a tap.
- `synth.ts`, `engine.ts`: one `AudioContext`, unlocked on the first tap. Each cue is throttled to once per 80 ms, at most 8 voices at once, a limiter on the output, silent while the page is hidden. iOS `audioSession` is `ambient`, so the silent switch is obeyed.
- `useSound.ts`: the hook screens use. `packs/shared.ts` holds the common cues; `packs/index.ts` lists the packs.
- `audio.test.ts`: tests.
- UI: `src/components/SoundSettingsRows.tsx` (in the You sheet and DC's menu, SOUND and VIBRATION) and the lab `src/screens/SoundLab.tsx` at `/#/sound-lab`.

## Rules

- No sound or haptic may depend on secret role information. In a hidden-role game the same cue plays on every phone.
- Write no sound code in a screen: add a cue to the game's pack.
- Check by ear in `/#/sound-lab`, then on a phone with the silent switch both ways.

## The plan (user's rulings, 2026-11-22)

1. Per-game packs: 1a DC and Heat; 1b Harmonies, Tend, Wingspan; 1c Duel and Middle-earth; 1d Clocktower, Prey, Fake Artist, What On Earth, Skull, Spyfall, Two Rooms.
2. Ambience.
3. Generalise talk (`src/talk`): a rules change, so it needs `firebase deploy --only database`.
4. Per-game emotes and chat. Planned levels: Clocktower, Prey, Fake Artist, What On Earth and Skull emotes only (Clocktower none at night); Spyfall and Two Rooms none while playing; board games emotes and chat.
5. Then the What's new sheet, the tutorial engine, then bots (only in games where a bot can really play). Infamy stays on hold until after all of this.
