// The What's new sheet. 'popup': the newest release, once, with Got it / See all updates pinned under it.
// 'history': every release, newest first, with a row of game filters. It writes nothing itself: the caller passes onRead.
import { useMemo, useState } from 'react'
import { C, T, chalkA } from '../../design/tokens'
import { getGame } from '../../design/games'
import { Icon } from '../../design/icons'
import type { IconName } from '../../design/icons'
import { PrimaryButton, SecondaryButton, Sheet } from '../../design/components'
import type { Release, ReleaseGame } from '../../data/whatsNew'
import { forGame, gamesIn } from '../../utils/whatsNew'
import { ReleaseCard } from './ReleaseCard'

function FilterChip({ label, icon, on, onClick }: { label: string; icon?: IconName; on: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} ref={el => { if (on && el && !el.dataset.seen) { el.dataset.seen = '1'; el.scrollIntoView?.({ inline: 'center', block: 'nearest' }) } }}
      style={{ flex: 'none', minHeight: 44, minWidth: 44, padding: '0 14px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer',
        ...T.label, color: C.chalk, background: on ? chalkA(0.16) : 'transparent', border: `1px solid ${on ? chalkA(0.6) : chalkA(0.22)}` }}>
      {icon && <Icon name={icon} size={16} color={C.chalk} />}{label}
    </button>
  )
}

export function WhatsNewSheet({ mode, releases, initialGame = 'all', onClose, onRead, onSeeAll }: {
  mode: 'popup' | 'history'
  releases: Release[]
  initialGame?: ReleaseGame | 'all'
  onClose: () => void
  /** "Got it", "See all updates" and opening the history */
  onRead: () => void
  /** popup only: swap to the history */
  onSeeAll?: () => void
}) {
  const [game, setGame] = useState<ReleaseGame | 'all'>(initialGame)
  const games = useMemo(() => gamesIn(releases), [releases])
  const shown = forGame(releases, game)

  if (mode === 'popup') {
    const [first, ...rest] = releases
    if (!first) return null
    return (
      <Sheet title="What’s new" onClose={() => { onRead(); onClose() }}
        footer={(
          <div style={{ display: 'flex', gap: 8 }}>
            <SecondaryButton compact label={rest.length ? `See all ${rest.length + 1} updates` : 'See all updates'} onClick={() => { onRead(); onSeeAll?.() }} style={{ flex: 1, minWidth: 0 }} />
            <PrimaryButton compact label="Got it" onClick={() => { onRead(); onClose() }} style={{ flex: 1, minWidth: 0 }} />
          </div>
        )}>
        <ReleaseCard r={first} />
      </Sheet>
    )
  }

  return (
    <Sheet title="What’s new" onClose={onClose} maxHeight="calc(var(--pg-app-h, 100dvh) * 0.94)">
      <div role="group" aria-label="Filter by game" style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '2px 0 10px', margin: '0 -16px', paddingLeft: 16, paddingRight: 16 }}>
        <FilterChip label="All" on={game === 'all'} onClick={() => setGame('all')} />
        {games.map(g => {
          const f = g === 'app' ? undefined : getGame(g)
          return <FilterChip key={g} label={g === 'app' ? 'The app' : (f?.shortName ?? g)} icon={(g === 'app' ? 'logo' : f?.emblem ?? 'logo') as IconName} on={game === g} onClick={() => setGame(g)} />
        })}
      </div>
      {shown.length === 0 && <p style={{ ...T.body, color: C.smoke }}>Nothing new for this game yet.</p>}
      {shown.map((r, i) => (
        <ReleaseCard key={`${game}-${r.id}`} r={r} fold startOpen={game !== 'all' || i === 0} expandAll={game !== 'all'} />
      ))}
    </Sheet>
  )
}
