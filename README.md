# Party Games

[![CI](https://github.com/Ricky042/botc-controller/actions/workflows/ci.yml/badge.svg)](https://github.com/Ricky042/botc-controller/actions/workflows/ci.yml)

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
that type-checks and builds the app — the badge above reflects its current status.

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

`npm run build` runs the same type-check + build the CI pipeline runs (`tsc && vite build`).

## Documentation

[`HANDOFF.md`](./HANDOFF.md) is the project's living technical log — architecture, every
significant design decision and why it was made, and known issues. Start there for anything
deeper than this file covers.
