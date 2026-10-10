import type { CSSProperties } from 'react'
import { C, T, chalkA, CLOCKTOWER, YOU_PLATE, youPlateTop, youRing } from '../tokens'
import { Icon } from '../icons'
import { useGameTheme, useTable } from '../theme'
import { PrintedCardBack } from './PrintedCardBack'
import { Medallion } from './Medallion'
import type { RoleId } from '../../types/game'
import { ROLES } from '../../data/roles'
import type { TeamId } from '../games'
import { useIsAway, AWAY_OPACITY } from '../roomCodeContext'

const TEAM_COLOR: Record<TeamId, string> = { red: C.teamRed, blue: C.teamBlue, green: C.teamGreen, grey: C.teamGrey }

export interface TokenProps {
  name: string
  initials: string
  size?: 44 | 36 | 32 | 22
  /** The colour directly behind the token (for the "you" ring's gap). Default: the table. */
  behind?: string
  /** Clocktower: your private guess at their role; its medallion replaces the initials */
  guess?: RoleId
  /** Name label under the token (default: on at 44, off smaller). */
  showName?: boolean
  you?: boolean
  nominated?: boolean
  voted?: boolean
  dead?: boolean
  ghostVote?: boolean
  selected?: boolean
  /** Clocktower: an evil teammate of yours (only ever set on an evil player's own phone) */
  evilMate?: 'demon' | 'minion'
  team?: TeamId
  onClick?: () => void
  disabled?: boolean
  ariaLabel?: string
  className?: string
  style?: CSSProperties
  /** Night seating plan (round 6): a narrower name label than the default 64 / 56. */
  labelWidth?: number
  /** Round 8: the name label's colour on a surface that isn't the table (default Chalk; "You" keeps lamp.you). */
  labelColor?: string
}

/**
 * Player token. States stack, and each has a shape as well as a colour:
 * you (double Highlighter ring + "You"), nominated (accent ring + hand badge),
 * voted (check badge), dead (face-down card-back pattern + shroud notch),
 * ghost vote (dot), selected (Chalk fill), team (flag: circle for green/red, square for blue/grey).
 * During a game a player whose phone is away is dimmed and read out as "away" (AwayContext, by name).
 */
export function Token({
  name, initials, size = 44, showName, you, nominated, voted, dead, ghostVote, selected, evilMate, team,
  onClick, disabled, ariaLabel, className, style, behind, labelWidth, guess, labelColor,
}: TokenProps) {
  const { lamp, cardBack, lightsDown } = useGameTheme()
  const table = useTable()
  const away = useIsAway()(name)
  const withName = showName ?? size >= 36
  const big = size >= 32

  const border = nominated
    ? `3px solid ${lamp.accent}`
    : evilMate ? `2.5px solid ${C.evil}`
    : you ? `1.5px solid ${lamp.you}`
    : dead ? `1.5px solid ${chalkA(0.2)}`
    : `1.5px solid ${chalkA(0.38)}`

  // Clocktower (CV3): wooden discs in CLOCKTOWER.wood with a grain highlight, darker at night
  const ct = lamp.display === 'cinzel'
  const woodEdge = ct ? CLOCKTOWER.woodEdge : lamp.wood
  const ringBehind = behind ?? table
  const edge = `0 2px 0 ${woodEdge}`
  const ring = you
    ? youRing(lamp, ringBehind, woodEdge)
    : selected ? `0 0 0 2px ${ringBehind}, 0 0 0 4.5px ${C.chalk}, ${edge}` : edge

  const face = ct ? `${CLOCKTOWER.woodGrain}, ${lightsDown ? CLOCKTOWER.woodNight : CLOCKTOWER.wood}` : lamp.raised
  const background = selected ? C.chalk : dead ? lamp.deep : face

  const circle = (
    <div
      style={{
        position: 'relative', width: size, height: size, borderRadius: '50%',
        background, border, boxShadow: ring, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        ...T.label, fontWeight: 650, fontSize: Math.max(9, Math.round(size * 0.34)), lineHeight: 1,
        color: selected ? C.ink : C.chalk,
        flex: 'none',
      }}
    >
      {dead && (
        <PrintedCardBack id={cardBack} lamp={lamp} width={size - 3} height={size - 3} variant="token"
          style={{ position: 'absolute', inset: 0, display: 'block' }} />
      )}
      {!dead && (guess && !selected
        ? <Medallion roleId={guess} size={Math.max(16, size - 10)} surface={lamp.display === 'cinzel' ? (lightsDown ? 'night' : 'day') : 'prey'} />
        : initials)}
      {dead && big && (
        <span style={{ position: 'absolute', top: -7, left: '50%', transform: 'translateX(-50%)', display: 'flex' }}>
          <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden>
            <path d="M1 1h16v6l-8 6-8-6z" fill={C.chalk} opacity=".85" />
            <path d="M5 5l8 0" stroke={C.ink} strokeWidth="1.4" />
          </svg>
        </span>
      )}
      {nominated && big && (
        // #8: the hand badge pops on when the nomination lands
        <span className="pg-nominate-badge" style={{
          position: 'absolute', top: -8, right: -8, width: 20, height: 20, borderRadius: '50%',
          background: lamp.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.ink,
        }}>
          <Icon name="hand" size={14} strokeWidth={2} />
        </span>
      )}
      {voted && big && (
        // #9: each voter's check lands as their vote arrives
        <span className="pg-vote-check" style={{
          position: 'absolute', top: -6, right: nominated ? 'auto' : -6, left: nominated ? -6 : 'auto',
          width: 20, height: 20, borderRadius: '50%', background: C.chalk, border: `2px solid ${table}`,
          boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.ink,
        }}>
          <Icon name="check" size={12} strokeWidth={3} />
        </span>
      )}
      {ghostVote && big && (
        <span style={{
          position: 'absolute', bottom: -3, right: -3, width: 12, height: 12, borderRadius: '50%',
          background: chalkA(0.9), border: `2px solid ${table}`, boxSizing: 'border-box',
        }} />
      )}
      {evilMate && big && (
        <span aria-hidden style={{
          position: 'absolute', bottom: -5, left: -5, width: 16, height: 16, borderRadius: 8,
          background: C.evil, border: `2px solid ${table}`, boxSizing: 'border-box', color: '#fff',
          fontSize: 9, fontWeight: 700, lineHeight: '12px', textAlign: 'center',
        }}>{evilMate === 'demon' ? 'D' : 'M'}</span>
      )}
      {team && big && (
        <span style={{
          position: 'absolute', bottom: -4, left: '50%', transform: 'translateX(-50%)', width: 14, height: 14,
          borderRadius: team === 'green' || team === 'red' ? '50%' : 3,
          background: TEAM_COLOR[team], border: `2px solid ${table}`, boxSizing: 'border-box',
        }} />
      )}
    </div>
  )

  const labelText = you ? 'You' : name
  const plate = you && withName && lamp.youRing === 'double'
  const content = (
    <>
      {circle}
      {plate && (
        <span aria-hidden style={{ ...YOU_PLATE, position: 'static', background: lamp.you, color: lamp.onYou, marginTop: youPlateTop(size) - size - (size >= 44 ? 6 : 4), fontFamily: T.token.fontFamily }}>You</span>
      )}
      {withName && !plate && (
        <span style={{
          ...T.token, maxWidth: labelWidth ?? (size >= 44 ? 64 : 56), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          color: you ? lamp.you : dead ? chalkA(0.5) : labelColor ?? C.chalk,
        }}>
          {labelText}
        </span>
      )}
    </>
  )

  const wrapStyle: CSSProperties = {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size >= 44 ? 6 : 4,
    width: withName ? (labelWidth ?? (size >= 44 ? 64 : 56)) : size, background: 'transparent', padding: 0, touchAction: 'manipulation',
    ...(away ? { opacity: AWAY_OPACITY } : {}),
    ...style,
  }

  const states = [you && 'you', away && 'away', dead && 'dead', nominated && 'nominated', voted && 'voted', ghostVote && 'ghost vote left', selected && 'selected', evilMate && `your evil teammate, ${evilMate === 'demon' ? 'the Demon' : 'a Minion'}`].filter(Boolean).join(', ')
  const a11y = ariaLabel ?? `${name}${states ? `, ${states}` : ''}${guess ? `, you think ${ROLES[guess]?.name ?? guess}` : ''}`

  if (onClick) {
    return (
      <button type="button" className={`pg-focus ${className ?? ''}`} onClick={onClick} disabled={disabled} aria-label={a11y} aria-pressed={selected} style={{ ...wrapStyle, borderRadius: 12 }}>
        {content}
      </button>
    )
  }
  return <div className={className} aria-label={a11y} role="img" style={wrapStyle}>{content}</div>
}

/** Empty lobby seat: dashed circle labelled "Open". Round 8: the label at Chalk .55 (≥ 4.5 on every table; was .35). */
export function OpenSeat({ size = 44 }: { size?: 44 | 32 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, width: 64 }} aria-label="Open seat" role="img">
      <div style={{ width: size, height: size, borderRadius: '50%', border: `1.5px dashed ${chalkA(0.28)}`, boxSizing: 'border-box' }} />
      <span style={{ ...T.token, color: chalkA(0.55) }}>Open</span>
    </div>
  )
}
