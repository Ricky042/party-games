// The DC daily deal on You → Leaderboards → DC (docs/games/dc.md "Solo challenges"): the day's table (today or
// yesterday), best result first then the VP margin, and the Elo board against the Champion (rated 1500). Drawn in the
// DC lamp under the DC board. Read only; the server writes both (api/daily.js).
import { useEffect, useState } from 'react'
import { currentUid } from '../../firebase'
import { C, T, chalkA } from '../../design/tokens'
import type { Lamp } from '../../design/tokens'
import { EmptyState, ErrorState, Segmented } from '../../design/components'
import { LISTED_AFTER, rankBoard, ratingStatus } from '../../utils/board/rank'
import type { BoardEntry } from '../../utils/board/rank'
import { CHAMPION_RATING, dailySet, dayKey, marginLine, prevKey, rankDaily, type DailyEntry } from '../../utils/board/daily'
import { loadChampionBoard, loadDaily } from '../../utils/dailyStore'
import { bigNumber, displayFor } from './gameSkin'

/** The app lab's pretend tables: shown instead of reading Firebase. */
export interface DailyDemo { me: string; daily?: Record<string, DailyEntry[]>; champion?: BoardEntry[] }

type Day = 'today' | 'yesterday'
type Load<T> = { state: 'loading' } | { state: 'error' } | { state: 'ok'; data: T }

const SET_NAME = { base: 'Base set', wol: 'War of Light' } as const

function YouPlate({ lamp }: { lamp: Lamp }) {
  return <span style={{ ...T.small, fontWeight: 700, padding: '0 6px', borderRadius: 6, background: lamp.you, color: lamp.onYou, marginLeft: 6, verticalAlign: 'middle' }}>You</span>
}

/** "Thu 3 Dec" from a day key. */
function dayName(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  const at = new Date(Date.UTC(y, m - 1, d))
  return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][at.getUTCDay()]} ${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`
}

export function DailyBoard({ lamp, demo }: { lamp: Lamp; demo?: DailyDemo }) {
  const myUid = demo?.me ?? currentUid() ?? ''
  const [day, setDay] = useState<Day>('today')
  const today = dayKey(Date.now())
  const key = day === 'today' ? today : prevKey(today)
  const [table, setTable] = useState<Load<DailyEntry[]>>({ state: 'loading' })
  const [champ, setChamp] = useState<Load<BoardEntry[]>>({ state: 'loading' })
  const [tries, setTries] = useState(0)

  useEffect(() => {
    if (demo) { setTable({ state: 'ok', data: demo.daily?.[key] ?? [] }); return }
    let live = true
    setTable({ state: 'loading' })
    loadDaily(key).then(data => { if (live) setTable({ state: 'ok', data }) }).catch(() => { if (live) setTable({ state: 'error' }) })
    return () => { live = false }
  }, [key, tries, demo])
  useEffect(() => {
    if (demo) { setChamp({ state: 'ok', data: demo.champion ?? [] }); return }
    let live = true
    setChamp({ state: 'loading' })
    loadChampionBoard().then(data => { if (live) setChamp({ state: 'ok', data }) }).catch(() => { if (live) setChamp({ state: 'error' }) })
    return () => { live = false }
  }, [tries, demo])

  const rows = table.state === 'ok' ? rankDaily(table.data) : []
  const ranked = champ.state === 'ok' ? rankBoard(champ.data).slice(0, 10) : []
  const mine = champ.state === 'ok' ? champ.data.find(e => e.uid === myUid) : undefined
  const set = dailySet(key)

  return (
    <section aria-label="DC daily deal" style={{ background: lamp.table, borderRadius: 20, padding: '16px 14px 14px', marginTop: 12, boxShadow: `0 0 0 1px ${chalkA(0.08)}, 0 3px 0 ${lamp.wood}` }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
        <h4 style={{ ...displayFor(lamp), fontWeight: 700, fontSize: 22, lineHeight: '26px', color: lamp.accent, margin: 0 }}>Daily deal</h4>
        <span style={{ ...T.small, color: chalkA(0.75), flex: 'none' }}>{dayName(key)} · {SET_NAME[set]}</span>
      </div>
      <Segmented<Day> label="Which day" value={day} onChange={setDay} options={[{ value: 'today', label: 'Today' }, { value: 'yesterday', label: 'Yesterday' }]} />

      <div style={{ marginTop: 12 }}>
        {table.state === 'loading' && <p style={{ ...T.small, color: chalkA(0.75), margin: 0 }}>Loading…</p>}
        {table.state === 'error' && <ErrorState title="Couldn’t load the day’s table" next="Check your connection and try again." actionLabel="Try again" onAction={() => setTries(n => n + 1)} />}
        {table.state === 'ok' && rows.length === 0 && (
          <EmptyState title={day === 'today' ? 'No one has played today’s deal yet' : 'No one played that day’s deal'} next="Make a DC room on your own: SOLO CHALLENGES, then TODAY’S DEAL. One ranked try a day." />
        )}
        {rows.map(e => {
          const you = e.uid === myUid
          return (
            <div key={e.uid} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: `1px solid ${chalkA(0.07)}` }}>
              <span style={{ ...displayFor(lamp), fontWeight: 700, fontSize: 18, color: lamp.accent, minWidth: 26, textAlign: 'center' }}>{e.place}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ ...T.body, color: C.chalk, fontWeight: you ? 700 : undefined, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {e.name}{you && <YouPlate lamp={lamp} />}
                </div>
                <div style={{ ...T.small, color: e.res === 'w' ? lamp.accent : chalkA(0.75), marginTop: 2 }}>{marginLine(e.res, e.vp, e.opp)}</div>
              </div>
              <span style={{ ...bigNumber(18), color: C.chalk, whiteSpace: 'nowrap' }}>{e.vp}–{e.opp}</span>
            </div>
          )
        })}
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, margin: '18px 0 8px' }}>
        <h5 style={{ ...displayFor(lamp), fontWeight: 700, fontSize: 18, lineHeight: '22px', color: C.chalk, margin: 0, flex: 'none', whiteSpace: 'nowrap' }}>Against the Champion</h5>
        <span style={{ ...T.small, color: chalkA(0.75), flex: '0 1 auto', minWidth: 0, textAlign: 'right' }}>Elo · Champion {CHAMPION_RATING}</span>
      </div>
      {champ.state === 'loading' && <p style={{ ...T.small, color: chalkA(0.75), margin: 0 }}>Loading…</p>}
      {champ.state === 'error' && <ErrorState title="Couldn’t load the board" next="Check your connection and try again." actionLabel="Try again" onAction={() => setTries(n => n + 1)} />}
      {champ.state === 'ok' && ranked.length === 0 && <EmptyState title="No one listed yet" next={`Players appear after ${LISTED_AFTER} daily deals.`} />}
      {ranked.map(e => {
        const you = e.uid === myUid
        return (
          <div key={e.uid} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: `1px solid ${chalkA(0.07)}` }}>
            <span style={{ ...displayFor(lamp), fontWeight: 700, fontSize: 18, color: lamp.accent, minWidth: 26, textAlign: 'center' }}>{e.place}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ ...T.body, color: C.chalk, fontWeight: you ? 700 : undefined, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.name}{you && <YouPlate lamp={lamp} />}</div>
              <div style={{ ...T.small, color: chalkA(0.75), marginTop: 2 }}>{e.g} {e.g === 1 ? 'deal' : 'deals'}, {e.w} won{e.d ? `, ${e.d} drawn` : ''}</div>
            </div>
            <span style={{ ...bigNumber(18), color: e.rating >= CHAMPION_RATING ? lamp.accent : C.chalk }}>{e.rating}</span>
          </div>
        )
      })}
      {mine && !ranked.some(e => e.uid === myUid) && (
        <p style={{ ...T.small, color: chalkA(0.8), margin: '10px 0 0' }}>
          You’re on {mine.rating} after {mine.g} {mine.g === 1 ? 'deal' : 'deals'}. {ratingStatus(mine.g)}.
        </p>
      )}
      <p style={{ ...T.small, color: chalkA(0.65), margin: '12px 0 0' }}>A deal started and never finished counts as a loss once its day is over.</p>
    </section>
  )
}
