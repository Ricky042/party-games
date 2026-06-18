# Blood on the Clocktower — Setup Guide

## 1. Firebase (one-time, ~5 minutes)

1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Click **Add project** → name it anything → Continue through the steps
3. In your project, click **Build → Realtime Database** in the left sidebar
4. Click **Create Database** → choose a region → start in **Test mode** (allows all reads/writes)
5. Click **Project Settings** (gear icon) → scroll to **Your apps** → click **</>** (Web)
6. Register the app (any nickname) → copy the `firebaseConfig` object values

## 2. Configure the app

```bash
cp .env.example .env
```

Open `.env` and paste in your Firebase values:

```
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://your-project-default-rtdb.firebaseio.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123
```

## 3. Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173` on your computer. Share the local network URL
(`http://192.168.x.x:5173`) with friends on the same Wi-Fi — or deploy to play from anywhere.

## 4. Deploy (optional — lets friends join from any network)

```bash
npm run build
```

Then drag the `dist/` folder to [Netlify Drop](https://app.netlify.com/drop) or deploy to Vercel.

---

## How to play

### Setup
1. One player opens the app and taps **Create Game** → enters their name → gets a **6-letter room code**
2. All other players open the app on their phones, tap **Join Game**, enter the code and their name
3. The host (creator) taps **Start Game** when everyone has joined (5–15 players)

### Role Reveal
- Each player **privately taps their card** to flip it and see their role
- After reading, tap **"I know my role"** to confirm
- When all players confirm, the host taps **Begin First Night**

### Night Phase
- Everyone's screen shows 🌙 "Night has fallen — close your eyes"
- When it's **your character's turn**, your phone activates privately
- Info characters (Washerwoman, Chef, Empath, etc.) see their information automatically
- Action characters (Imp, Poisoner, Monk, etc.) select a target and submit
- After submitting, your screen returns to sleep
- **Host has a control panel** at the bottom to see progress and skip stuck steps

### Day Phase
- Dead players are announced with their roles revealed
- Discuss freely — any player can tap **Nominate** to nominate someone for execution
- Tapping **Execute / Pass** casts your vote; dead players get one ghost vote (👻)
- The host taps **Close Vote & Resolve** to count votes (majority of alive players needed)
- **Slayer** gets a special button to shoot once per game
- When done discussing, host taps **End Day → Night**

### Winning
- **Good wins** when the Demon is executed or shot by the Slayer
- **Evil wins** when only 2 players remain alive
- **Saint** executed = instant evil win
- **Mayor** passive win: 3 alive, no execution that day

---

## Characters (Trouble Brewing)

| Role | Type | Ability |
|------|------|---------|
| Washerwoman | Townsfolk | Learns 1 of 2 players is a specific Townsfolk |
| Librarian | Townsfolk | Learns 1 of 2 players is a specific Outsider (or none in play) |
| Investigator | Townsfolk | Learns 1 of 2 players is a specific Minion |
| Chef | Townsfolk | Learns how many evil pairs sit adjacent |
| Empath | Townsfolk | Each night, learns how many alive neighbours are evil |
| Fortune Teller | Townsfolk | Each night, chooses 2 — learns if either is the Demon |
| Undertaker | Townsfolk | Each night, learns who was executed and their role |
| Monk | Townsfolk | Each night, protects a player from the Demon |
| Ravenkeeper | Townsfolk | If killed at night, learns any player's role |
| Virgin | Townsfolk | If nominated by a Townsfolk, that Townsfolk is immediately executed |
| Slayer | Townsfolk | Once per game, publicly shoots a player — if Demon, they die |
| Soldier | Townsfolk | Immune to the Demon |
| Mayor | Townsfolk | If 3 alive and no execution, good wins. Death may bounce. |
| Butler | Outsider | Each night picks a Master — can only vote if Master votes first |
| Drunk | Outsider | Thinks they're a Townsfolk, but gets false info |
| Recluse | Outsider | May register as evil to other characters |
| Saint | Outsider | If executed, evil wins immediately |
| Poisoner | Minion | Each night, poisons a player (their ability malfunctions) |
| Spy | Minion | Each night, sees all roles. May register as good. |
| Scarlet Woman | Minion | If Demon dies with 5+ alive, becomes the new Imp |
| Baron | Minion | Adds 2 extra Outsiders to the game setup |
| Imp | Demon | Each night, kills a player. Can pass the role by killing themselves. |
