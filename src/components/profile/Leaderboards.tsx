// Leaderboards, from the You sheet: one Elo rating per game. Picking a game repaints the whole board in that game's lamp;
// the top three stand on a podium, the rest run below with a bar for how far each sits from the top. Always on: every
// player with a counted result is listed by name once they've played a few games of that game.
import { useEffect, useMemo, useState } from 'react'
import { currentUid } from '../../firebase'
import { C, T, chalkA } from '../../design/tokens'
import type { Lamp } from '../../design/tokens'
import { EmptyState, ErrorState, Segmented } from '../../design/components'
import { GameThemeProvider } from '../../design/theme'
import { getGame } from '../../design/games'
import { LISTED_AFTER, rankBoard, ratingStatus } from '../../utils/board/rank'
import type { BoardEntry, RankedEntry } from '../../utils/board/rank'
import { RATED_GAMES, loadBoard, playedWith } from '../../utils/boardStore'
import type { GameRecordV1 } from '../../utils/records/types'
import { GameTile, bigNumber, displayFor, gameName, useGrown } from './gameSkin'
import { DailyBoard } from './DailyBoard'
import type { DailyEntry } from '../../utils/board/daily'

type Tab = 'with' | 'everyone'
type Load = { state: 'loading' } | { state: 'error' } | { state: 'ok'; data: BoardEntry[] }

/** The app lab's pretend boards: shown instead of reading Firebase. */
export interface BoardsDemo { boards: Record<string, BoardEntry[]>; me: string; records?: Record<string, GameRecordV1>; startClosed?: boolean
  /** the DC daily deal's tables, by day key ('2026-12-03'); the board against the Champion is `boards.dcChampion` */
  daily?: Record<string, DailyEntry[]> }

const INK = '#1F1A15'

function Crown({ color }: { color: string }) {
  return (
    <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden style={{ display: 'block' }}>
      <path d="M2 14 L1 4 L6.5 8.5 L11 1.5 L15.5 8.5 L21 4 L20 14 Z" fill={color} />
    </svg>
  )
}

/** The "You" plate: the one place a board reads the you colour. */
function YouPlate({ lamp }: { lamp: Lamp }) {
  return <span style={{ ...T.small, fontWeight: 700, padding: '0 6px', borderRadius: 6, background: lamp.you, color: lamp.onYou, marginLeft: 6, verticalAlign: 'middle' }}>You</span>
}

function Podium({ top, me, lamp, grown }: { top: RankedEntry[]; me: string; lamp: Lamp; grown: boolean }) {
  // 2nd, 1st, 3rd: the winner stands in the middle and tallest
  const order = [top[1], top[0], top[2]].filter(Boolean)
  const height = (p: number) => (p === 1 ? 150 : p === 2 ? 132 : 120)
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, margin: '4px 0 14px' }}>
      {order.map(e => {
        const first = e.place === 1
        const fg = first ? INK : C.chalk
        const sub = first ? 'rgba(31,26,21,.72)' : chalkA(0.78)
        return (
          <div key={e.uid} style={{
            flex: first ? 1.25 : 1, minWidth: 0, height: grown ? height(e.place) : 40, boxSizing: 'border-box',
            transition: 'height 520ms cubic-bezier(.2,.8,.2,1)',
            borderRadius: '14px 14px 6px 6px', padding: '10px 8px 8px', textAlign: 'center', overflow: 'hidden',
            background: first ? lamp.accent : lamp.raised, boxShadow: first ? `0 2px 0 ${lamp.wood}` : `0 0 0 1px ${chalkA(0.09)}, 0 2px 0 ${lamp.wood}`,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <div style={{ height: 18, display: 'grid', placeItems: 'center' }}>
              {first ? <Crown color={INK} /> : <span style={{ ...displayFor(lamp), fontWeight: 700, fontSize: 20, lineHeight: '20px', color: lamp.accent }}>{e.place}</span>}
            </div>
            <div style={{ width: '100%' }}>
              <div style={{ ...T.label, color: fg, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.name}</div>
              {e.uid === me && <YouPlate lamp={lamp} />}
            </div>
            <div>
              <div style={{ ...bigNumber(first ? 26 : 20), color: fg }}>{e.rating}</div>
              <div style={{ ...T.small, color: sub }}>{e.g} {e.g === 1 ? 'game' : 'games'}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function Leaderboards({ records, demo }: { records: Record<string, GameRecordV1> | null; demo?: BoardsDemo }) {
  const myUid = demo?.me ?? currentUid() ?? ''
  const [game, setGame] = useState<string>(RATED_GAMES[0])
  const [tab, setTab] = useState<Tab>('with')
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [tries, setTries] = useState(0)
  const grown = useGrown()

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
  const flavor = getGame(game)
  if (!flavor) return null
  const lamp = flavor.lamp
  const top = ranked.slice(0, 3)
  const rest = ranked.slice(3)
  const high = ranked[0]?.rating ?? 0
  const low = ranked.length ? ranked[ranked.length - 1].rating : 0
  const share = (r: number) => (high === low ? 1 : 0.18 + 0.82 * ((r - low) / (high - low)))

  return (
    <div>
      {/* the games, as their own printed card backs: the picked one lifts */}
      <div role="radiogroup" aria-label="Game" style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '6px 4px 12px' }}>
        {RATED_GAMES.map(g => {
          const on = g === game
          return (
            <button key={g} type="button" role="radio" aria-checked={on} aria-label={gameName(g)} className="pg-focus" onClick={e => { setGame(g); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }) }}
              style={{ flex: 'none', width: 72, background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'center' }}>
              <div style={{ transform: on ? 'translateY(-4px)' : 'none', transition: 'transform 160ms ease-out', borderRadius: 12, boxShadow: on ? `0 0 0 2px ${C.chalk}` : 'none', opacity: on ? 1 : 0.62 }}>
                <GameTile game={g} width={72} height={90} radius={12} />
              </div>
              <div style={{ ...T.small, color: on ? C.chalk : C.smoke, marginTop: 6, lineHeight: '16px', height: 32, overflow: 'hidden', fontSize: 12 }}>{gameName(g)}</div>
            </button>
          )
        })}
      </div>

      {/* the board, in the picked game's lamp */}
      <GameThemeProvider flavor={flavor}>
        <section key={game} aria-label={`${flavor.name} leaderboard`} style={{ background: lamp.table, borderRadius: 20, padding: '16px 14px 14px', boxShadow: `0 0 0 1px ${chalkA(0.08)}, 0 3px 0 ${lamp.wood}` }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
            <h4 style={{ ...displayFor(lamp), fontWeight: 700, fontSize: 22, lineHeight: '26px', color: lamp.accent, margin: 0 }}>{flavor.name}</h4>
            <span style={{ ...T.small, color: chalkA(0.75), flex: 'none' }}>Elo, from 1000</span>
          </div>
          <Segmented<Tab> label="Who to rank" value={tab} onChange={setTab}
            options={[{ value: 'with', label: 'Played with you' }, { value: 'everyone', label: 'Everyone' }]} />

          <div style={{ marginTop: 14 }}>
            {load.state === 'loading' && <p style={{ ...T.small, color: chalkA(0.75), margin: 0 }}>Loading…</p>}
            {load.state === 'error' && <ErrorState title="Couldn’t load the board" next="Check your connection and try again." actionLabel="Try again" onAction={() => setTries(n => n + 1)} />}
            {load.state === 'ok' && ranked.length === 0 && (
              <EmptyState title="No one listed yet" next={`Players appear after ${LISTED_AFTER} counted games of ${flavor.shortName}.`} />
            )}
            {top.length > 0 && <Podium top={top} me={myUid} lamp={lamp} grown={grown} />}
            {rest.map(e => {
              const you = e.uid === myUid
              return (
                <div key={e.uid} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: `1px solid ${chalkA(0.07)}` }}>
                  <span style={{ ...displayFor(lamp), fontWeight: 700, fontSize: 18, color: lamp.accent, minWidth: 26, textAlign: 'center' }}>{e.place}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ ...T.body, color: C.chalk, fontWeight: you ? 700 : undefined, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {e.name}{you && <YouPlate lamp={lamp} />}
                    </div>
                    <div aria-hidden style={{ height: 5, borderRadius: 3, background: chalkA(0.08), marginTop: 5, overflow: 'hidden' }}>
                      <div style={{ height: '100%', borderRadius: 3, background: lamp.accent, width: grown ? `${Math.round(share(e.rating) * 100)}%` : '0%', transition: 'width 600ms cubic-bezier(.2,.8,.2,1)' }} />
                    </div>
                    <div style={{ ...T.small, color: chalkA(0.75), marginTop: 3 }}>
                      {e.g} {e.g === 1 ? 'game' : 'games'}, {e.w} won{e.d ? `, ${e.d} drawn` : ''}{e.provisional ? ', early rating (under 10 games)' : ''}
                    </div>
                  </div>
                  <span style={{ ...bigNumber(18), color: C.chalk }}>{e.rating}</span>
                </div>
              )
            })}
            {mine && !ranked.some(e => e.uid === myUid) && (
              <p style={{ ...T.small, color: chalkA(0.8), margin: '12px 0 0' }}>
                You’re on {mine.rating} after {mine.g} rated {mine.g === 1 ? 'game' : 'games'}. {ratingStatus(mine.g)}.
              </p>
            )}
          </div>
        </section>
        {/* DC: the daily deal against the Champion, its day's table and its own Elo board (docs/games/dc.md) */}
        {game === 'dc' ? <DailyBoard lamp={lamp} {...(demo ? { demo: { me: demo.me, champion: demo.boards.dcChampion ?? [], ...(demo.daily ? { daily: demo.daily } : {}) } } : {})} /> : null}
      </GameThemeProvider>

      <p style={{ ...T.small, color: C.smoke, margin: '14px 0 0' }}>
        Results are public, by the name you play under. Each game has its own rating. Test games on your own don’t count.
      </p>
    </div>
  )
}
