// Night and dawn, round 6 (final_A/night/HANDOFF_NIGHT.md): everything a player learns at night is shown
// face up on a Bone card, readable at a glance. Nothing is held, tapped or covered.
import type { CSSProperties, ReactNode } from 'react'
import type { NightInfoPayload, RoleId } from '../../types/game'
import { ROLES } from '../../data/roles'
import { C, T, inkA, chalkA, CLOCKTOWER, CINZEL_T, DISPLAY, CARD_EDGE, CARD_SHADOW } from '../../design/tokens'
import { Medallion, MedallionFrame, PrintedCardBack } from '../../design/components'
import { useGameTheme } from '../../design/theme'

// ── Lookups ──────────────────────────────────────────────────────────────────

const BY_NAME: Record<string, RoleId> = Object.fromEntries(
  Object.values(ROLES).map(r => [r.name.toLowerCase(), r.id]),
) as Record<string, RoleId>

/** Night payloads carry role NAMES ("Imp", "Fortune Teller"). This finds the id for the medallion.
 *  Unknown names ("Townsfolk", "" for the Lunatic's fake Minions) return undefined: draw no medallion. */
export function roleIdByName(name: string | undefined): RoleId | undefined {
  if (!name) return undefined
  return BY_NAME[name.replace(/^the /i, '').trim().toLowerCase()]
}

export const listNames = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

// ── Type on Bone ─────────────────────────────────────────────────────────────
// Clocktower: Cinzel for the headline fact (never under 16). Prey (plain lamp): Bodoni, as A.

export function useNightType() {
  const { lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  const bodoni = DISPLAY.bodoni
  return {
    ct,
    /** the one fact on a card: "Chef", "Yes", "Kai" */
    fact: ct ? { ...DISPLAY.cinzel, fontWeight: 700, fontSize: 22, lineHeight: '28px' } as CSSProperties
             : { ...bodoni, fontWeight: 700, fontSize: 24, lineHeight: '28px' } as CSSProperties,
    /** a number or Yes / No */
    big: ct ? CINZEL_T.title as CSSProperties : { ...bodoni, fontWeight: 700, fontSize: 36, lineHeight: '40px' } as CSSProperties,
    /** a player's name on a card, the choice card's name */
    name: ct ? { ...DISPLAY.cinzel, fontWeight: 700, fontSize: 20, lineHeight: '26px' } as CSSProperties
             : { ...bodoni, fontWeight: 700, fontSize: 22, lineHeight: '26px' } as CSSProperties,
    /** the role line in the night header ("Monk"), on the sky */
    title: ct ? { ...DISPLAY.cinzel, fontWeight: 700, fontSize: 20, lineHeight: '26px', color: CLOCKTOWER.brass } as CSSProperties
              : { ...bodoni, fontWeight: 700, fontSize: 22, lineHeight: '26px', color: C.chalk } as CSSProperties,
    /** medallion surface on a Bone card */
    bone: 'bone' as const,
    /** medallion surface on the night sky / raised */
    dark: (ct ? 'night' : 'prey') as 'night' | 'prey',
  }
}

const label: CSSProperties = { ...T.small, fontWeight: 560, color: inkA(0.7), margin: 0 }
const line: CSSProperties = { ...T.label, fontSize: 15, lineHeight: '20px', fontWeight: 600, color: C.ink, margin: 0 }
const detail: CSSProperties = { ...T.small, fontSize: 14, lineHeight: '20px', color: inkA(0.85), margin: 0 }

// ── Surfaces ─────────────────────────────────────────────────────────────────

/** A face-up card. Clocktower: Bone with the brass frame line (brassOnBone, 1 px, 4 px in). Prey: Bone with a hairline. */
export function BoneCard({ children, evil, style, className, pad = '12px 14px' }: {
  children: ReactNode
  /** The Demon's own card: the frame line is evilOnBone. */
  evil?: boolean
  style?: CSSProperties
  className?: string
  pad?: string | number
}) {
  const { lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  const frame = ct
    ? `inset 0 0 0 4px ${C.bone}, inset 0 0 0 5px ${evil ? C.evilOnBone : CLOCKTOWER.brassOnBone}`
    : `inset 0 0 0 1px ${evil ? C.evilOnBone : inkA(0.14)}`
  return (
    <div className={className} style={{
      background: C.bone, color: C.ink, borderRadius: 12, padding: pad, boxSizing: 'border-box',
      boxShadow: `${frame}, ${CARD_EDGE}, ${CARD_SHADOW}`, ...style,
    }}>
      {children}
    </div>
  )
}

/** A small label on the sky above a card: "What you learned tonight", "Your team". Smoke, Recursive 13/18 600. */
export function SectionLabel({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ ...T.small, fontWeight: 600, color: C.smoke, ...style }}>{children}</div>
}

function Med({ name, id, size, surface = 'bone', evil }: { name?: string; id?: RoleId; size: number; surface?: 'bone' | 'night' | 'prey' | 'day'; evil?: boolean }) {
  const roleId = id ?? roleIdByName(name)
  if (!roleId) return null
  return <span style={{ display: 'flex', flex: 'none' }}><Medallion roleId={roleId} size={size} surface={surface} alignment={evil ? 'evil' : undefined} /></span>
}

/**
 * The evil team learns who each other are, not which character: a teammate with no role named gets the
 * frame for their type (Minion shield, Demon horned shield) in evil red, with their initial.
 */
function TypeFrame({ type, who, size }: { type: 'minion' | 'demon'; who: string; size: number }) {
  const { lamp } = useGameTheme()
  return (
    <span style={{ display: 'flex', flex: 'none' }}>
      <MedallionFrame type={type} script={lamp.display === 'cinzel' ? 'troubleBrewing' : 'prey'} alignment="evil"
        size={size} surface="bone" initial={who.replace(/^the /i, '').charAt(0).toUpperCase()} />
    </span>
  )
}

/** One role as a chip on Bone: 24 px medallion + name. `type` draws the type frame when no role is named. */
function RoleChip({ name, who, type }: { name: string; who?: string; type?: 'minion' | 'demon' }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 28 }}>
      {roleIdByName(name) || !type || !who ? <Med name={name} size={24} /> : <TypeFrame type={type} who={who} size={24} />}
      <span style={{ ...T.label, color: C.ink, fontWeight: 600 }}>{who ? <>{who} <span style={{ fontWeight: 480, color: inkA(0.75) }}>{name}</span></> : name}</span>
    </span>
  )
}

// ── What you learned tonight ─────────────────────────────────────────────────

/**
 * Every passive NightInfoPayload as a face-up Bone card: medallion on the left (the role the fact is about,
 * or your own role), a small label, then the headline fact in Cinzel. Replaces NightInfoContent in HoldToReveal.
 * `roleId` = your role (displayRole), for cards whose fact isn't about a role (count, yes/no, results).
 */
export function InfoCard({ info, roleId, className, style }: { info: NightInfoPayload; roleId?: RoleId; className?: string; style?: CSSProperties }) {
  const nt = useNightType()
  const me = roleId
  const row = (med: ReactNode, body: ReactNode) => (
    <BoneCard className={className} style={style}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        {med}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>{body}</div>
      </div>
    </BoneCard>
  )
  switch (info.kind) {
    case 'twoPlayer':
      return row(<Med name={info.roleName} id={roleIdByName(info.roleName) ?? me} size={44} />, <>
        <p style={label}>One of these players is the</p>
        <p style={{ ...nt.fact, margin: 0 }}>{info.roleName}</p>
        <p style={{ ...line, marginTop: 4 }}>{info.player1Name} or {info.player2Name}</p>
        {info.note && <p style={{ ...detail, marginTop: 2 }}>{info.note}</p>}
      </>)
    case 'count':
      return row(<Med id={me} size={44} />, <>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ ...nt.big, color: C.ink }}>{info.count}</span>
          {info.label && <span style={{ ...line, flex: 1 }}>{info.label}</span>}
        </div>
        {info.names && <p style={detail}>You chose {listNames(info.names)}.</p>}
      </>)
    case 'yesno':
      return row(<Med id={me} size={44} />, <>
        <p style={label}>{info.question}</p>
        <p style={{ ...nt.big, color: C.ink, margin: 0 }}>{info.answer ? 'Yes' : 'No'}</p>
      </>)
    case 'undertaker':
      return row(<Med name={info.roleName} size={44} />, <>
        <p style={label}>{info.executedName}, executed yesterday, was the</p>
        <p style={{ ...nt.fact, margin: 0 }}>{info.roleName}</p>
      </>)
    case 'ravenkeeper':
      return row(<Med name={info.roleName} size={44} />, <>
        <p style={label}>{info.targetName} is the</p>
        <p style={{ ...nt.fact, margin: 0 }}>{info.roleName}</p>
      </>)
    case 'roleList':
      return (
        <BoneCard className={className} style={style}>
          <p style={{ ...label, marginBottom: 6 }}>{info.title}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px' }}>
            {info.roles.map(r => <RoleChip key={r} name={r} />)}
          </div>
        </BoneCard>
      )
    case 'noOutsiders':
      return row(<Med id={me} size={44} />, <p style={{ ...nt.fact, fontSize: 20, lineHeight: '26px', margin: 0 }}>There are no Outsiders in play.</p>)
    case 'becameDemon':
      return row(<Med id="imp" size={44} evil />, <>
        <p style={{ ...nt.fact, margin: 0 }}>You’re now the Imp</p>
        <p style={{ ...detail, marginTop: 2 }}>{info.note}</p>
      </>)
    case 'activeResult':
      return row(<Med id={me} size={44} />, <>
        <p style={{ ...nt.fact, fontSize: 20, lineHeight: '26px', margin: 0 }}>{info.headline}</p>
        {info.detail && <p style={{ ...detail, marginTop: 2 }}>{info.detail}</p>}
      </>)
    case 'evilReveal':
      return <TeamCard info={info} className={className} style={style} />
    case 'grimoire':
      return <Grimoire entries={info.entries} className={className} style={style} />
    default:
      return null
  }
}

/** Kept for any caller still importing the old name. */
export const NightInfoContent = InfoCard

// ── Your team (evilReveal) ───────────────────────────────────────────────────

type EvilReveal = Extract<NightInfoPayload, { kind: 'evilReveal' }>

/**
 * The evil team, face up. `compact`: one Bone card, two rows (night band above the seating plan, dawn).
 * `full`: the spread for an evil player with nothing else to do tonight (Minions and Demon on 44 px
 * medallions, the Demon's three bluffs as tiles).
 */
export function TeamCard({ info, full, className, style }: { info: EvilReveal; full?: boolean; className?: string; style?: CSSProperties }) {
  const nt = useNightType()
  const minions = info.minionEntries ?? []
  if (full) {
    const person = (name: string, role: string, key: string, type: 'minion' | 'demon') => (
      <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 52 }}>
        {roleIdByName(role) ? <Med name={role} size={44} /> : <TypeFrame type={type} who={name} size={44} />}
        <div style={{ minWidth: 0 }}>
          <div style={{ ...nt.name, color: C.ink }}>{name}</div>
          {role && <div style={detail}>{role}</div>}
        </div>
      </div>
    )
    return (
      <BoneCard className={className} style={style} pad="14px 16px 16px" evil={info.iAmDemon}>
        {info.iAmDemon ? (
          <>
            <p style={label}>{minions.length === 1 ? 'Your Minion' : 'Your Minions'}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, margin: '6px 0 14px' }}>
              {minions.length ? minions.map((m, i) => person(m.name, m.role, `m${i}`, 'minion')) : <p style={line}>You have no Minions.</p>}
            </div>
            <p style={label}>Roles you can bluff as</p>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, info.bluffs.length)}, minmax(0, 1fr))`, gap: 8, marginTop: 8 }}>
              {info.bluffs.map(b => (
                <div key={b} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center' }}>
                  <Med name={b} size={44} />
                  <span style={{ ...T.small, fontWeight: 600, color: C.ink, hyphens: 'auto' }}>{b}</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <p style={label}>Your Demon</p>
            <div style={{ margin: '6px 0 12px' }}>{person(info.demonName, info.demonRole, 'd', 'demon')}</div>
            {minions.length > 0 && <>
              <p style={label}>{minions.length === 1 ? 'Your fellow Minion' : 'Your fellow Minions'}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                {minions.map((m, i) => person(m.name, m.role, `m${i}`, 'minion'))}
              </div>
            </>}
          </>
        )}
      </BoneCard>
    )
  }
  // compact: two labelled rows of chips
  const rowStyle: CSSProperties = { display: 'flex', alignItems: 'center', gap: '2px 12px', flexWrap: 'wrap' }
  const head: CSSProperties = { ...label, width: 72, flex: 'none' }
  return (
    <BoneCard className={className} style={style} pad="8px 12px" evil={info.iAmDemon}>
      {info.iAmDemon ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={rowStyle}><span style={head}>{minions.length === 1 ? 'Minion' : 'Minions'}</span>
            {minions.length ? minions.map((m, i) => <RoleChip key={i} name={m.role} who={m.name} type="minion" />) : <span style={line}>None</span>}</div>
          <div style={rowStyle}><span style={head}>Bluff as</span>{info.bluffs.map(b => <RoleChip key={b} name={b} />)}</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={rowStyle}><span style={head}>Demon</span><RoleChip name={info.demonRole} who={info.demonName} type="demon" /></div>
          {minions.length > 0 && (
            <div style={rowStyle}><span style={head}>{minions.length === 1 ? 'Minion' : 'Minions'}</span>
              {minions.map((m, i) => <RoleChip key={i} name={m.role} who={m.name} type="minion" />)}</div>
          )}
        </div>
      )}
    </BoneCard>
  )
}

// ── The Spy's grimoire ───────────────────────────────────────────────────────

type GrimoireEntry = Extract<NightInfoPayload, { kind: 'grimoire' }>['entries'][number]

/**
 * The whole grimoire on one Bone page, in seat order: medallion 24, name, role, and what's on them
 * (Dead / Poisoned / Protected, as words). 40 px rows; the page scrolls inside itself when it's taller
 * than its frame (5–15 rows). `youName` marks your own row with the gold "You" plate.
 */
export function Grimoire({ entries, youName, className, style }: { entries: GrimoireEntry[]; youName?: string; className?: string; style?: CSSProperties }) {
  const nt = useNightType()
  const { lamp } = useGameTheme()
  return (
    <BoneCard className={className} pad="0" style={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden', ...style }}>
      <div style={{ padding: '12px 14px 6px', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flex: 'none' }}>
        <span style={{ ...nt.fact, fontSize: 20, lineHeight: '26px' }}>The Grimoire</span>
        <span style={label}>{entries.length} players, in seat order</span>
      </div>
      <div role="list" style={{ overflowY: 'auto', minHeight: 0, padding: '0 14px 10px' }}>
        {entries.map((e, i) => (
          <div role="listitem" key={i} style={{
            display: 'flex', alignItems: 'center', gap: 10, height: 40,
            borderTop: i ? `1px solid ${inkA(0.12)}` : undefined,
          }}>
            <span style={{ opacity: e.alive ? 1 : 0.6, display: 'flex' }}><Med name={e.role} size={24} /></span>
            <span style={{ ...T.label, fontSize: 15, fontWeight: 600, color: e.alive ? C.ink : inkA(0.66), minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.name}</span>
            {youName === e.name && (
              <span style={{ flex: 'none', height: 16, padding: '0 7px', borderRadius: 999, background: lamp.you, color: lamp.onYou, fontSize: 12, lineHeight: '16px', fontWeight: 720 }}>You</span>
            )}
            <span style={{ ...T.small, color: inkA(e.alive ? 0.8 : 0.66), flex: 1, minWidth: 0, textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {e.role}
            </span>
            {(!e.alive || e.poisoned || e.protected) && (
              <span style={{ ...T.small, fontWeight: 650, flex: 'none', width: 70, textAlign: 'right', color: e.poisoned ? C.evilOnBone : C.ink }}>
                {!e.alive ? 'Dead' : e.poisoned ? 'Poisoned' : 'Protected'}
              </span>
            )}
            {e.alive && !e.poisoned && !e.protected && <span style={{ width: 70, flex: 'none' }} />}
          </div>
        ))}
      </div>
    </BoneCard>
  )
}

// ── Your choice ──────────────────────────────────────────────────────────────

export interface ChoiceSlot {
  /** what goes in the slot when it's filled: a player's name or a role/option label */
  value: string | null
  /** shown in an empty slot, e.g. "Tap a player" */
  empty: string
  /** medallion for a role slot */
  roleId?: RoleId
}

/**
 * The choice card in your pool. Empty: a dashed outline. Picking fills it: a Bone card with the verb
 * ("Protect") and the name in Cinzel (#4). Sending seals it: it turns face down to the game's printed
 * back (#4b); on the Demon's phone a red seal presses into the back (#5). Timed out: dashed, "No choice".
 */
export function ChoiceCard({ verb, slots, sealed, sealedText, timedOut, evil, width, height, className, style }: {
  verb: string
  slots: ChoiceSlot[]
  sealed?: boolean
  /** written on the Bone band across the sealed card: the choice, "Protect Dela" (nothing is hidden) */
  sealedText?: string
  timedOut?: boolean
  /** the Demon's phone: evil frame line, evil verb, red seal when sealed */
  evil?: boolean
  width: number
  height: number
  className?: string
  style?: CSSProperties
}) {
  const nt = useNightType()
  const { lamp, cardBack } = useGameTheme()
  const any = slots.some(s => s.value)
  const box: CSSProperties = { width, height, borderRadius: 12, boxSizing: 'border-box', flex: 'none', position: 'relative', ...style }

  if (sealed) {
    return (
      <div className={className} style={{ ...box, perspective: 400 }} aria-label={sealedText ? `Sealed: ${sealedText}` : 'Your choice is sealed'}>
        <PrintedCardBack key="back" className="pg-seal-in" id={cardBack} lamp={lamp} width={width} height={height}
          style={{ display: 'block', borderRadius: 12, boxShadow: `${CARD_EDGE}, ${CARD_SHADOW}` }} />
        {sealedText && (
          <span className="pg-seal-band" style={{
            position: 'absolute', left: 8, right: 8, top: '50%', height: 32, marginTop: -16, borderRadius: 6, background: C.bone,
            boxShadow: `inset 0 0 0 1px ${evil ? C.evilOnBone : CLOCKTOWER.brassOnBone}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: evil ? '0 34px 0 10px' : '0 10px', ...T.label, fontWeight: 650, color: C.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>{sealedText}</span>
        )}
        {evil && (
          <span className="pg-demon-seal" aria-hidden style={{
            position: 'absolute', right: 2, top: '50%', marginTop: -17, width: 34, height: 34, borderRadius: '50%',
            background: C.evil, boxShadow: `inset 0 0 0 3px ${C.evilOnBone}, inset 0 0 0 5px ${C.evil}, inset 0 0 0 6px ${C.evilOnBone}, 0 2px 0 ${C.evilOnBone}`,
          }} />
        )}
      </div>
    )
  }
  if (!any) {
    return (
      <div className={className} style={{
        ...box, border: `1.5px dashed ${chalkA(0.35)}`, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 2, padding: '0 12px', textAlign: 'center',
      }}>
        <span style={{ ...T.label, fontSize: 15, fontWeight: 600, color: timedOut ? C.smoke : chalkA(0.85) }}>
          {timedOut ? 'No choice made' : slots[0].empty}
        </span>
      </div>
    )
  }
  const one = slots.length === 1
  if (one) {
    const s = slots[0]
    return (
      <BoneCard className={className} evil={evil} pad="12px 16px" style={{ ...box, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>
        <span style={{ ...label, color: evil ? C.evilOnBone : inkA(0.7) }}>{verb}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 34 }}>
          {s.roleId && s.value && <Medallion roleId={s.roleId} size={24} surface="bone" />}
          {s.value
            ? <span key={s.value} className="pg-slot-fill" style={{ ...nt.name, fontSize: height >= 90 ? 26 : 22, lineHeight: height >= 90 ? '32px' : '28px', color: C.ink, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.value}</span>
            : <span style={{ ...T.label, color: inkA(0.7), borderBottom: `1.5px dashed ${inkA(0.3)}`, paddingBottom: 2 }}>{s.empty}</span>}
        </div>
      </BoneCard>
    )
  }
  // Two or three picks (and a player + character / option): the verb, then each pick as a line that wraps,
  // filled ones in Cinzel 18, empty ones as a dashed "Tap a player".
  return (
    <BoneCard className={className} evil={evil} pad="10px 14px" style={{ ...box, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4, overflow: 'hidden' }}>
      <span style={{ ...label, color: evil ? C.evilOnBone : inkA(0.7) }}>{verb}</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 10px' }}>
        {slots.map((s, i) => (
          <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 26 }}>
            {s.roleId && s.value && <Medallion roleId={s.roleId} size={24} surface="bone" />}
            {s.value
              ? <span key={s.value} className="pg-slot-fill" style={{ ...nt.name, fontSize: 18, lineHeight: '24px', color: C.ink, whiteSpace: 'nowrap' }}>{s.value}</span>
              : <span style={{ ...T.small, fontWeight: 560, color: inkA(0.7), borderBottom: `1.5px dashed ${inkA(0.3)}`, whiteSpace: 'nowrap' }}>{s.empty}</span>}
          </span>
        ))}
      </div>
    </BoneCard>
  )
}

// ── The Lunatic, live (the real Demon's phone) ───────────────────────────────

export function LunaticCard({ lunaticName, targets, style }: { lunaticName: string; targets: string[]; style?: CSSProperties }) {
  const nt = useNightType()
  return (
    <BoneCard pad="8px 12px" style={style}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Med id="lunatic" size={24} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={label}>{lunaticName}, the Lunatic, chose</p>
          <p style={{ ...nt.name, margin: 0, color: targets.length ? C.ink : inkA(0.7) }}>{targets.length ? listNames(targets) : 'No one yet'}</p>
        </div>
        <span aria-hidden style={{ width: 8, height: 8, borderRadius: '50%', background: C.evilOnBone, flex: 'none' }} />
      </div>
    </BoneCard>
  )
}
