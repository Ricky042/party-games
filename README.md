# Party Games

> A public copy of a private repository, shared so people can read the code and its history. The live app deploys from the private one, so this copy may lag behind it.

A mobile-first PWA that automates the Storyteller/host role for a bunch of social deduction and
party games, so a group can play from their own phones with no physical host needed. Built with
React, TypeScript, and Firebase Realtime Database; deployed on Vercel.

**Live:** https://botc-controller.vercel.app

## Games

- **Blood on the Clocktower** — Trouble Brewing and Bad Moon Rising (all roles automated), plus
  Prey, a custom script
- **A Fake Artist Goes to New York**
- **Skull**
- **What On Earth Are You Talking About?**
- **Spyfall**
- **Two Rooms and a Boom**
- **Harmonies**
- **7 Wonders Duel**
- **DC Comics Deck-Building Game** (base set and Justice League Dark)
- **The Rework** (the owner's own redesign of the DC game, 2–6 players)
- **DC Origins** (the DC game rebuilt around engines on the table, 2–5 players)
- **The Lord of the Rings: Duel for Middle-earth**

## Tech stack

| | |
|---|---|
| Framework | React 18 + TypeScript + Vite |
| State/sync | Firebase Realtime Database — every player's phone subscribes live, no local state store |
| Styling | Tailwind CSS + a hand-built design system |
| Hosting | Vercel (auto-deploys on push to `main`), Firebase Realtime Database |
| PWA | `vite-plugin-pwa` + Workbox |

## CI/CD

Every pull request and push to `main` runs a GitHub Actions pipeline (`.github/workflows/ci.yml`)
— **lint → test → build** — the badge above reflects its current status:

```bash
npm run lint    # ESLint — TypeScript + React Hooks rules
npm run test    # Vitest — unit tests on the game logic
npm run build   # tsc (type-check) + vite build
```

`main` also has branch protection requiring that check to pass before any pull request can merge
— including the ones the pipeline below opens.

The project also runs a self-service issue pipeline: a bug reported through the app's in-app
issue tracker becomes a real GitHub Issue, which triggers a Claude Code Action
(`.github/workflows/claude-fix-issue.yml`) that investigates, implements a fix, and opens a pull
request for review — nothing merges without a human approving it first.

## Local development

```bash
npm install
# .env needs Firebase project credentials — see .env.example if present, or ask for the values
npm run dev
```

## Documentation

- [`CLAUDE.md`](./CLAUDE.md): the architecture, the working rules, and which doc covers what.
- [`HANDOFF.md`](./HANDOFF.md): where things stand and what's next.
- [`docs/games/`](./docs/games/): how each game works.
- [`docs/decisions.md`](./docs/decisions.md): every significant decision and why it was made.


---

## License

© Eric Berg. All rights reserved. This code is shared for portfolio viewing only; no license is granted to copy, modify or reuse it.
