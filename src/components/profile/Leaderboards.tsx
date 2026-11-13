// Leaderboards, from the You sheet: one Elo rating per game, ranked among the players you've sat with or everyone.
// Always on: every player with a counted result is listed by name once they've played a few games of that game.
import { useEffect, useMemo, useState } from 'react'
import { currentUid } from '../../firebase'
import { C, T, chalkA } from '../../design/tokens'
import { EmptyState, ErrorState, Segmented } from '../../design/components'
import { getGame } from '../../design/games'
import { LISTED_AFTER, rankBoard } from '../../utils/board/rank'
import type { BoardEntry } from '../../utils/board/rank'
import { RATED_GAMES, loadBoard, playedWith } from '../../utils/boardStore'
import type { GameRecordV1 } from '../../utils/records/types'

type Tab = 'with' | 'everyone'
type Load = { state: 'loading' } | { state: 'error' } | { state: 'ok'; data: BoardEntry[] }

/** The app lab's pretend boards: shown instead of reading Firebase. */
export interface BoardsDemo { boards: Record<string, BoardEntry[]>; me: string; records?: Record<string, GameRecordV1> }

const gameName = (key: string) => getGame(key)?.shortName ?? key

export function Leaderboards({ records, demo }: { records: Record<string, GameRecordV1> | null; demo?: BoardsDemo }) {
  const myUid = demo?.me ?? currentUid() ?? ''
  const [game, setGame] = useState<string>(RATED_GAMES[0])
  const [tab, setTab] = useState<Tab>('with')
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [tries, setTries] = useState(0)

  useEffect(() => {
    if (demo) { setLoad({ state: 'ok', data: demo.boards[game] ?? [] }); return }
    let live = true
    setLoad({ state: 'loading' })
    loadBoard(game).then(data => { if (live) setLoad({ state: 'ok', data }) }).catch(() => { if (live) setLoad({ state: 'error' }) })
    return () => { live = false }
  }, [game, tries, demo])

  const companions = useMemo(() => playedWith(demo?.records ?? records, myUid), [demo, records, myUid])
  // you are always in your own view of "Played with you"
  const only = useMemo(() => new Set([...companions, myUid]), [companions, myUid])
  const ranked = load.state === 'ok' ? rankBoard(load.data, tab === 'with' ? only : undefined) : []
  const mine = load.state === 'ok' ? load.data.find(e => e.uid === myUid) : undefined

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '4px 0 12px' }} role="radiogroup" aria-label="Game">
        {RATED_GAMES.map(g => {
          const on = g === game
          return (
            <button key={g} type="button" role="radio" aria-checked={on} className="pg-focus" onClick={() => setGame(g)}
              style={{ ...T.small, minHeight: 40, padding: '0 12px', borderRadius: 999, color: on ? C.ink : C.chalk, background: on ? C.chalk : 'transparent', border: on ? 'none' : `1px solid ${chalkA(0.3)}` }}>
              {gameName(g)}
            </button>
          )
        })}
      </div>
      <Segmented<Tab> label="Who to rank" value={tab} onChange={setTab}
        options={[{ value: 'with', label: 'Played with you' }, { value: 'everyone', label: 'Everyone' }]} />

      <div style={{ marginTop: 10 }}>
        {load.state === 'loading' && <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Loading…</p>}
        {load.state === 'error' && <ErrorState title="Couldn’t load the board" next="Check your connection and try again." actionLabel="Try again" onAction={() => setTries(n => n + 1)} />}
        {load.state === 'ok' && ranked.length === 0 && (
          <EmptyState title="No one listed yet" next={`Players appear after ${LISTED_AFTER} counted games of ${gameName(game)}.`} />
        )}
        {ranked.map(e => {
          const you = e.uid === myUid
          return (
            <div key={e.uid} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: `1px solid ${chalkA(0.06)}` }}>
              <span style={{ ...T.label, color: C.smoke, minWidth: 28 }}>{e.place}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ ...T.body, color: C.chalk, fontWeight: you ? 700 : undefined, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {e.name}{you ? ' (you)' : ''}
                </div>
                <div style={{ ...T.small, color: C.smoke }}>
                  {e.g} {e.g === 1 ? 'game' : 'games'} · {e.w} won{e.d ? ` · ${e.d} drawn` : ''}{e.provisional ? ' · early rating' : ''}
                </div>
              </div>
              <span style={{ ...T.label, color: C.chalk, whiteSpace: 'nowrap' }}>{e.rating}</span>
            </div>
          )
        })}
        {mine && !ranked.some(e => e.uid === myUid) && (
          <p style={{ ...T.small, color: C.smoke, margin: '10px 0 0' }}>
            You’re on {mine.rating} after {mine.g} {mine.g === 1 ? 'game' : 'games'}; you’re listed after {LISTED_AFTER}.
          </p>
        )}
      </div>

      <p style={{ ...T.small, color: C.smoke, margin: '14px 0 0' }}>
        Results are public, by the name you play under. Each game has its own rating, starting at 1000. Test games on your own don’t count.
      </p>
    </div>
  )
}
