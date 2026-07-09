import { ROLES, TOWNSFOLK, OUTSIDERS, MINIONS, DEMONS, BMR_TOWNSFOLK, BMR_OUTSIDERS, BMR_MINIONS, BMR_DEMONS, PREY_TOWNSFOLK, PREY_OUTSIDERS, PREY_MINIONS, PREY_DEMONS } from '../data/roles'
import { getSetup } from '../data/setup'
import type { BotcScript, RoleId } from '../types/game'

interface Props {
  onClose: () => void
  script?: BotcScript
  playerCount?: number
}

const TB_SECTIONS: { label: string; ids: RoleId[]; color: string; bg: string }[] = [
  { label: 'Townsfolk', ids: TOWNSFOLK,     color: 'text-blue-300',   bg: 'bg-blue-900/30 border-blue-500/30' },
  { label: 'Outsiders', ids: OUTSIDERS,     color: 'text-teal-300',   bg: 'bg-teal-900/30 border-teal-500/30' },
  { label: 'Minions',   ids: MINIONS,       color: 'text-orange-300', bg: 'bg-orange-900/20 border-orange-500/30' },
  { label: 'Demon',     ids: DEMONS,        color: 'text-red-400',    bg: 'bg-red-900/30 border-red-500/40' },
]

const BMR_SECTIONS: { label: string; ids: RoleId[]; color: string; bg: string }[] = [
  { label: 'Townsfolk', ids: BMR_TOWNSFOLK, color: 'text-blue-300',   bg: 'bg-blue-900/30 border-blue-500/30' },
  { label: 'Outsiders', ids: BMR_OUTSIDERS, color: 'text-teal-300',   bg: 'bg-teal-900/30 border-teal-500/30' },
  { label: 'Minions',   ids: BMR_MINIONS,   color: 'text-orange-300', bg: 'bg-orange-900/20 border-orange-500/30' },
  { label: 'Demons',    ids: BMR_DEMONS,    color: 'text-red-400',    bg: 'bg-red-900/30 border-red-500/40' },
]

const PREY_SECTIONS: { label: string; ids: RoleId[]; color: string; bg: string }[] = [
  { label: 'Townsfolk', ids: PREY_TOWNSFOLK, color: 'text-blue-300',   bg: 'bg-blue-900/30 border-blue-500/30' },
  { label: 'Outsiders', ids: PREY_OUTSIDERS, color: 'text-teal-300',   bg: 'bg-teal-900/30 border-teal-500/30' },
  { label: 'Minions',   ids: PREY_MINIONS,   color: 'text-orange-300', bg: 'bg-orange-900/20 border-orange-500/30' },
  { label: 'Demon',     ids: PREY_DEMONS,    color: 'text-red-400',    bg: 'bg-red-900/30 border-red-500/40' },
]

export function RoleListModal({ onClose, script, playerCount }: Props) {
  const isBMR = script === 'badMoonRising'
  const isPrey = script === 'prey'
  const sections = isPrey ? PREY_SECTIONS : isBMR ? BMR_SECTIONS : TB_SECTIONS
  const setup = playerCount && playerCount >= 5 && playerCount <= 15 ? getSetup(playerCount) : null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex flex-col items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm h-full flex flex-col bg-night-card/95 backdrop-blur-sm overflow-hidden"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-night-border flex-shrink-0">
          <div>
            <h2 className="text-gold font-gothic text-xl font-bold">Role Reference</h2>
            <p className="text-muted text-xs mt-0.5">{isPrey ? 'Prey' : isBMR ? 'Bad Moon Rising' : 'Trouble Brewing'} · All roles</p>
            {setup && (
              <p className="text-xs mt-1.5" style={{ color: 'rgba(201,168,76,.65)', fontFamily: 'Georgia, serif' }}>
                {playerCount} players · {setup.townsfolk}T · {setup.outsiders}O · {setup.minions}M · 1D (base)
              </p>
            )}
          </div>
          <button
            className="w-9 h-9 rounded-full bg-night-surface border border-night-border flex items-center justify-center text-muted/70 text-lg"
            onClick={onClose}
          >✕</button>
        </div>

        {/* Scrollable list */}
        <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-5">
          {sections.map(({ label, ids, color, bg }) => (
            <div key={label}>
              <p className={`text-xs font-bold uppercase tracking-widest mb-2 ${color}`}>{label}</p>
              <div className="flex flex-col gap-2">
                {ids.map(id => {
                  const role = ROLES[id]
                  return (
                    <div key={id} className={`rounded-xl border px-4 py-3 ${bg}`}>
                      <p className={`font-gothic font-bold text-base ${color}`}>{role.name}</p>
                      <p className="text-parchment/80 text-sm mt-1 leading-snug">{role.ability}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
          <div className="h-4" />
        </div>
      </div>
    </div>
  )
}
