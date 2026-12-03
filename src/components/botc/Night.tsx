// Night (round 6, final_A/night/HANDOFF_NIGHT.md). The town is a seating plan (everyone but you, clockwise
// from your left); your own seat sits in the one pool of light at the bottom with your choice card beside it.
// Everything you learn is face up. Nothing resizes while you look at it.
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { GameState, NightInfoPayload, RoleId } from '../../types/game'
import { ROLES } from '../../data/roles'
import { C, T, chalkA, CLOCKTOWER, DISPLAY } from '../../design/tokens'
import { ActionTray, PrimaryButton, WaitingTray, Medallion, SeatingPlan, PickMark, Token, LampPool, Sheet, PrintedCardBack } from '../../design/components'
import { useGameTheme } from '../../design/theme'
import { initialsFor, clockwiseFromLeft } from '../../design/utils'
import { useRoleGuesses } from '../../utils/roleGuesses'
import { useEvilTeammates } from '../../utils/evilTeam'
import { ChoiceCard, SectionLabel, listNames, useNightType } from './NightCards'
import type { ChoiceSlot } from './NightCards'

export const CHOICE_KINDS = ['chooseTarget', 'chooseTwoTargets', 'chooseThreeTargets', 'chooseRole', 'chooseTargetAndRole', 'chooseTargetAndOption'] as const
export function isChoice(info?: NightInfoPayload): boolean {
  return !!info && (CHOICE_KINDS as readonly string[]).includes(info.kind)
}

/** Spacing constants (spec/night-screens.md §1). */
export const NIGHT = {
  /** the pool row: preferred height, and the floor it may shrink to on short screens */
  poolBasis: 132, poolMin: 72,
  /** your seat in the pool: token 44 + the gold plate (S + 11 + 16) */
  seatWidth: 64,
  /** the widest a choice card gets */
  cardMax: 240,
} as const

// ── Header ───────────────────────────────────────────────────────────────────

/** Your role's medallion (44), its name in Cinzel 20 brass (the ceremony), then the prompt in Recursive 15/20 600. */
export function NightHeader({ roleId, title, prompt, hint }: { roleId: RoleId; title?: string; prompt?: string; hint?: string | null }) {
  const nt = useNightType()
  return (
    <div className="pg-night-head" data-part="header" style={{ padding: '8px 16px 0', display: 'flex', gap: 12, alignItems: 'flex-start', flex: 'none' }}>
      <span style={{ display: 'flex', flex: 'none' }}><Medallion roleId={roleId} size={44} surface={nt.dark} /></span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={nt.title}>{title ?? ROLES[roleId]?.name ?? 'Your turn'}</div>
        {prompt && <div style={{ ...T.label, fontSize: 15, lineHeight: '20px', fontWeight: 600, color: C.chalk }}>{prompt}</div>}
        {hint && <div aria-live="polite" style={{ ...T.small, color: C.smoke }}>{hint}</div>}
      </div>
    </div>
  )
}

// ── The pool at your seat ────────────────────────────────────────────────────

function useBox<E extends HTMLElement>() {
  const ref = useRef<E>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const m = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    m()
    const ro = new ResizeObserver(m)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, box] as const
}

/**
 * The one pool of light (#2 closes it here): your token (44, gold rings and plate) on the left and, beside it,
 * whatever you're holding tonight. Height: basis 132, shrinking to 72 when the screen is short; `card(w, h)`
 * is called with the space it has.
 */
export function NightPool({ gs, myPlayerId, card, className, basis = NIGHT.poolBasis, self }: {
  gs: GameState
  myPlayerId: string
  card?: (w: number, h: number) => ReactNode
  className?: string
  /** preferred height (132; 88 when the cards above need the room) */
  basis?: number
  /** You can pick yourself (the Imp's star-pass, the Po, the Gambler, the Fortune Teller, the Innkeeper, the Volunteer):
   *  your token in the pool becomes a seat like any other, with the same ring and Demon mark. */
  self?: { picked: boolean; onToggle?: () => void; demon?: boolean }
}) {
  const me = gs.players[myPlayerId]
  const [ref, box] = useBox<HTMLDivElement>()
  const order = (gs.seatOrder ?? Object.keys(gs.players)).filter(id => gs.players[id])
  const init = initialsFor(order.map(id => gs.players[id].name))[order.indexOf(myPlayerId)] ?? me?.name.charAt(0)
  return (
    <div className={className} data-part="pool" style={{ position: 'relative', flex: `0 1 ${basis}px`, minHeight: NIGHT.poolMin, display: 'flex', alignItems: 'center', gap: 12 }}>
      <LampPool night width={100} height={100} className="pg-pool-to-yours"
        style={{ width: 'calc(100% + 8px)', height: 'calc(100% + 24px)' }} />
      <div style={{ position: 'relative', width: NIGHT.seatWidth, flex: 'none', display: 'flex', justifyContent: 'center' }}>
        {me && (
          <div style={{ position: 'relative' }}>
            <Token size={44} name={me.name} initials={init ?? '?'} you dead={!me.alive} ghostVote={!me.alive && !me.ghostVoteUsed} behind={CLOCKTOWER.poolNight}
              selected={self?.picked} onClick={self?.onToggle} ariaLabel={self ? `You, ${me.name}${self.picked ? ', selected' : ''}` : undefined} />
            {self?.picked && <PickMark key="pick-self" size={44} demon={self.demon} />}
          </div>
        )}
      </div>
      <div ref={ref} data-part="card-area" style={{ position: 'relative', flex: 1, minWidth: 0, alignSelf: 'stretch', padding: '8px 0', boxSizing: 'border-box', display: 'flex', alignItems: 'center' }}>
        {card && box.w > 0 && card(Math.min(NIGHT.cardMax, box.w), Math.max(56, box.h - 16))}
      </div>
    </div>
  )
}

// ── The seating plan for a game ──────────────────────────────────────────────

export function TownPlan({ gs, myPlayerId, selectable, selected, onToggle, demonMark, dyingIds, width }: {
  gs: GameState
  myPlayerId: string
  selectable?: string[]
  selected?: string[]
  onToggle?: (id: string) => void
  demonMark?: boolean
  dyingIds?: string[]
  width?: number
}) {
  const order = (gs.seatOrder ?? Object.keys(gs.players)).filter(id => gs.players[id])
  const initials = initialsFor(order.map(id => gs.players[id].name))
  const ini = Object.fromEntries(order.map((id, i) => [id, initials[i]]))
  const others = clockwiseFromLeft(order, myPlayerId)
  const n = order.length
  const { guesses } = useRoleGuesses(gs.roomCode, myPlayerId)
  const mates = useEvilTeammates(gs, myPlayerId)
  return (
    <SeatingPlan
      width={width}
      tokenSize={n <= 12 ? 44 : 36}
      seats={others.map(id => {
        const p = gs.players[id]
        return { id, name: p.name, initials: ini[id], dead: !p.alive, ghostVote: !p.alive && !p.ghostVoteUsed, guess: guesses[id], evilMate: mates[id] }
      })}
      selectable={selectable} selected={selected} onToggle={onToggle} demonMark={demonMark} dyingIds={dyingIds}
    />
  )
}

// ── Pickers that aren't players ──────────────────────────────────────────────

const TYPE_ORDER = ['townsfolk', 'outsider', 'minion', 'demon'] as const
const TYPE_LABEL: Record<string, string> = { townsfolk: 'Townsfolk', outsider: 'Outsiders', minion: 'Minions', demon: 'Demons' }

/**
 * Choosing a character: medallion tiles (44 on raised, the chosen one turns Bone), grouped by type, four to a row
 * at 343 wide (floor(width / 80)). The list scrolls inside its own frame; the page never does.
 */
export function RolePicker({ roles, selected, onPick, disabled, style }: {
  roles: { id: RoleId; name: string }[]
  selected: string | null
  onPick: (id: RoleId) => void
  disabled?: boolean
  style?: CSSProperties
}) {
  const nt = useNightType()
  const { lamp } = useGameTheme()
  const groups = TYPE_ORDER.map(t => ({ t, roles: roles.filter(r => ROLES[r.id]?.type === t) })).filter(g => g.roles.length)
  return (
    <div data-part="picker" style={{ overflowY: 'auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 4, ...style }}>
      {groups.map(g => (
        <div key={g.t} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {groups.length > 1 && <SectionLabel>{TYPE_LABEL[g.t]}</SectionLabel>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: 8 }}>
            {g.roles.map(r => {
              const on = selected === r.id
              return (
                <button key={r.id} type="button" className="pg-focus" aria-pressed={on} disabled={disabled} onClick={() => onPick(r.id)}
                  style={{
                    minHeight: 92, borderRadius: 10, padding: '8px 4px 6px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                    background: on ? C.bone : nt.ct ? CLOCKTOWER.raised : lamp.nightRaised,
                    boxShadow: on ? `0 0 0 2px ${C.chalk}` : `inset 0 0 0 1px ${chalkA(0.1)}`,
                    color: on ? C.ink : C.chalk, touchAction: 'manipulation',
                  }}>
                  <Medallion roleId={r.id} size={44} surface={on ? 'bone' : nt.dark} />
                  <span style={{ ...T.small, fontWeight: 600, lineHeight: '16px', textAlign: 'center', hyphens: 'auto' }}>{r.name}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

/** Prey's "a player and an option": the options as two 44 px chips under the plan. */
function OptionChips({ options, selected, onPick, disabled }: { options: { id: string; label: string }[]; selected: string | null; onPick: (id: string) => void; disabled?: boolean }) {
  const { lamp } = useGameTheme()
  return (
    <div role="radiogroup" aria-label="Choose one" data-part="options" style={{ display: 'flex', gap: 8, flex: 'none' }}>
      {options.map(o => {
        const on = selected === o.id
        return (
          <button key={o.id} type="button" role="radio" aria-checked={on} className="pg-focus" disabled={disabled} onClick={() => onPick(o.id)}
            style={{ flex: 1, minHeight: 44, borderRadius: 999, padding: '0 12px', ...T.label, fontWeight: 600,
              background: on ? C.chalk : lamp.nightRaised, color: on ? C.ink : C.chalk, border: `1px solid ${on ? C.chalk : chalkA(0.18)}` }}>
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

// ── Choosing ─────────────────────────────────────────────────────────────────

// The tray button and the card's verb name the action: "Poison Dela". Roles not listed use "Choose".
export const ROLE_VERBS: Partial<Record<string, string>> = {
  poisoner: 'Poison', imp: 'Kill', monk: 'Protect', butler: 'Serve', fortuneTeller: 'Check', ravenkeeper: 'Learn',
  sailor: 'Drink with', chambermaid: 'Watch', exorcist: 'Exorcise', innkeeper: 'Protect', gambler: 'Guess', soothsayer: 'Guess',
  courtier: 'Drug', professor: 'Revive', godfather: 'Kill', devilsAdvocate: 'Protect', assassin: 'Kill',
  zombuul: 'Kill', pukka: 'Poison', shabaloth: 'Kill', po: 'Kill', lunatic: 'Attack', moonchild: 'Curse',
}

/**
 * A night (or dawn) choice. Header (medallion, role in Cinzel, prompt), an optional band (your team, the Lunatic),
 * the seating plan (or the character tiles), the pool with your seat and the choice card, and the tray.
 * Selection rules are the old NightAction's: two/three-target picks toggle, and a full set replaces the oldest pick.
 */
export function NightChoice({
  gs, myPlayerId, roleId, info, selectable, onSubmit, submitted, timedOut, heading, band, tray, dyingIds, initial,
}: {
  gs: GameState
  myPlayerId: string
  roleId: RoleId
  info: NightInfoPayload
  selectable: string[]
  onSubmit: (t1: string, t2?: string, t3?: string) => void
  submitted?: boolean
  timedOut?: boolean
  /** Replaces the role name in the header (e.g. "You died tonight, Ravenkeeper"). */
  heading?: string
  /** Face-up cards above the plan: your team (first night), the Lunatic's choice. */
  band?: ReactNode
  /** Extra tray content under the button (e.g. the host's Start the day). */
  tray?: ReactNode
  /** dawn prompts: tokens that turn face down (#6) */
  dyingIds?: string[]
  /** your sent choice (gs.nightChoices[me]), so a reload after sending still shows the sealed card with its name */
  initial?: { t1: string | null; t2: string | null; t3?: string | null }
}) {
  const withChip = info.kind === 'chooseRole' || info.kind === 'chooseTargetAndRole' || info.kind === 'chooseTargetAndOption'
  const [picks, setPicks] = useState<string[]>(() => !initial ? []
    : info.kind === 'chooseRole' ? [] : withChip ? [initial.t1].filter(Boolean) as string[]
    : [initial.t1, initial.t2, initial.t3].filter(Boolean) as string[])
  const [choice, setChoice] = useState<string | null>(() => !initial ? null : info.kind === 'chooseRole' ? initial.t1 : withChip ? initial.t2 : null)
  const [sheet, setSheet] = useState(false)
  const locked = !!submitted || !!timedOut

  const need = info.kind === 'chooseTwoTargets' ? 2 : info.kind === 'chooseThreeTargets' ? 3 : info.kind === 'chooseRole' ? 0 : 1
  const roleChoice = info.kind === 'chooseRole' || info.kind === 'chooseTargetAndRole'
  const needsChip = roleChoice || info.kind === 'chooseTargetAndOption'
  const chips = info.kind === 'chooseTargetAndOption' ? info.options.map(o => ({ id: o.id, label: o.label }))
    : roleChoice ? info.roles.map(r => ({ id: r.id as string, label: r.name })) : []
  const demon = ROLES[roleId]?.type === 'demon'

  function toggle(id: string) {
    if (locked) return
    setPicks(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : need === 1 ? [id] : prev.length < need ? [...prev, id] : [...prev.slice(1), id]
      // The Gambler: picking the player opens the character sheet
      if (info.kind === 'chooseTargetAndRole' && next.length === 1 && !choice) setSheet(true)
      return next
    })
  }

  const names = picks.map(id => gs.players[id]?.name ?? '?')
  const chipLabel = chips.find(c => c.id === choice)?.label
  const ready = picks.length === need && (!needsChip || !!choice)
  const verb = ROLE_VERBS[roleId] ?? 'Choose'
  const label = !ready
    ? (info.kind === 'chooseTargetAndRole' && picks.length === 1 ? `Guess ${names[0]}’s character`
      : need === 0 ? 'Choose one' : need === 1 ? 'Choose a player' : `Choose ${need} players`)
    : info.kind === 'chooseRole' ? `Choose ${chipLabel}`
    : needsChip ? `${verb} ${names[0]}: ${chipLabel}`
    : `${verb} ${listNames(names)}`

  function press() {
    if (info.kind === 'chooseTargetAndRole' && picks.length === 1 && !choice) { setSheet(true); return }
    if (!ready) return
    if (info.kind === 'chooseRole') onSubmit(choice!)
    else if (needsChip) onSubmit(picks[0], choice!)
    else onSubmit(picks[0], picks[1], picks[2])
  }

  const prompt = 'prompt' in info ? info.prompt : ''
  const hint = roleId === 'imp' && picks.includes(myPlayerId) && !locked
    ? 'Choosing yourself kills you. A Minion becomes the Imp.'
    : need > 1 && !locked
      ? (picks.length === 0 ? `Tap ${need} players.` : picks.length < need ? `Tap ${need - picks.length} more.` : null)
      : null

  // What the choice card holds
  const slots: ChoiceSlot[] = info.kind === 'chooseRole'
    ? [{ value: chipLabel ?? null, empty: 'Tap a character', roleId: (choice as RoleId) ?? undefined }]
    : [
      ...Array.from({ length: need }, (_, i) => ({ value: names[i] ?? null, empty: need === 1 ? `Tap a player to ${verb.toLowerCase()}` : 'Tap a player' })),
      ...(info.kind === 'chooseTargetAndRole' ? [{ value: chipLabel ?? null, empty: 'Their character', roleId: (choice as RoleId) ?? undefined }] : []),
      ...(info.kind === 'chooseTargetAndOption' ? [{ value: chipLabel ?? null, empty: 'Mint or audit' }] : []),
    ]
  const sealedText = ready ? label : undefined

  return (
    <>
      <NightHeader roleId={roleId} title={heading} prompt={prompt} hint={hint} />
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '0 16px' }}>
        {band && <div data-part="band" style={{ flex: 'none', marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>{band}</div>}
        {info.kind === 'chooseRole' ? (
          <RolePicker roles={info.roles} selected={choice} onPick={id => !locked && setChoice(id)} disabled={locked} style={{ flex: 1, marginTop: 12 }} />
        ) : (
          <>
            <div style={{ flex: '1 1 0', minHeight: 8 }} />
            <SectionLabel style={{ textAlign: 'center', marginBottom: 2 }}><span data-part="caption">Clockwise from your left</span></SectionLabel>
            <TownPlan gs={gs} myPlayerId={myPlayerId} selectable={locked ? [] : selectable} selected={picks} onToggle={toggle} demonMark={demon} dyingIds={dyingIds} />
            {info.kind === 'chooseTargetAndOption' && (
              <OptionChips options={info.options} selected={choice} onPick={id => !locked && setChoice(id)} disabled={locked} />
            )}
            <div style={{ flex: '1 1 0', minHeight: 8 }} />
          </>
        )}
        <NightPool gs={gs} myPlayerId={myPlayerId}
          self={need > 0 && (selectable.includes(myPlayerId) || picks.includes(myPlayerId)) ? { picked: picks.includes(myPlayerId), onToggle: locked ? undefined : () => toggle(myPlayerId), demon } : undefined}
          card={(w, h) => (
          <ChoiceCard verb={verb} slots={slots} sealed={!!submitted} sealedText={sealedText} timedOut={timedOut && !submitted} evil={demon} width={w} height={h} />
        )} />
        <div style={{ height: 10, flex: 'none' }} />
      </div>
      <ActionTray yourTurn={!locked}>
        {submitted
          ? <div className="pg-tray-lock"><WaitingTray names={[]} label="Choice made. Waiting for dawn." /></div>
          : timedOut
            ? <WaitingTray names={[]} label="Time ran out before you chose." />
            : <PrimaryButton key={label} label={label} onClick={press} disabled={!ready && !(info.kind === 'chooseTargetAndRole' && picks.length === 1)} tut="submit-choice" />}
        {tray}
      </ActionTray>
      {sheet && info.kind === 'chooseTargetAndRole' && (
        <Sheet title={names[0] ? `${names[0]}’s character` : 'Their character'} onClose={() => setSheet(false)}>
          <RolePicker roles={info.roles} selected={choice} onPick={id => { setChoice(id); setSheet(false) }} />
        </Sheet>
      )}
    </>
  )
}

// ── Nights with no choice ────────────────────────────────────────────────────

/**
 * A night where you hold information but have nothing to choose (the Spy, the evil team on the first night, a
 * Demon who doesn't wake): header, then the cards filling the space (they scroll inside themselves if long),
 * then your seat in the pool.
 */
export function NightSpread({ gs, myPlayerId, roleId, title, prompt, children, seatInCards }: {
  gs: GameState
  myPlayerId: string
  roleId: RoleId
  title?: string
  prompt?: string
  children: ReactNode
  /** The cards already show your seat (the grimoire's "You" row): no pool, the cards get the room. */
  seatInCards?: boolean
}) {
  const nt = useNightType()
  const nightNumber = gs.dayNumber + 1
  return (
    <>
      <NightHeader roleId={roleId} title={title} prompt={prompt} />
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '0 16px' }}>
        <div className="pg-night-cards" data-part="cards" style={{ flex: '1 1 auto', minHeight: 0, marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>{children}</div>
        <div style={{ flex: '0 0 12px' }} />
        {!seatInCards && <NightPool gs={gs} myPlayerId={myPlayerId} basis={88} card={() => (
          <div aria-hidden style={{ ...DISPLAY.cinzel, fontWeight: 600, fontSize: 24, lineHeight: '32px', color: nt.ct ? 'rgba(194,163,94,.45)' : chalkA(0.35) }}>Night {nightNumber}</div>
        )} />}
        <div style={{ height: 10, flex: 'none' }} />
      </div>
      <ActionTray><WaitingTray names={[]} label="Waiting for dawn" /></ActionTray>
    </>
  )
}

/**
 * #3, the quiet night: no plan, no cards. "Night n" watermark, a face-down card in a pool that narrows to a
 * sliver, and the two lines in Cinzel and Recursive. Your seat is the card.
 */
export function QuietNight({ nightNumber }: { nightNumber: number }) {
  const { lamp, cardBack } = useGameTheme()
  const nt = useNightType()
  return (
    <div data-part="quiet" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, padding: '0 24px', textAlign: 'center' }}>
      <div style={{ ...DISPLAY.cinzel, fontWeight: 600, fontSize: 24, lineHeight: '32px', color: nt.ct ? 'rgba(194,163,94,.45)' : chalkA(0.35) }}>Night {nightNumber}</div>
      <div style={{ position: 'relative', width: 200, height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <LampPool night width={200} height={120} className="pg-quiet-sliver" />
        <span aria-hidden style={{ position: 'relative', width: 72, height: 100 }}>
          <span className="pg-quiet-card-away" style={{ position: 'absolute', inset: 0, borderRadius: 8, background: C.bone, boxShadow: `0 2px 0 ${C.boneEdge}` }} />
          <span className="pg-quiet-card-back" style={{ position: 'absolute', inset: 0 }}>
            <PrintedCardBack id={cardBack} lamp={lamp} width={72} height={100} style={{ display: 'block', borderRadius: 8, boxShadow: `0 2px 0 ${C.boneEdge}` }} />
          </span>
        </span>
      </div>
      <div className="pg-quiet-line" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ ...nt.title, fontSize: 24, lineHeight: '30px' }}>Nothing to do tonight</div>
        <div style={{ ...T.body, fontSize: 15, lineHeight: '22px', color: chalkA(0.85) }}>Keep your eyes down until dawn.</div>
      </div>
    </div>
  )
}
