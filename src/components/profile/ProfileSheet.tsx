// "You": the player's name, how they've done in each game, their recent games, Clocktower in depth, and (for a
// developer) everyone. A slide-up sheet from Home, under Home's own look. Read-only apart from the name.
import { useEffect, useState } from 'react'
import { get, ref } from 'firebase/database'
import { currentUid, db } from '../../firebase'
import { C, T, chalkA } from '../../design/tokens'
import { EmptyState, ErrorState, Field, PrimaryButton, SecondaryButton, Sheet } from '../../design/components'
import { getGame } from '../../design/games'
import { loadMyHistory } from '../../utils/historyStore'
import { MIN_GAMES_FOR_RATE, rate } from '../../utils/stats'
import { getStoredName, sanitizeName, storeName } from '../../utils/roomCode'
import { everyoneSummary, recentGames, resultWord, shortDate, summarizeByGame } from '../../utils/records/profileStats'
import type { EveryoneSummary } from '../../utils/records/profileStats'
import type { GameRecordV1 } from '../../utils/records/types'
import { StatsView } from '../botc/Stats'
import { Leaderboards } from './Leaderboards'
import type { BoardsDemo } from './Leaderboards'

const gameName = (key: string) => getGame(key)?.shortName ?? key
const VARIANT: Record<string, string> = { troubleBrewing: 'Trouble Brewing', badMoonRising: 'Bad Moon Rising', prey: 'Prey' }
const variantName = (v?: string) => (v ? VARIANT[v] ?? v : '')

function Heading({ children }: { children: string }) {
  return <h3 style={{ ...T.label, color: C.smoke, margin: '22px 0 8px' }}>{children}</h3>
}

const line = { display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: `1px solid ${chalkA(0.06)}` } as const
const ellipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const

function ResultChip({ result }: { result: string }) {
  const strong = result === 'win'
  return (
    <span style={{
      ...T.small, fontWeight: 650, flex: 'none', minWidth: 52, textAlign: 'center', padding: '2px 8px', borderRadius: 999,
      color: strong ? C.ink : C.chalk, background: strong ? C.chalk : 'transparent', border: strong ? 'none' : `1px solid ${chalkA(0.3)}`,
    }}>{resultWord(result)}</span>
  )
}

function GameRow({ rec }: { rec: GameRecordV1 }) {
  const sub = [variantName(rec.variant), rec.by, `${rec.n} ${rec.n === 1 ? 'player' : 'players'}`].filter(Boolean).join(' · ')
  return (
    <div style={line}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ ...T.body, color: C.chalk, ...ellipsis }}>{gameName(rec.game)}</div>
        <div style={{ ...T.small, color: C.smoke, ...ellipsis }}>{shortDate(rec.at)} · {sub}</div>
      </div>
      <ResultChip result={rec.result} />
    </div>
  )
}

/** The app lab's pretend data: the sheet shows it instead of reading Firebase, and never saves a name. */
export interface ProfileDemo {
  records: Record<string, GameRecordV1> | 'loading' | 'error'
  developer?: boolean
  everyone?: Record<string, Record<string, GameRecordV1>> | 'error'
  boards?: BoardsDemo
}

type Load<D> = { state: 'loading' } | { state: 'error' } | { state: 'ok'; data: D }

function useMine(demo?: ProfileDemo) {
  const [mine, setMine] = useState<Load<Record<string, GameRecordV1>>>({ state: 'loading' })
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (demo) { setMine(demo.records === 'loading' ? { state: 'loading' } : demo.records === 'error' ? { state: 'error' } : { state: 'ok', data: demo.records }); return }
    let live = true
    const uid = currentUid()
    if (!uid) { setMine({ state: 'error' }); return }
    setMine({ state: 'loading' })
    loadMyHistory(uid).then(data => { if (live) setMine({ state: 'ok', data }) }).catch(() => { if (live) setMine({ state: 'error' }) })
    return () => { live = false }
  }, [tries, demo])
  return { mine, retry: () => setTries(n => n + 1) }
}

/** `admins/<uid>` is true: set by hand in the Firebase console, readable only by its own uid. */
function useIsDeveloper(demo?: ProfileDemo) {
  const [dev, setDev] = useState(false)
  useEffect(() => {
    if (demo) { setDev(!!demo.developer); return }
    let live = true
    const uid = currentUid()
    if (uid) get(ref(db, `admins/${uid}`)).then(s => { if (live) setDev(s.val() === true) }).catch(() => {})
    return () => { live = false }
  }, [demo])
  return dev
}

function NameEditor({ demo }: { demo?: ProfileDemo }) {
  const [saved, setSaved] = useState(getStoredName)
  const [name, setName] = useState(saved)
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  function save() {
    const clean = sanitizeName(name)
    if (!clean) { setErr('Use 1 to 20 letters, numbers, spaces, hyphens, apostrophes or periods.'); return }
    if (!demo) storeName(clean)
    setSaved(clean); setName(clean); setErr(null); setDone(true)
  }
  return (
    <div>
      <Field label="Your name" value={name} placeholder="Your name" maxLength={20} error={err} autoComplete="nickname"
        helper={done && name === saved ? 'Saved.' : 'Shown to the other players.'}
        onChange={v => { setName(v); setDone(false); if (err) setErr(null) }}
        onKeyDown={e => { if (e.key === 'Enter') save() }} />
      {name.trim() !== saved && name.trim() !== '' && <div style={{ marginTop: 10 }}><PrimaryButton compact label="Save name" onClick={save} /></div>}
    </div>
  )
}

/** Developer only: how many results the server has counted for the boards, from `verified` (admins read it). */
function useCounted(demo?: ProfileDemo) {
  const [counted, setCounted] = useState<{ results: number; players: number } | null>(null)
  useEffect(() => {
    if (demo) return
    let live = true
    get(ref(db, 'verified')).then(snap => {
      const all = (snap.val() ?? {}) as Record<string, Record<string, unknown>>
      if (live) setCounted({ results: Object.values(all).reduce((n, rows) => n + Object.keys(rows).length, 0), players: Object.keys(all).length })
    }).catch(() => {})
    return () => { live = false }
  }, [demo])
  return counted
}

function Everyone({ demo }: { demo?: ProfileDemo }) {
  const [s, setS] = useState<Load<EveryoneSummary>>({ state: 'loading' })
  const counted = useCounted(demo)
  useEffect(() => {
    if (demo) { setS(demo.everyone === 'error' || !demo.everyone ? { state: 'error' } : { state: 'ok', data: everyoneSummary(demo.everyone) }); return }
    let live = true
    get(ref(db, 'history')).then(snap => { if (live) setS({ state: 'ok', data: everyoneSummary(snap.val()) }) }).catch(() => { if (live) setS({ state: 'error' }) })
    return () => { live = false }
  }, [demo])
  if (s.state === 'loading') return <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Loading…</p>
  if (s.state === 'error') return <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Couldn’t load everyone’s games.</p>
  const d = s.data
  return (
    <div>
      <p style={{ ...T.small, color: C.smoke, margin: '0 0 8px' }}>{d.games} {d.games === 1 ? 'game' : 'games'} from {d.players} {d.players === 1 ? 'phone' : 'phones'}.{counted ? ` ${counted.results} counted toward the boards, for ${counted.players} ${counted.players === 1 ? 'player' : 'players'}.` : ''}</p>
      {d.perGame.map(g => (
        <div key={g.game} style={line}>
          <span style={{ ...T.body, color: C.chalk, flex: 1 }}>{gameName(g.game)}</span>
          <span style={{ ...T.small, color: C.smoke }}>{g.games} {g.games === 1 ? 'game' : 'games'}</span>
        </div>
      ))}
      <Heading>Latest across everyone</Heading>
      {d.recent.map(r => <GameRow key={r.id} rec={r.rec} />)}
    </div>
  )
}

export function ProfileSheet({ onClose, demo }: { onClose: () => void; demo?: ProfileDemo }) {
  const { mine, retry } = useMine(demo)
  const dev = useIsDeveloper(demo)
  const [more, setMore] = useState<'clocktower' | 'boards' | 'everyone' | null>(demo?.boards ? 'boards' : null)

  const records = mine.state === 'ok' ? mine.data : null
  const lines = summarizeByGame(records)
  const recent = recentGames(records, 15)
  const total = lines.reduce((t, l) => t + l.games, 0)

  return (
    <Sheet title="You" onClose={onClose}>
      <div style={{ marginTop: 8 }}><NameEditor demo={demo} /></div>

      <Heading>Your games</Heading>
      {mine.state === 'loading' && <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Loading…</p>}
      {mine.state === 'error' && <ErrorState title="Couldn’t load your games" next="Check your connection and try again." actionLabel="Try again" onAction={retry} />}
      {mine.state === 'ok' && total === 0 && (
        <EmptyState title="No games yet" next="Finish a game and it shows up here. Test games on your own don’t count." />
      )}
      {lines.map(l => {
        const decided = l.games - l.none
        const r = rate(l.wins, decided)
        return (
          <div key={l.game} style={line}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ ...T.body, color: C.chalk }}>{gameName(l.game)}</div>
              <div style={{ ...T.small, color: C.smoke }}>
                {l.games} {l.games === 1 ? 'game' : 'games'}{l.wins ? ` · ${l.wins} won` : ''}{l.draws ? ` · ${l.draws} drawn` : ''}
              </div>
            </div>
            <span style={{ ...T.label, color: r ? C.chalk : C.smoke, whiteSpace: 'nowrap' }}>
              {decided === 0 ? '' : r ? `${r} won` : `rate after ${MIN_GAMES_FOR_RATE}`}
            </span>
          </div>
        )
      })}

      {recent.length > 0 && (
        <>
          <Heading>Recent games</Heading>
          {recent.map(r => <GameRow key={r.id} rec={r.rec} />)}
        </>
      )}

      <Heading>More</Heading>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <SecondaryButton label={more === 'boards' ? 'Hide leaderboards' : 'Leaderboards'} onClick={() => setMore(more === 'boards' ? null : 'boards')} />
        {more === 'boards' && <Leaderboards records={records} demo={demo?.boards} />}
        {total > 0 && <SecondaryButton label={more === 'clocktower' ? 'Hide Clocktower in depth' : 'Clocktower in depth'} onClick={() => setMore(more === 'clocktower' ? null : 'clocktower')} />}
        {total > 0 && more === 'clocktower' && <StatsView />}
        {dev && <SecondaryButton label={more === 'everyone' ? 'Hide everyone’s games' : 'Everyone’s games (developer)'} onClick={() => setMore(more === 'everyone' ? null : 'everyone')} />}
        {dev && more === 'everyone' && <Everyone demo={demo} />}
      </div>
    </Sheet>
  )
}
