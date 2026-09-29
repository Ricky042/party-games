import { useState } from 'react'
import type { ReactNode } from 'react'
import type { GameState, NightInfoPayload, RoleId } from '../../types/game'
import { ROLES } from '../../data/roles'
import { C, T, inkA, chalkA } from '../../design/tokens'
import { ActionTray, PrimaryButton, WaitingTray } from '../../design/components'
import { TownOval } from './TownOval'

// ── What you learned (rendered on Bone inside HoldToReveal) ──────────────────

const small = { ...T.small, color: inkA(0.7), margin: 0 }
const big = { ...T.heading, color: C.ink, margin: '2px 0 0' }
const body = { ...T.body, color: C.ink, margin: 0 }
const list = (names: string[]) => names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

export function NightInfoContent({ info }: { info: NightInfoPayload }) {
  switch (info.kind) {
    case 'evilReveal': {
      const minions = (info.minionEntries ?? []).map(m => m.role ? `${m.name} (${m.role})` : m.name)
      return info.iAmDemon ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p style={big}>You’re the Demon</p>
          {minions.length > 0 && <div><p style={small}>Your Minions</p><p style={body}>{list(minions)}</p></div>}
          <div><p style={small}>Roles you can bluff as</p><p style={body}>{list(info.bluffs ?? [])}</p></div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div><p style={small}>Your Demon</p><p style={big}>{info.demonName}</p></div>
          {minions.length > 0 && <div><p style={small}>Your fellow Minions</p><p style={body}>{list(minions)}</p></div>}
        </div>
      )
    }
    case 'twoPlayer':
      return (
        <div>
          <p style={small}>One of these players is the</p>
          <p style={big}>{info.roleName}</p>
          <p style={{ ...body, marginTop: 6 }}>{info.player1Name} or {info.player2Name}</p>
          {info.note && <p style={{ ...small, marginTop: 6 }}>{info.note}</p>}
        </div>
      )
    case 'noOutsiders':
      return <p style={{ ...T.lead, color: C.ink, margin: 0 }}>There are no Outsiders in play.</p>
    case 'count':
      return (
        <div>
          <p style={small}>{info.label}</p>
          <p style={{ ...T.title, color: C.ink, margin: '2px 0 0' }}>{info.count}</p>
          {info.names && <p style={{ ...small, marginTop: 4 }}>You chose {list(info.names)}.</p>}
        </div>
      )
    case 'yesno':
      return (
        <div>
          <p style={small}>{info.question}</p>
          <p style={big}>{info.answer ? 'Yes' : 'No'}</p>
        </div>
      )
    case 'undertaker':
      return (
        <div>
          <p style={small}>{info.executedName}, executed yesterday, was the</p>
          <p style={big}>{info.roleName}</p>
        </div>
      )
    case 'grimoire':
      return (
        <div>
          <p style={{ ...small, marginBottom: 6 }}>The Grimoire</p>
          {info.entries.map((e, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'baseline', padding: '6px 0', borderBottom: `1px solid ${inkA(0.12)}`, opacity: e.alive ? 1 : 0.6 }}>
              <span style={{ ...T.label, color: C.ink, flex: 1 }}>{e.name}{e.alive ? '' : ' (dead)'}</span>
              {e.poisoned && <span style={{ ...T.small, color: C.evilOnBone }}>Poisoned</span>}
              {e.protected && <span style={{ ...T.small, color: C.goodOnBone }}>Protected</span>}
              <span style={{ ...T.small, color: inkA(0.8) }}>{e.role}</span>
            </div>
          ))}
        </div>
      )
    case 'roleList':
      return (
        <div>
          <p style={small}>{info.title}</p>
          <p style={{ ...body, marginTop: 4 }}>{list(info.roles)}</p>
        </div>
      )
    case 'ravenkeeper':
      return (
        <div>
          <p style={small}>{info.targetName} is the</p>
          <p style={big}>{info.roleName}</p>
        </div>
      )
    case 'becameDemon':
      return (
        <div>
          <p style={big}>You’re now the Imp</p>
          <p style={{ ...body, marginTop: 6 }}>{info.note}</p>
        </div>
      )
    case 'activeResult':
      return info.detail ? (
        <div>
          <p style={small}>{info.headline}</p>
          <p style={{ ...T.lead, color: C.ink, margin: '4px 0 0' }}>{info.detail}</p>
        </div>
      ) : (
        <p style={{ ...T.lead, color: C.ink, margin: 0 }}>{info.headline}</p>
      )
    default:
      return null
  }
}

export const CHOICE_KINDS = ['chooseTarget', 'chooseTwoTargets', 'chooseThreeTargets', 'chooseRole', 'chooseTargetAndRole', 'chooseTargetAndOption'] as const
export function isChoice(info?: NightInfoPayload): boolean {
  return !!info && (CHOICE_KINDS as readonly string[]).includes(info.kind)
}

// ── Choosing ─────────────────────────────────────────────────────────────────

// The tray button names the action: "Poison Dela". Roles not listed use "Choose".
const ROLE_VERBS: Partial<Record<string, string>> = {
  poisoner: 'Poison', imp: 'Kill', monk: 'Protect', butler: 'Serve', fortuneTeller: 'Check', ravenkeeper: 'Learn',
  sailor: 'Drink with', chambermaid: 'Watch', exorcist: 'Exorcise', innkeeper: 'Protect', gambler: 'Guess',
  courtier: 'Drug', professor: 'Revive', godfather: 'Kill', devilsAdvocate: 'Protect', assassin: 'Kill',
  zombuul: 'Kill', pukka: 'Poison', shabaloth: 'Kill', po: 'Kill', lunatic: 'Attack', moonchild: 'Curse',
}

function ChoiceChips({ items, selected, onPick }: { items: { id: string; label: string }[]; selected: string | null; onPick: (id: string) => void }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {items.map(it => {
        const on = selected === it.id
        return (
          <button
            key={it.id}
            type="button"
            className="pg-focus"
            aria-pressed={on}
            onClick={() => onPick(it.id)}
            style={{
              minHeight: 44, padding: '0 14px', borderRadius: 999, ...T.label,
              background: on ? C.chalk : 'var(--pg-raised)', color: on ? C.ink : C.chalk,
              border: `1px solid ${on ? C.chalk : chalkA(0.18)}`, touchAction: 'manipulation',
            }}
          >
            {it.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * A night choice: "You're the {role}", the prompt, the town oval (tap to pick) and/or a row of
 * role or option chips, and a tray button that names the action. Selection rules match the old
 * NightAction: two/three-target picks toggle, and a full set replaces the oldest pick.
 */
export function NightChoice({
  gs, myPlayerId, roleId, info, selectable, onSubmit, submitted, timedOut, center, heading, tray,
}: {
  gs: GameState
  myPlayerId: string
  roleId: RoleId
  info: NightInfoPayload
  selectable: string[]
  onSubmit: (t1: string, t2?: string, t3?: string) => void
  submitted?: boolean
  timedOut?: boolean
  center?: ReactNode
  /** Replaces "You're the {role}" (e.g. "You died tonight"). */
  heading?: string
  /** Extra tray content under the button (e.g. the host's Start the day). */
  tray?: ReactNode
}) {
  const [picks, setPicks] = useState<string[]>([])
  const [choice, setChoice] = useState<string | null>(null)

  const need = info.kind === 'chooseTwoTargets' ? 2 : info.kind === 'chooseThreeTargets' ? 3
    : info.kind === 'chooseRole' ? 0 : 1
  const needsChip = info.kind === 'chooseRole' || info.kind === 'chooseTargetAndRole' || info.kind === 'chooseTargetAndOption'
  const chips = info.kind === 'chooseTargetAndOption' ? info.options.map(o => ({ id: o.id, label: o.label }))
    : (info.kind === 'chooseRole' || info.kind === 'chooseTargetAndRole') ? info.roles.map(r => ({ id: r.id, label: r.name })) : []

  function toggle(id: string) {
    if (submitted || timedOut) return
    setPicks(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id)
      if (need === 1) return [id]
      if (prev.length < need) return [...prev, id]
      return [...prev.slice(1), id]
    })
  }

  const names = picks.map(id => gs.players[id]?.name ?? '?')
  const chipLabel = chips.find(c => c.id === choice)?.label
  const ready = picks.length === need && (!needsChip || !!choice)
  const verb = ROLE_VERBS[roleId] ?? 'Choose'
  const label = !ready
    ? (need === 0 ? 'Choose one' : need === 1 ? 'Choose a player' : `Choose ${need} players`)
    : info.kind === 'chooseRole' ? `Choose ${chipLabel}`
    : needsChip ? `${verb} ${names[0]}: ${chipLabel}`
    : `${verb} ${list(names)}`

  function submit() {
    if (!ready) return
    if (info.kind === 'chooseRole') onSubmit(choice!)
    else if (needsChip) onSubmit(picks[0], choice!)
    else onSubmit(picks[0], picks[1], picks[2])
  }

  const prompt = 'prompt' in info ? info.prompt : ''
  const hint = need > 1 && !submitted
    ? (picks.length === 0 ? `Tap ${need} players.` : picks.length < need ? `${list(names)}. Tap ${need - picks.length} more.` : `${list(names)}.`)
    : null

  return (
    <>
      <div style={{ padding: '12px 16px 0', flex: 'none' }}>
        <div style={{ ...T.small, color: C.smoke }}>{heading ?? `You’re the ${ROLES[roleId]?.name ?? 'player'}`}</div>
        <div style={{ ...T.lead, color: C.chalk, marginTop: 2 }}>{prompt}</div>
        {hint && <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>{hint}</div>}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        {need > 0 && (
          <div style={{ flex: 1, display: 'flex', minHeight: 300 }}>
            <TownOval gs={gs} myPlayerId={myPlayerId} center={center} selectable={submitted || timedOut ? [] : selectable} selected={picks} onToggle={toggle}
              demonMark={ROLES[roleId]?.type === 'demon'} pool={gs.nightResolved ? 'dawn' : 'nightfall'} />
          </div>
        )}
        {needsChip && (
          <div style={{ padding: '8px 16px 12px' }}>
            {info.kind !== 'chooseRole' && <div style={{ ...T.label, color: C.chalk, marginBottom: 8 }}>{info.kind === 'chooseTargetAndOption' ? 'Choose one' : 'Choose a role'}</div>}
            <ChoiceChips items={chips} selected={choice} onPick={id => !submitted && !timedOut && setChoice(id)} />
          </div>
        )}
      </div>
      <ActionTray yourTurn={!submitted && !timedOut}>
        {submitted
          ? <WaitingTray names={[]} label="Choice made. Waiting for dawn." />
          : timedOut
            ? <WaitingTray names={[]} label="Time ran out before you chose." />
            : <PrimaryButton label={label} onClick={submit} disabled={!ready} />}
        {tray}
      </ActionTray>
    </>
  )
}
