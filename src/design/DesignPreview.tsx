// Dev-only component gallery for the unified design system. Open /#/design on `npm run dev`.
// Not reachable in production builds (see main.tsx).
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { C, T, chalkA, HOUSE_LAMP } from './tokens'
import { GAMES } from './games'
import type { GameFlavor } from './games'
import { GameThemeProvider, useGameTheme } from './theme'
import { Icon, ICON_PATHS } from './icons'
import { initialsFor } from './utils'
import {
  PrimaryButton, SecondaryButton, DangerButton, IconButton, Screen, TopStrip, ActionTray, WaitingTray,
  HUD, Sheet, Field, CodeEntry, RoomCode, Token, OpenSeat, SeatingOval, ClockFace, SecretCard, CardBack,
  MiniCard, AlignmentChip, Toast, Tally, SoloStrip, Segmented, Stepper, SelectRow, EmptyState, ErrorState,
} from './components'
import type { HudItem } from './components'

const NAMES = ['Eric', 'Priya', 'Sam', 'Dela', 'Marcus', 'Jo', 'Kit', 'Noor', 'Theo', 'Iris', 'Ben', 'Bea', 'Ola', 'Raj', 'Uma']

function Board({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const { lamp } = useGameTheme()
  return (
    <section style={{ borderRadius: 14, padding: 16, background: lamp.raised, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 style={{ ...T.label, color: C.chalk, margin: 0 }}>{title}</h3>
      {children}
      {note && <p style={{ ...T.small, color: C.smoke, margin: 0 }}>{note}</p>}
    </section>
  )
}

function Gallery({ flavor, setFlavor, lightsDown, setLightsDown }: {
  flavor: GameFlavor | null; setFlavor: (f: GameFlavor | null) => void
  lightsDown: boolean; setLightsDown: (v: boolean) => void
}) {
  const [secs, setSecs] = useState(45)
  const [hud, setHud] = useState<HudItem | null>('allRoles')
  const [sheet, setSheet] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [votes, setVotes] = useState(3)
  const [code, setCode] = useState('K7Q')
  const [name, setName] = useState('')
  const [seg, setSeg] = useState<'teams' | 'ffa'>('teams')
  const [mins, setMins] = useState(8)
  const [script, setScript] = useState('tb')
  const [seatCount, setSeatCount] = useState(15)
  const [solo, setSolo] = useState(false)
  const [soloId, setSoloId] = useState('p1')
  const [seen, setSeen] = useState(false)

  useEffect(() => {
    const t = setInterval(() => setSecs(s => (s <= 0 ? 45 : s - 1)), 1000)
    return () => clearInterval(t)
  }, [])

  const seatNames = NAMES.slice(0, seatCount)
  const inits = initialsFor(seatNames)

  return (
    <Screen style={{ paddingBottom: 0 }}>
      {solo && <SoloStrip players={NAMES.slice(0, 6).map((n, i) => ({ id: `p${i}`, name: i === 0 ? 'You' : n }))} activeId={soloId} onSelect={setSoloId} />}
      <div style={{ paddingTop: solo ? 44 : 0 }}>
        <TopStrip phase={lightsDown ? 'Night 1' : 'Day 2'} clock={{ secondsLeft: secs, fraction: secs / 45 }} />
      </div>

      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>Design system</h1>
          <p style={{ ...T.small, color: C.smoke, margin: '4px 0 0' }}>Dev-only gallery for step 1. Pick a lamp, then check each component.</p>
        </div>

        <Board title="Lamp">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[null, ...GAMES].map(g => {
              const on = (g?.id ?? null) === (flavor?.id ?? null)
              const lamp = g?.lamp ?? HOUSE_LAMP
              return (
                <button key={g?.id ?? 'house'} type="button" className="pg-focus" onClick={() => setFlavor(g)} aria-pressed={on}
                  style={{ height: 36, padding: '0 12px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', gap: 6,
                    background: on ? C.chalk : lamp.table, color: on ? C.ink : C.chalk, border: `1px solid ${chalkA(0.35)}`, ...T.small, fontWeight: 560 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: lamp.accent }} />
                  {g?.shortName ?? 'House'}
                </button>
              )
            })}
          </div>
          <Segmented label="Lighting" value={lightsDown ? 'down' : 'up'} onChange={v => setLightsDown(v === 'down')}
            options={[{ value: 'up', label: 'Lights up' }, { value: 'down', label: 'Lights down' }]} />
        </Board>

        <Board title="Type" note="Bodoni Moda at 24 px and up only; Recursive for everything else; Recursive mono for code, clocks and tallies.">
          <div style={{ ...T.reveal, color: C.chalk }}>Popping Bubble Wrap</div>
          <div style={{ ...T.title, color: C.chalk }}>Execute Sam?</div>
          <div style={{ ...T.heading, color: C.chalk }}>All roles</div>
          <div style={{ ...T.lead, color: C.chalk }}>Choose a player to poison</div>
          <div style={{ ...T.body, color: C.chalk }}>Each night, choose a player: they are poisoned tonight and tomorrow day.</div>
          <div style={{ ...T.label, color: C.chalk }}>Your name</div>
          <div style={{ ...T.small, color: C.smoke }}>5 to 15 players</div>
          <div style={{ display: 'flex', gap: 16, alignItems: 'baseline' }}>
            <span style={{ ...T.code, color: C.chalk }}>K7Q M2X</span>
            <span style={{ ...T.clock, color: C.chalk }}>4:12</span>
            <span style={{ ...T.tally, color: C.chalk }}>7</span>
          </div>
        </Board>

        <Board title="Buttons" note="One primary per screen, only for your own move. Danger only for Close room and Leave room.">
          <PrimaryButton label="Start game" />
          <PrimaryButton label="Need 2 more players" disabled />
          <SecondaryButton label="Call a vote" />
          <DangerButton label="Close room" />
          <div style={{ display: 'flex', gap: 4 }}>
            <IconButton icon="back" label="Back" />
            <IconButton icon="share" label="Share" />
            <IconButton icon="close" label="Close" />
            <IconButton icon="leave" label="Leave room" />
            <IconButton icon="bug" label="Development tools" secondary />
          </div>
        </Board>

        <Board title="Inputs">
          <Field label="Your name" value={name} onChange={setName} placeholder="Your name" helper="Everyone will see this." maxLength={20} />
          <Field label="Your name" value="Eric ✦" onChange={() => {}} error="Use letters, numbers, spaces, hyphens, apostrophes or full stops." />
          <CodeEntry value={code} onChange={setCode} onComplete={c => setToast(`Code ${c} complete`)} />
          <CodeEntry value="K7QM2X" onChange={() => {}} error compact />
          <RoomCode code="K7QM2X" />
        </Board>

        <Board title="Controls">
          <Segmented label="Mode" value={seg} onChange={setSeg} options={[{ value: 'teams', label: 'Teams' }, { value: 'ffa', label: 'Free-for-all' }]} />
          <Stepper label="Discussion minutes" value={mins} onChange={setMins} min={3} max={12} />
          <SelectRow label="Script" value={script} onChange={setScript}
            options={[{ value: 'tb', label: 'Trouble Brewing' }, { value: 'bmr', label: 'Bad Moon Rising' }]} />
        </Board>

        <Board title="Player tokens" note="States stack. Every state has a shape as well as a colour.">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 10 }}>
            <Token name="Priya" initials="P" />
            <Token name="Eric" initials="E" you />
            <Token name="Sam" initials="S" nominated />
            <Token name="Dela" initials="D" voted />
            <Token name="Marcus" initials="M" dead ghostVote />
            <Token name="Jo" initials="J" selected onClick={() => {}} />
            <Token name="Kit" initials="K" team="green" />
            <Token name="Noor" initials="N" team="blue" />
            <OpenSeat />
          </div>
        </Board>

        <Board title={`Seating oval (${seatCount} seats)`}>
          <Stepper label="Seats" value={seatCount} onChange={setSeatCount} min={3} max={15} />
          <div style={{ height: 520, display: 'flex', margin: '0 -16px' }}>
            <SeatingOval
              seats={seatNames.map((n, i) => ({
                id: n,
                node: <Token name={n} initials={inits[i]} you={i === 0} dead={i === 4} nominated={i === 2} voted={i === 3} />,
              }))}
              center={<ClockFace secondsLeft={secs} elapsedFraction={1 - secs / 45} />}
            />
          </div>
        </Board>

        <Board title="Secret card" note="Hold to see, let go to hide. A quick tap shows it for 5 s. Space/Enter toggles, Escape hides.">
          <SecretCard
            kind="Your role" value="Imp" hint deal onFirstSeen={() => setSeen(true)}
            detail="Each night*, choose a player: they die."
            chip={<AlignmentChip alignment="evil" />}
          />
          <PrimaryButton label="I’ve seen my role" disabled={!seen} />
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
            <SecretCard kind="Your location" value="Submarine" width={120} />
            <MiniCard onClick={() => setToast('My card opened')} />
          </div>
        </Board>

        <Board title="Card backs, all 7 games">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {GAMES.map(g => (
              <GameThemeProvider key={g.id} flavor={g}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <CardBack width={72} height={101} radius={8} />
                  <span style={{ ...T.small, color: C.smoke }}>{g.shortName}</span>
                </div>
              </GameThemeProvider>
            ))}
          </div>
        </Board>

        <Board title="Tally">
          <Tally count={votes} />
          <div style={{ display: 'flex', gap: 8 }}>
            <SecondaryButton compact label="Add vote" onClick={() => setVotes(v => v + 1)} />
            <SecondaryButton compact label="Reset" onClick={() => setVotes(0)} />
          </div>
        </Board>

        <Board title="Toast, sheet, solo strip">
          {toast && <Toast message={toast} onDone={() => setToast(null)} />}
          <SecondaryButton compact label="Show toast" onClick={() => setToast('Sam nominated Dela')} />
          <SecondaryButton compact label="Open sheet" onClick={() => setSheet(true)} />
          <SecondaryButton compact label={solo ? 'Hide solo strip' : 'Show solo strip'} onClick={() => setSolo(s => !s)} />
        </Board>

        <Board title="Empty and error states">
          <EmptyState title="No one else here yet" next="Read the code out loud, or share the link." actionLabel="Share link" actionIcon="share" />
          <ErrorState title="The host closed the room" next="Start a new game or join another room." actionLabel="Back to games" />
        </Board>

        <Board title="Icons">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, color: C.chalk }}>
            {Object.keys(ICON_PATHS).map(n => (
              <div key={n} title={n} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 56, gap: 2 }}>
                <Icon name={n} />
                <span style={{ ...T.small, fontSize: 10, lineHeight: '12px', color: C.smoke }}>{n}</span>
              </div>
            ))}
          </div>
        </Board>
      </div>

      <ActionTray>
        {secs % 10 < 5
          ? <PrimaryButton label="Vote yes" />
          : <WaitingTray names={['Priya', 'Sam', 'Dela']} />}
      </ActionTray>
      <HUD active={hud} onSelect={i => { setHud(i); if (i === 'allRoles') setSheet(true) }} />

      {sheet && (
        <Sheet title="All roles" onClose={() => setSheet(false)}>
          <p style={{ ...T.small, color: C.smoke }}>Townsfolk, Outsiders, Minions, Demon</p>
          <p style={{ ...T.body, color: C.chalk }}>Sheet content scrolls inside the sheet.</p>
        </Sheet>
      )}
    </Screen>
  )
}

export default function DesignPreview() {
  const [flavor, setFlavor] = useState<GameFlavor | null>(GAMES[0])
  const [lightsDown, setLightsDown] = useState(false)
  return (
    <GameThemeProvider flavor={flavor} lightsDown={lightsDown}>
      <Gallery flavor={flavor} setFlavor={setFlavor} lightsDown={lightsDown} setLightsDown={setLightsDown} />
    </GameThemeProvider>
  )
}
