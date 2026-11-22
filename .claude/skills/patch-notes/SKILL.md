---
name: patch-notes
description: Make skimmable patch notes (shareable slides plus short text) for a major update or balance patch to one game or set — buffs, nerfs, new and gone cards, the big rules changes. Use when the user asks for patch notes or says a big update or balance pass is done, and offer it (one line) after a commit that reworks many cards or a set's rules.
---

# Patch notes

The output is for players, not for us: skimmable in ten seconds. Two to three slides (1080 × 1350) and a short text
version for a chat message. Every patch is kept as a record in `docs/patch-notes/`, so the next one starts where the
last ended. Its content also goes into the app: turn the record into a release in `src/data/whatsNew.ts` (headlines become `feature` items, buffs and nerfs items with the change as `text`, added and removed cards `cards` and `gone` items with `count`; see `docs/whats-new.md`).

## Steps

1. **Range.** The last record for this game/set in `docs/patch-notes/` gives `to` as the start; otherwise ask the
   user which commit the patch starts from (or take the commit before the first one in the batch). End: `HEAD`, or
   the working tree.
2. **Diff the data.** `node tools/patch-notes/diff.mjs --from <rev> --to <rev> --modules <the set's data files> --out
   A:/claude-work/tmp/pn-<id>.json --show 0` (set `PN_TMP=A:/claude-work/tmp`). It gives added, removed and changed
   cards; a number change is judged for you (cost down, anything else up = buff), and `buff?`/`nerf?`/`mixed`/`reword`
   are left for you to judge from the text.
3. **Read why.** The `docs/decisions.md` entries in the range (search by number, never read it whole) and the game's
   doc for keyword definitions. Headlines describe the rules in the doc's terms; never guess what a keyword does.
4. **Write the record** `docs/patch-notes/<game>-<set>-<date>.json` (copy the fields of an existing one; `template.html`
   says what each does):
   - `headlines`: four or five tiles for the big changes (new keywords, systems, rules), one line each, `<b>` on the
     part that matters. A renamed thing uses `was`.
   - `buffs` / `nerfs`: the cards whose power clearly moved, `change` as short as "cost 6 → 4" or "+1 Power". Judge
     the `?`, `mixed` and `reword` items: a text change that clearly helps or hurts goes in a list; pure rewording
     doesn't (count it in `footer`).
   - `added` / `removed`: names; fold long runs ("+ 12 Black Lantern cards").
   - `accent`/`accent2`: the game's or set's colours.
5. **Render.** `node tools/patch-notes/render.mjs <record.json> A:/claude-work/patch-notes/<record name>`. It reports
   any slide that overflows; trim the notes rather than the type size.
6. **Check.** Hand the PNGs to the `visual-check` agent (never view them in the main conversation).
7. **Text version.** Write a skim version for a chat message: a title line, then `▲`/`▼`/`+`/`✕` lines, under 15 lines.
8. **Deliver.** Give the PNG folder path and the text. Ask before publishing anywhere. The record goes in the same
   commit as the patch's docs (or its own); the PNGs stay out of the repo.
