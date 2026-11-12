// The app lab at /#/app-lab: the things that aren't a game's screen, shown on pretend data so they can be seen without
// playing: the You sheet (games, empty, loading, error, developer), the recap after a game, the connection bar, the error
// and loading looks, and a small simulator run in the browser. Nothing here reads or writes the live database.
import { useState } from 'react'
import type { ReactNode } from 'react'
import { LabPage, btn, small } from './LabPage'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { C, T } from '../design/tokens'
import { ErrorState } from '../design/components'
import { ProfileSheet } from '../components/profile/ProfileSheet'
import type { ProfileDemo } from '../components/profile/ProfileSheet'
import { ConnectionBar, RecapBanner } from '../components/StatusBars'
import { recapText, summarizeByGame } from '../utils/records/profileStats'
import type { GameRecordV1 } from '../utils/records/types'

const DAY = 86_400_000
const rec = (game: GameRecordV1['game'], result: GameRecordV1['result'], daysAgo: number, n: number, extra: Partial<GameRecordV1> = {}): GameRecordV1 => ({
  v: 1, game, at: Date.now() - daysAgo * DAY, room: 'LAB234', n, me: 'a', result,
  players: { a: { name: 'You', won: result === 'win' }, b: { name: 'Priya', won: result === 'loss' } }, ...extra,
})
const MINE: Record<string, GameRecordV1> = {
  a1: rec('botc', 'win', 1, 9, { variant: 'troubleBrewing', side: 'good', role: 'chef' }),
  a2: rec('botc', 'loss', 4, 7, { variant: 'badMoonRising' }),
  a3: rec('botc', 'win', 9, 11, { variant: 'troubleBrewing' }),
  a4: rec('skull', 'win', 2, 4), a5: rec('skull', 'loss', 6, 3), a6: rec('skull', 'win', 20, 5),
  a7: rec('duel', 'win', 3, 2, { by: 'science' }), a8: rec('duel', 'loss', 11, 2, { by: 'military' }),
  a9: rec('harmonies', 'win', 5, 3, { score: 96 }), b1: rec('spyfall', 'draw', 7, 6),
  b2: rec('twoRooms', 'none', 8, 12), b3: rec('dc', 'loss', 14, 4, { variant: 'wol' }), b4: rec('dc', 'win', 30, 3, { variant: 'base' }),
  b5: rec('fakeArtist', 'win', 400, 5),
}
const EVERYONE: Record<string, Record<string, GameRecordV1>> = {
  u1: MINE,
  u2: { a1: MINE.a1, a4: MINE.a4, c1: rec('skull', 'loss', 0.2, 4), c2: rec('harmonies', 'loss', 1, 2) },
  u3: { c1: rec('skull', 'win', 0.2, 4) },
  u4: {},
}

function Stage({ children, onClose, note }: { children?: ReactNode; onClose: () => void; note?: string }) {
  return (
    <GameThemeProvider flavor={getGame('skull')!}>
      <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: '#241c16', color: C.chalk }}>
        {children}
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 16px)', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
          {note && <div style={{ ...T.small, color: C.smoke, textAlign: 'center' }}>{note}</div>}
          <button style={{ ...btn, minWidth: 140 }} onClick={onClose}>Close</button>
        </div>
      </div>
    </GameThemeProvider>
  )
}

type Show =
  | { k: 'sheet'; demo: ProfileDemo }
  | { k: 'recap'; result: GameRecordV1['result'] }
  | { k: 'conn'; notice: 'lost' | 'back' }
  | { k: 'error' } | { k: 'loading' }

function Section({ title, children, what }: { title: string; what: string; children: ReactNode }) {
  return (
    <section style={{ marginBottom: 18 }}>
      <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 2px' }}>{title}</h2>
      <p style={{ ...small, margin: '0 0 8px' }}>{what}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{children}</div>
    </section>
  )
}

export default function AppLab() {
  const [show, setShow] = useState<Show | null>(null)
  const close = () => setShow(null)
  const b = (label: string, s: Show) => <button key={label} style={btn} onClick={() => setShow(s)}>{label}</button>

  return (
    <LabPage title="App lab" onBack={() => { window.location.hash = '#/changes' }}>
      <p style={{ ...small, margin: '0 0 14px' }}>Pretend data only: nothing here touches the live database or your name.</p>

      <Section title="The You sheet" what="Home’s round You button opens this. Games and recent games, the empty and error looks, and the developer’s everyone view.">
        {b('With games', { k: 'sheet', demo: { records: MINE } })}
        {b('New player (empty)', { k: 'sheet', demo: { records: {} } })}
        {b('Loading', { k: 'sheet', demo: { records: 'loading' } })}
        {b('Couldn’t load', { k: 'sheet', demo: { records: 'error' } })}
        {b('Developer (everyone)', { k: 'sheet', demo: { records: MINE, developer: true, everyone: EVERYONE } })}
      </Section>

      <Section title="The recap after a game" what="A card at the top for 4.5 s once your record is saved, with your running record for that game.">
        {b('You won', { k: 'recap', result: 'win' })}
        {b('You lost', { k: 'recap', result: 'loss' })}
        {b('A draw', { k: 'recap', result: 'draw' })}
        {b('No winner (Two Rooms)', { k: 'recap', result: 'none' })}
      </Section>

      <Section title="Connection" what="Under the top strip while your link is down (after 3 s), then “Reconnected” for 2.5 s. Never over the action tray.">
        {b('Connection lost', { k: 'conn', notice: 'lost' })}
        {b('Reconnected', { k: 'conn', notice: 'back' })}
      </Section>

      <Section title="Errors and loading" what="What a crash in a game’s screens shows (instead of a blank page) and what shows while a game’s screens download.">
        {b('Something broke', { k: 'error' })}
        {b('Loading a game', { k: 'loading' })}
      </Section>

      <SimPanel />

      {show?.k === 'sheet' && <Stage onClose={close}><ProfileSheet demo={show.demo} onClose={close} /></Stage>}
      {show?.k === 'recap' && (
        <Stage onClose={close} note="The card shows for 4.5 s.">
          <RecapBanner id={show.result + Date.now()} onDone={() => {}} {...recapText('Skull', summarizeByGame(MINE).find(l => l.game === 'skull'), show.result)} />
        </Stage>
      )}
      {show?.k === 'conn' && <Stage onClose={close} note="The bar sits just under where the top strip is."><ConnectionBar notice={show.notice} /></Stage>}
      {show?.k === 'error' && (
        <Stage onClose={close}>
          <div style={{ padding: '120px 24px 0' }}><ErrorState title="Something broke" next="Reload to try again." actionLabel="Reload" onAction={close} /></div>
        </Stage>
      )}
      {show?.k === 'loading' && <Stage onClose={close}><div style={{ padding: '40vh 24px 0', textAlign: 'center', ...T.lead, color: C.smoke }} role="status">Loading…</div></Stage>}
    </LabPage>
  )
}

// ── The DC simulator, in the browser ───────────────────────────────────────────

interface SimRow { text: string }

function SimPanel() {
  const [set, setSet] = useState<'base' | 'wol'>('base')
  const [policy, setPolicy] = useState<'random' | 'greedy' | 'heuristic'>('greedy')
  const [games, setGames] = useState(30)
  const [busy, setBusy] = useState(false)
  const [rows, setRows] = useState<SimRow[]>([])

  async function run() {
    setBusy(true); setRows([{ text: 'Starting…' }])
    const [{ runGame }, { metricsOf }, { RANDOM }, { GREEDY }, { HEURISTIC }, { reportOf }] = await Promise.all([
      import('../sim/dc/runGame'), import('../sim/dc/metrics'), import('../sim/dc/policies/random'),
      import('../sim/dc/policies/greedy'), import('../sim/dc/policies/heuristic'), import('../sim/dc/report'),
    ])
    const bot = { random: RANDOM, greedy: GREEDY, heuristic: HEURISTIC }[policy]
    const recs: Awaited<ReturnType<typeof runGame>>[] = []
    for (let g = 0; g < games; g++) {
      recs.push(runGame({ set, players: 2 + (g % 3), seed: 1, game: g, bots: [bot], roundTripEvery: 0 }))
      if (g % 3 === 2) { setRows([{ text: `Played ${g + 1} of ${games}…` }]); await new Promise(r => setTimeout(r, 0)) }
    }
    const m = metricsOf(recs)
    const pct = (x: number) => `${(100 * x).toFixed(0)}%`
    const out: SimRow[] = [
      { text: `${m.games} games, ${m.finished} finished. Ends: ${Object.entries(m.endReasons).map(([k, v]) => `${k} ${v}`).join(', ')}.` },
      { text: `Each player had ${m.turnsEach.avg.toFixed(1)} turns on average (${m.turnsEach.min.toFixed(0)} to ${m.turnsEach.max.toFixed(0)}); the winner averaged ${m.winnerVpAvg.toFixed(0)} VP.` },
      { text: `Wins by seat: ${m.bySeat.map((r, i) => `${i + 1}: ${pct(r.winRate)}`).join('  ')}` },
      ...Object.entries(m.byHero).sort((x, y) => y[1].winRate - x[1].winRate).slice(0, 8).map(([h, r]) => ({ text: `${h.replace(/^wlh/, '').replace(/([a-z])([A-Z])/g, '$1 $2')}: ${pct(r.winRate)} of ${r.games}` })),
    ]
    const flags = reportOf(recs)
    out.push({ text: flags.length ? `Flagged (this policy alone): ${flags.map(f => `${f.what} ${f.key}`).join(', ')}` : 'Nothing flagged. A real run is 1000 games with two policies: npm run sim -- --report.' })
    setRows(out); setBusy(false)
  }

  const sel = (label: string, value: string, set_: (v: string) => void, opts: string[]) => (
    <label style={{ ...small, display: 'flex', flexDirection: 'column', gap: 2 }}>{label}
      <select value={value} onChange={e => set_(e.target.value)} style={{ minHeight: 44, borderRadius: 8, fontSize: 14, padding: '0 8px' }}>{opts.map(o => <option key={o}>{o}</option>)}</select>
    </label>
  )
  return (
    <section style={{ marginBottom: 18 }}>
      <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 2px' }}>DC simulator</h2>
      <p style={{ ...small, margin: '0 0 8px' }}>Bots play whole games of the base set or War of Light, 2 to 4 players, right here. It reports rates and never changes a card. Greedy buys the Super-Villain whenever it can; random can stall War of Light (stalls are counted, not played forever).</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
        {sel('Set', set, v => setSet(v as 'base' | 'wol'), ['base', 'wol'])}
        {sel('Policy', policy, v => setPolicy(v as 'random' | 'greedy' | 'heuristic'), ['greedy', 'heuristic', 'random'])}
        {sel('Games', String(games), v => setGames(Number(v)), ['10', '30', '60'])}
        <button style={btn} onClick={run} disabled={busy}>{busy ? 'Running…' : 'Run'}</button>
      </div>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>{rows.map((r, i) => <div key={i}>{r.text}</div>)}</div>
    </section>
  )
}
