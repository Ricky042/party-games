// Watching, on the players' side (docs/spectate-leaderboards-plan.md). Nothing floats over the game any more: the eye
// is a small mark inside the top strip (`WatchMark`, read from `WatchContext`), or a "Watching" row in the menus of
// the games that have no top strip (`useWatch`). `WatchHost`, drawn once in App, owns the sheet (people watching, and
// for the host the switch that turns watching off) and a brief toast when the first person starts watching.
// Also shown in the app lab.
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { C, T, chalkA } from '../design/tokens'
import { Icon } from '../design/icons'
import { Sheet, Segmented } from '../design/components'
import { WatchContext, useWatch } from '../design/roomCodeContext'
import type { WatchInfo } from '../design/roomCodeContext'
import { CrowdRail } from './crowd/CrowdRail'
import { useCrowdOn } from './crowd/crowdPrefs'

const TOP = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'

export interface WatchChipProps {
  watchers: number
  /** the host has turned watching off */
  off: boolean
  isHost: boolean
  onSet: (on: boolean) => void
  /** DC only: the host's "Watchers see hands" switch (decision 637); absent in every other game */
  hands?: { on: boolean; onSet: (on: boolean) => void }
}

/** Whether the mark shows at all: someone is watching, or this is the host (who needs the switch). */
export const showsWatchChip = (p: Pick<WatchChipProps, 'watchers' | 'off' | 'isHost'>): boolean => p.isHost || (!p.off && p.watchers > 0)

/** The line a menu row shows for the watching state. */
export const watchLabel = (p: Pick<WatchChipProps, 'watchers' | 'off'>): string =>
  p.off ? 'Watching is off' : p.watchers > 0 ? `${p.watchers} watching` : 'Nobody is watching'

/** The eye inside a top strip: quiet until someone is watching. Renders nothing when there's no reason to. */
export function WatchMark() {
  const w = useWatch()
  if (!w || !w.show) return null
  const some = !w.off && w.watchers > 0
  return (
    <button type="button" className="pg-focus" aria-label={`${watchLabel(w)}. Open`} onClick={w.open}
      style={{ flex: 'none', height: 44, margin: '0 -4px 0 -2px', padding: '0 4px', border: 0, background: 'none', display: 'flex', alignItems: 'center', cursor: 'pointer', touchAction: 'manipulation' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 4, height: 26, padding: some ? '0 8px 0 6px' : '0 6px', borderRadius: 13, boxShadow: `0 0 0 1px ${chalkA(some ? 0.22 : 0.12)}`, color: some ? C.chalk : C.smoke, opacity: some ? 1 : 0.75, ...T.small, fontWeight: 650, lineHeight: '26px', whiteSpace: 'nowrap' }}>
        <span style={{ position: 'relative', display: 'flex' }}>
          <Icon name="eye" size={16} strokeWidth={2} />
          {w.off && <span aria-hidden style={{ position: 'absolute', left: -1, right: -1, top: 7, height: 2, borderRadius: 1, background: 'currentColor', transform: 'rotate(-38deg)' }} />}
        </span>
        {some && <span>{w.watchers}</span>}
      </span>
    </button>
  )
}

function WatchSheet({ watchers, off, isHost, onSet, hands, onClose }: WatchChipProps & { onClose: () => void }) {
  const [crowd, setCrowd] = useCrowdOn()
  const count = off ? 'Watching is off.' : watchers === 0 ? 'Nobody is watching right now.'
    : watchers === 1 ? 'One person is watching this game.' : `${watchers} people are watching this game.`
  return (
    <Sheet title="Watching" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8 }}>
        <p role="status" style={{ ...T.lead, color: C.chalk, margin: 0 }}>{count}</p>
        <p style={{ ...T.small, color: C.smoke, margin: 0 }}>
          People watching see what someone standing by the table would: names, scores and what is played in the open. Hands, roles and secret words stay hidden until the game is over.
        </p>
        {isHost ? (
          <>
            {/* the sheet is the colour of the control's own track: a hairline gives it its edge here */}
            <div style={{ borderRadius: 12, boxShadow: `0 0 0 1px ${chalkA(0.22)}` }}>
              <Segmented label="Let people watch" value={off ? 'off' : 'on'} onChange={v => onSet(v === 'on')}
                options={[{ value: 'on', label: 'Watching on' }, { value: 'off', label: 'Watching off' }]} />
            </div>
            <p style={{ ...T.small, color: C.smoke, margin: 0 }}>
              {off ? 'Nobody can watch this room, and it is off the Open rooms list while you play.'
                : 'Anyone with the room code can watch once the game has started. A room you listed stays in Open rooms, to watch, while you play.'}
            </p>
            {hands && !off && (
              <>
                <div style={{ borderRadius: 12, boxShadow: `0 0 0 1px ${chalkA(0.22)}` }}>
                  <Segmented label="Watchers see hands" value={hands.on ? 'on' : 'off'} onChange={v => hands.onSet(v === 'on')}
                    options={[{ value: 'on', label: 'Hands shown' }, { value: 'off', label: 'Board only' }]} />
                </div>
                <p style={{ ...T.small, color: C.smoke, margin: 0 }}>
                  {hands.on ? 'Watchers see the screen of the player whose turn it is, hand included, and can switch seats. Fine for friends; turn it off if players might peek.'
                    : 'Watchers see only the open board: the Line-Up, what is played, and card counts.'}
                </p>
              </>
            )}
          </>
        ) : <p style={{ ...T.small, color: C.smoke, margin: 0 }}>The host can turn watching off.</p>}
        {!off && (
          <>
            <div style={{ borderRadius: 12, boxShadow: `0 0 0 1px ${chalkA(0.22)}` }}>
              <Segmented label="Crowd" value={crowd ? 'on' : 'off'} onChange={v => setCrowd(v === 'on')}
                options={[{ value: 'on', label: 'Crowd shown' }, { value: 'off', label: 'Crowd hidden' }]} />
            </div>
            <p style={{ ...T.small, color: C.smoke, margin: 0 }}>
              {crowd ? 'Emotes from the people watching slide in at the edge of your screen, with a soft sound. Saved on this phone.' : 'Emotes from the people watching are hidden and silent on this phone.'}
            </p>
          </>
        )}
      </div>
    </Sheet>
  )
}

/** A brief note when the first person starts watching: the only thing that ever floats, and it ignores touches. */
function WatchToast({ watchers, off }: { watchers: number; off: boolean }) {
  const [text, setText] = useState('')
  const before = useRef(watchers)
  useEffect(() => {
    const was = before.current
    before.current = watchers
    if (was === 0 && watchers > 0 && !off) {
      setText(watchers === 1 ? 'Someone is watching' : `${watchers} are watching`)
      const t = window.setTimeout(() => setText(''), 2600)
      return () => window.clearTimeout(t)
    }
  }, [watchers, off])
  if (!text) return null
  return (
    <div aria-live="polite" style={{ position: 'fixed', left: 0, right: 0, top: `calc(54px + ${TOP})`, zIndex: 39, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, height: 28, padding: '0 12px 0 10px', borderRadius: 14, background: 'var(--pg-raised)', boxShadow: `0 0 0 1px ${chalkA(0.22)}, 0 3px 6px rgba(10,8,6,.4)`, color: C.chalk, ...T.small, fontWeight: 650 }}>
        <Icon name="eye" size={16} strokeWidth={2} />{text}
      </span>
    </div>
  )
}

/** Drawn once in App (and in the app lab) around a started game: provides the context and owns the sheet and toast. */
export function WatchHost({ watchers, off, isHost, onSet, hands, active, crowd, children }: WatchChipProps & { active: boolean; children: ReactNode
  /** the room, for the crowd rail (what the watchers send): drawn here once for every game; absent in the lab and solo play */
  crowd?: { room: string; dc: boolean } }) {
  const [open, setOpen] = useState(false)
  const show = active && showsWatchChip({ watchers, off, isHost })
  const value: WatchInfo | null = active ? { watchers, off, isHost, show, open: () => setOpen(true) } : null
  return (
    <WatchContext.Provider value={value}>
      {children}
      {active && <WatchToast watchers={watchers} off={off} />}
      {active && crowd && !off && <CrowdRail room={crowd.room} dc={crowd.dc} />}
      {active && open && <WatchSheet watchers={watchers} off={off} isHost={isHost} onSet={onSet} hands={hands} onClose={() => setOpen(false)} />}
    </WatchContext.Provider>
  )
}
