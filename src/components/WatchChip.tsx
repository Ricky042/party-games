// Watching, on the players' side (docs/spectate-leaderboards-plan.md): a small eye chip App draws once over any started
// game. Players see it while someone is watching ("2 watching"); the host always has it, because it opens the sheet
// with the switch that turns watching off. Also shown in the app lab.
import { useState } from 'react'
import { C, T, chalkA } from '../design/tokens'
import { Icon } from '../design/icons'
import { Sheet, Segmented } from '../design/components'

const TOP = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'

export interface WatchChipProps {
  watchers: number
  /** the host has turned watching off */
  off: boolean
  isHost: boolean
  onSet: (on: boolean) => void
}

/** Whether the chip shows at all: someone is watching, or this is the host (who needs the switch). */
export const showsWatchChip = (p: Pick<WatchChipProps, 'watchers' | 'off' | 'isHost'>): boolean => p.isHost || (!p.off && p.watchers > 0)

export function WatchChip({ watchers, off, isHost, onSet }: WatchChipProps) {
  const [open, setOpen] = useState(false)
  if (!showsWatchChip({ watchers, off, isHost })) return null
  const some = !off && watchers > 0
  const label = off ? 'Watching is off' : some ? `${watchers} watching` : 'Nobody is watching'
  const count = off ? 'Watching is off.' : watchers === 0 ? 'Nobody is watching right now.'
    : watchers === 1 ? 'One person is watching this game.' : `${watchers} people are watching this game.`
  return (
    <>
      {/* a 44 tap area around a 26 pill, under the top strip's right end; quiet until someone is watching */}
      <button type="button" className="pg-focus" aria-label={`${label}. Open`} onClick={() => setOpen(true)}
        style={{ position: 'fixed', top: `calc(46px + ${TOP})`, right: 6, zIndex: 39, height: 44, minWidth: 44, padding: '0 6px', border: 0, background: 'none', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', cursor: 'pointer', touchAction: 'manipulation' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5, height: 26, padding: some ? '0 9px 0 7px' : '0 6px', borderRadius: 13, background: 'var(--pg-raised)', boxShadow: `0 0 0 1px ${chalkA(some ? 0.22 : 0.12)}, 0 3px 6px rgba(10,8,6,.4)`, color: some ? C.chalk : C.smoke, opacity: some ? 1 : 0.75, ...T.small, fontWeight: 650, lineHeight: '26px', whiteSpace: 'nowrap' }}>
          <span style={{ position: 'relative', display: 'flex' }}>
            <Icon name="eye" size={16} strokeWidth={2} />
            {off && <span aria-hidden style={{ position: 'absolute', left: -1, right: -1, top: 7, height: 2, borderRadius: 1, background: 'currentColor', transform: 'rotate(-38deg)', boxShadow: '0 0 0 1px var(--pg-raised)' }} />}
          </span>
          {some && <span>{watchers} watching</span>}
        </span>
      </button>
      {open && (
        <Sheet title="Watching" onClose={() => setOpen(false)}>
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
              </>
            ) : <p style={{ ...T.small, color: C.smoke, margin: 0 }}>The host can turn watching off.</p>}
          </div>
        </Sheet>
      )}
    </>
  )
}
