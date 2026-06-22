import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { Player, NightLogEntry } from '../types/game'
import { ROLES, getRoleColor } from '../data/roles'

interface Props {
  myPlayer: Player
  nightLog: NightLogEntry[]
}

export function RolePanelButton({ myPlayer, nightLog }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className="px-3 py-1.5 rounded-full border border-night-border bg-night-card text-parchment/70 text-xs font-medium"
        onClick={() => setOpen(true)}
      >
        📖 My Role
      </button>
      {open && <RolePanelSheet myPlayer={myPlayer} nightLog={nightLog} onClose={() => setOpen(false)} />}
    </>
  )
}

function RolePanelSheet({ myPlayer, nightLog, onClose }: Props & { onClose: () => void }) {
  const role = ROLES[myPlayer.displayRole]
  const isEvil = role.alignment === 'evil'

  const roleTypeLabel: Record<string, string> = {
    townsfolk: 'Townsfolk', outsider: 'Outsider', minion: 'Minion', demon: 'Demon',
  }

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-black/70 flex items-center justify-center px-4" onClick={onClose}>
      <div
        className="w-full max-w-sm bg-night-card rounded-2xl p-5 flex flex-col gap-4 max-h-[85vh] overflow-y-auto"
        style={{ border: `2px solid ${isEvil ? '#8b1a1a' : '#c9a84c44'}` }}
        onClick={e => e.stopPropagation()}
      >
        {/* Role card */}
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="text-muted text-xs uppercase tracking-widest">Your Role</p>
          <div className="text-4xl">
            {role.type === 'demon'    ? '👹' :
             role.type === 'minion'   ? '😈' :
             role.type === 'outsider' ? '🙈' : '✨'}
          </div>
          <p className={`font-gothic text-2xl font-bold ${isEvil ? 'text-blood-light' : 'text-gold'}`}>
            {role.name}
          </p>
          <div className={`inline-flex px-2 py-0.5 rounded-full text-xs border ${getRoleColor(role.type)}`}>
            {roleTypeLabel[role.type]} · {isEvil ? 'Evil' : 'Good'}
          </div>
          <p className="text-parchment/80 text-sm leading-relaxed">{role.ability}</p>
          {!myPlayer.alive && (
            <div className="px-3 py-1 rounded-full bg-blood/20 border border-blood/40 text-blood-light text-xs">
              💀 You are dead — you have {myPlayer.ghostVoteUsed ? 'used' : 'not yet used'} your ghost vote
            </div>
          )}
        </div>

        {/* Night log */}
        {nightLog.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-muted text-xs uppercase tracking-widest border-t border-night-border pt-3">Night History</p>
            {nightLog.map((entry, i) => (
              <div key={i} className="bg-night-surface rounded-xl p-3">
                <p className="text-gold/60 text-xs mb-1">Night {entry.night}</p>
                <p className="text-parchment/90 text-sm leading-relaxed">{entry.summary}</p>
              </div>
            ))}
          </div>
        )}

        {nightLog.length === 0 && (
          <p className="text-muted text-xs text-center">No night history yet.</p>
        )}

        <button className="btn-secondary py-2 text-sm" onClick={onClose}>Close</button>
      </div>
    </div>,
    document.body
  )
}
