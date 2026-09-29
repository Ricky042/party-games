// Dawn (round 6, final_A/night/HANDOFF_NIGHT.md): the lights come up on the news. Who died, in Cinzel in the pool,
// their tokens turning face down one by one (#6); then what you learned, face up, laid out to read at a glance (#6b).
import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { GameState } from '../../types/game'
import { C, T, chalkA, CLOCKTOWER, DISPLAY } from '../../design/tokens'
import { Token, LampPool } from '../../design/components'
import { initialsFor } from '../../design/utils'
import { SectionLabel, useNightType } from './NightCards'

/** The dawn skyline (120 × 28, brass 1.5). Decorative. */
export function Skyline({ color = CLOCKTOWER.brass }: { color?: string }) {
  return (
    <svg width="120" height="28" viewBox="0 0 120 28" fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" aria-hidden style={{ display: 'block', flex: 'none' }}>
      <path d="M2 27h116M8 27V17h10v10M18 27V12l6-5 6 5v15M30 27V19h12v8M42 27V6l5-5 5 5v21M52 27V15h14v12M66 27V10h8v17M74 27V18l7-5 7 5v9M88 27V14h10v13M98 27V20h14v7" />
    </svg>
  )
}

const list = (names: string[]) => names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

/** "No one died in the night." / "Sam and Iris died in the night." / "You died in the night." (unchanged copy) */
export function deathsLine(gs: GameState, myPlayerId: string, killedIds: string[]): string {
  if (killedIds.length === 0) return 'No one died in the night.'
  const mine = killedIds.includes(myPlayerId)
  const names = killedIds.filter(id => id !== myPlayerId).map(id => gs.players[id].name).concat(mine ? ['you'] : [])
  return `${list(names)} died in the night.`.replace(/^you died/, 'You died')
}

/** True when the viewport is at least `px` tall (375 × 667 phones get the shorter masthead). */
export function useTallScreen(px = 700): boolean {
  const q = `(min-height: ${px}px)`
  const [tall, setTall] = useState(() => typeof window === 'undefined' || !window.matchMedia ? true : window.matchMedia(q).matches)
  useEffect(() => {
    if (!window.matchMedia) return
    const m = window.matchMedia(q)
    const on = () => setTall(m.matches)
    on()
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [q])
  return tall
}

/** Delay before the first info card arrives: after the deaths have turned (1200 + n × 300) and 200 ms more. */
export const infoDelay = (deaths: number) => 1200 + deaths * 300 + 200

/**
 * The dawn masthead: skyline, the deaths in Cinzel 24/30 brass, then the dead as 44 px tokens turning face down
 * in order, then "You still have one ghost vote." if you're among them. Sits in the pool (the dawn pool opens
 * behind it, #6). `compact`: the one-line version above a dawn prompt (no tokens; they turn in the plan).
 */
export function DawnMasthead({ gs, myPlayerId, killedIds, compact }: { gs: GameState; myPlayerId: string; killedIds: string[]; compact?: boolean }) {
  const nt = useNightType()
  const line = deathsLine(gs, myPlayerId, killedIds)
  const order = (gs.seatOrder ?? Object.keys(gs.players)).filter(id => gs.players[id])
  const initials = initialsFor(order.map(id => gs.players[id].name))
  const ini = (id: string) => initials[order.indexOf(id)] ?? gs.players[id].name.charAt(0)
  const iDied = killedIds.includes(myPlayerId)
  const tall = useTallScreen()
  // The headline fact: Cinzel 22/28 Chalk (Prey: Bodoni 24/28). "Dawn" above it: Cinzel 36/44 brass, tall screens only.
  const headline: CSSProperties = nt.ct
    ? { ...DISPLAY.cinzel, fontWeight: 700, fontSize: compact ? 20 : 22, lineHeight: compact ? '26px' : '28px', color: compact ? CLOCKTOWER.brass : C.chalk }
    : { ...DISPLAY.bodoni, fontWeight: 700, fontSize: compact ? 22 : 24, lineHeight: compact ? '26px' : '28px', color: C.chalk }
  if (compact) {
    return (
      <div aria-live="polite" data-part="masthead" style={{ ...headline, textAlign: 'center', padding: '8px 16px 0', flex: 'none' }}>{line}</div>
    )
  }
  return (
    <div data-part="masthead" style={{ position: 'relative', flex: 'none', padding: tall ? '22px 16px 20px' : '16px 16px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
      <LampPool width={100} height={100} className="pg-dawn-open" style={{ width: 'calc(100% - 16px)', height: 'calc(100% - 12px)', top: 'calc(50% + 6px)' }} />
      <div className="pg-dawn-moment" style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
        <Skyline color={nt.ct ? CLOCKTOWER.brass : chalkA(0.6)} />
        {tall && <div style={nt.ct ? { ...DISPLAY.cinzel, fontWeight: 700, fontSize: 36, lineHeight: '44px', color: CLOCKTOWER.brass } : { ...DISPLAY.bodoni, fontWeight: 700, fontSize: 40, lineHeight: '44px', color: C.chalk }}>Dawn</div>}
      </div>
      <div aria-live="polite" style={{ ...headline, position: 'relative', maxWidth: 300 }}>{line}</div>
      {killedIds.length > 0 && (
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', gap: 12, marginTop: 4 }}>
          {killedIds.map((id, n) => {
            const p = gs.players[id]
            return (
              <div key={id} className="pg-death-in" style={{ '--pg-death-delay': `${1200 + n * 300}ms` } as CSSProperties}>
                <Token size={44} name={p.name} initials={ini(id)} dead you={id === myPlayerId} ghostVote={!p.ghostVoteUsed} behind={CLOCKTOWER.pool} />
              </div>
            )
          })}
        </div>
      )}
      {iDied && <div style={{ ...T.label, fontSize: 15, fontWeight: 600, color: chalkA(0.85), position: 'relative', marginTop: 2 }}>You still have one ghost vote.</div>}
    </div>
  )
}

/**
 * The dawn news: masthead, then the sections (label + face-up card each), arriving in turn after the deaths (#6b).
 * The sections column scrolls inside itself only if it can't fit (never the page).
 */
export function DawnNews({ gs, myPlayerId, killedIds, sections, status }: {
  gs: GameState
  myPlayerId: string
  killedIds: string[]
  sections: { key: string; label: string; card: ReactNode }[]
  /** a line or card for everyone (e.g. waiting on the Moonchild), under the masthead */
  status?: ReactNode
}) {
  const d = infoDelay(killedIds.length)
  // One column that scrolls inside itself only if it can't fit. Spare height goes 1 : 2 above and below,
  // so a short dawn sits a little above the middle instead of hanging from the top.
  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: '1 0 0' }} />
      <DawnMasthead gs={gs} myPlayerId={myPlayerId} killedIds={killedIds} />
      <div style={{ padding: '4px 16px 12px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {status && <div className="pg-dawn-info" style={{ '--pg-info-delay': `${d}ms` } as CSSProperties}>{status}</div>}
        {sections.map((s, i) => (
          <section key={s.key} data-part="section" className="pg-dawn-info" style={{ display: 'flex', flexDirection: 'column', gap: 6, '--pg-info-delay': `${d + (i + (status ? 1 : 0)) * 160}ms` } as CSSProperties}>
            <SectionLabel>{s.label}</SectionLabel>
            {s.card}
          </section>
        ))}
      </div>
      <div style={{ flex: '2 0 0' }} />
    </div>
  )
}
