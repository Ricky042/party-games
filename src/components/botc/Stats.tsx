// Clocktower stats: every finished game since stats shipped (never solo test games). Teams, table sizes,
// characters and players. Rates are held back until there are enough games to mean something.
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { BotcScript } from '../../types/game'
import { ROLES } from '../../data/roles'
import { C, T, chalkA } from '../../design/tokens'
import { Medallion } from '../../design/components'
import { MIN_GAMES_FOR_RATE, rate, summarize } from '../../utils/stats'
import type { StatsSummary, Tally } from '../../utils/stats'
import { getDeviceId, loadStats } from '../../utils/statsStore'
import { currentUid, db } from '../../firebase'
import { get, ref } from 'firebase/database'
import { loadMyHistory } from '../../utils/historyStore'
import { historySummary } from '../../utils/records/statsSource'

const SCRIPT_NAME: Record<BotcScript, string> = { troubleBrewing: 'Trouble Brewing', badMoonRising: 'Bad Moon Rising', prey: 'Prey' }

function Heading({ children }: { children: ReactNode }) {
  return <h3 style={{ ...T.label, color: C.smoke, margin: '20px 0 8px' }}>{children}</h3>
}

/** A row: label on the left, "n games" and the rate (or "too few") on the right, with a thin bar under it. */
function Row({ left, games, wins, of = 'won', highlight }: { left: ReactNode; games: number; wins: number; of?: string; highlight?: boolean }) {
  const r = rate(wins, games)
  return (
    <div style={{ padding: '8px 0', borderBottom: `1px solid ${chalkA(0.06)}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, ...T.body, color: C.chalk, fontWeight: highlight ? 650 : undefined }}>{left}</span>
        <span style={{ ...T.small, color: C.smoke, whiteSpace: 'nowrap' }}>{games} {games === 1 ? 'game' : 'games'}</span>
        <span style={{ ...T.label, color: r ? C.chalk : C.smoke, minWidth: 64, textAlign: 'right', whiteSpace: 'nowrap' }}>{r ? `${r} ${of}` : 'too few'}</span>
      </div>
      {r && (
        <div aria-hidden style={{ height: 3, borderRadius: 2, background: chalkA(0.1), marginTop: 6 }}>
          <div style={{ width: `${(wins / games) * 100}%`, height: '100%', borderRadius: 2, background: chalkA(0.7) }} />
        </div>
      )}
    </div>
  )
}

const side = (t: Tally) => (t.games === 0 ? 'never' : rate(t.wins, t.games) ?? `${t.wins} of ${t.games}`)

export function StatsView() {
  const [state, setState] = useState<{ summary: StatsSummary } | 'loading' | 'error'>('loading')
  const [mine] = useState(getDeviceId)

  useEffect(() => {
    let live = true
    // the player's own history first; the old stats when it has no Clocktower games or can't be read
    const uid = currentUid()
    const history = uid ? loadMyHistory(uid).catch(() => null) : Promise.resolve(null)
    const migrated = uid ? get(ref(db, `profiles/${uid}/migrated/stats`)).then(snap => snap.exists()).catch(() => false) : Promise.resolve(false)
    Promise.all([history, migrated])
      .then(([h, done]) => historySummary(h, mine, done) ?? loadStats().then(({ games, devices }) => summarize(games, devices)))
      .then(summary => { if (live) setState({ summary }) })
      .catch(() => { if (live) setState('error') })
    return () => { live = false }
  }, [mine])

  if (state === 'loading') return <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Loading…</p>
  if (state === 'error') return <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Couldn’t load the stats. Check your connection and try again.</p>
  const s = state.summary
  if (s.games === 0) {
    return <p style={{ ...T.small, color: C.smoke, margin: 0 }}>No games yet. Stats start with the next game you finish (solo test games don’t count).</p>
  }

  return (
    <div>
      <p style={{ ...T.small, color: C.smoke, margin: 0 }}>
        {s.games} {s.games === 1 ? 'game' : 'games'} played, {s.averageDays.toFixed(1)} days long on average.
        {s.games < MIN_GAMES_FOR_RATE ? ` Win rates appear after ${MIN_GAMES_FOR_RATE} games.` : ''}
      </p>

      <Heading>Teams</Heading>
      <Row left={<span style={{ color: C.good }}>Good</span>} games={s.games} wins={s.goodWins} />
      <Row left={<span style={{ color: C.evil }}>Evil</span>} games={s.games} wins={s.games - s.goodWins} />

      {Object.keys(s.byScript).length > 1 && (
        <>
          <Heading>Good’s wins by script</Heading>
          {(Object.keys(s.byScript) as BotcScript[]).map(k => (
            <Row key={k} left={SCRIPT_NAME[k] ?? k} games={s.byScript[k]!.games} wins={s.byScript[k]!.goodWins} of="good" />
          ))}
        </>
      )}

      <Heading>Good’s wins by table size</Heading>
      {s.bySize.map(z => <Row key={z.size} left={`${z.size} players`} games={z.games} wins={z.goodWins} of="good" />)}

      <Heading>Characters (how often their side won)</Heading>
      {s.roles.map(r => (
        <Row key={r.role} games={r.games} wins={r.wins}
          left={<><Medallion roleId={r.role} size={24} surface="day" /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ROLES[r.role]?.name ?? r.role}</span></>} />
      ))}

      <Heading>Players</Heading>
      {s.people.map(p => (
        <div key={p.key}>
          <Row games={p.games} wins={p.wins} highlight={p.key === mine}
            left={<span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}{p.key === mine ? ' (you)' : ''}</span>} />
          <p style={{ ...T.small, color: C.smoke, margin: '4px 0 6px' }}>
            As good: {side(p.good)}. As evil: {side(p.evil)}.
          </p>
        </div>
      ))}
    </div>
  )
}
