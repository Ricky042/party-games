# Justice League Dark: card data

Every card of the DC Deck-Building Game: Justice League Dark (Cryptozoic, 2024), the retail box plus the Kickstarter
and promo cards, as text. Fetched 2026-10-20 from the fan database at
[cerberusdeckbuilding.com](https://cerberusdeckbuilding.com/official-sets/justice-league-dark?view=list&board=cards)
by `node tools/dc-jld/fetch.mjs` (run it again to refresh; it rewrites these three files). Names, numbers and text
only: no card faces or art (the site hosts Cryptozoic's card images; never use them).

The rulebook is the site's copy of Cryptozoic's PDF, not kept in the repo:
`https://cerberusdeckbuilding.com/static/rulebooks/justice-league-dark.pdf` (15 pages; the rules are summarised in
`docs/games/dc-jld.md`).

## Files

- `cards.json`: 111 cards, 229 copies: main deck, Transformed cards, Starters, Mystic Ritual, Weakness.
- `nemeses.json`: 19 Super-Villains (the Nemesis stack), each with its `level` (1–4).
- `characters.json`: 11 oversized characters (the heroes players are).

Each entry: `siteId`, `name`, `type` (`Hero`, `Villain`, `Super Power`, `Equipment`, `Location`, `Starter`,
`Typeless` for Mystic Ritual, `null` for Weakness; absent for characters), `cost`, `vp`, `copies`, `text` (the card's
lines joined by `\n`), `tags` (the site's own keywords, a hint only), `subtype` (`Transformed`, `Super-Villain (Level
n)`, `Weakness`, `Super Hero`, `Super-Villain`), `level` (Nemeses), `edition` (`retail`, `kickstarter`, `promo`).

## Checked against the rulebook

| | Retail | With Kickstarter and promos | Rulebook (retail) |
| --- | --- | --- | --- |
| Main deck | 107 | 129 | 107 |
| Transformed (incl. 4 Defend) | 29 | 32 | 29 |
| Starters (4 players) | 40 | 40 | 40 |
| Mystic Ritual | 12 | 12 | 12 |
| Weakness | 16 | 16 | 16 |
| Nemeses | 10 (L1 1, L2 4, L3 4, L4 1) | 19 | 10 |
| Characters | 8 | 11 | 8 |

The text of the 30-odd cards printed in the rulebook matches, apart from one typo on the site (Enchantress, Dzamor:
"the owner of the Attack cards Seals it" should be "card"). The site's Starter count of 44 includes the 4 Defend
(Transformed Starters).

## Things to know

- **Names repeat across kinds:** Deadman, Zatanna Zatara and John Constantine are each a card and a character (and
  Zatanna and Constantine also Kickstarter Nemeses); Wonder Woman is a card and a character. Ids in code need the kind.
- A Transformed card's `subtype` is `Transformed`; the card that Transforms into it names it in its text. Defend is
  the Transformed Starter (from Sealed Defense).
- `tags` come from the site and are not complete; the rules are in `text`.
