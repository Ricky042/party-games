// /#/labs (Home › Development tools): one way in to every game's motion lab.
import { LabPage, btn, small } from './LabPage'

const LABS: { label: string; note: string; hash: string }[] = [
  { label: 'Dungeon Builder (Hoard Rush prototype)', note: 'Dig a dungeon, fill it with traps, monsters and treasure, in five looks. No rules yet.', hash: '#/dungeon-lab' },
  { label: 'Duel for Middle-earth', note: 'Pick a move, play it, watch it from either seat.', hash: '#/lotr-lab' },
  { label: '7 Wonders Duel', note: 'Pick a move, play it, watch it from either seat.', hash: '#/duel-lab' },
  { label: 'DC Deck-Building Game', note: 'The base set and Blackest Night: each situation Claude Design animated.', hash: '#/dc-lab' },
  { label: 'DC: Justice League Dark', note: 'The same, for the second set.', hash: '#/dc-lab/jld' },
  { label: 'DC: War of Light', note: 'Our Lantern Corps set: the draft, the Super-Villains, the Champion hints and move grades.', hash: '#/dc-lab/wol' },
  { label: 'DC: Emerald Dawn', note: 'War of Light Balanced: the table, Battery, Reign, villains and the watch view. Built for checking from a phone.', hash: '#/ed-lab' },
  { label: 'Harmonies', note: 'Every major moment of a game, from the deal to the count, from either seat.', hash: '#/harmonies-lab' },
  { label: 'Heat', note: 'Every animation as a situation to replay: deals, flips, driving, spin outs, with slow motion and frame times.', hash: '#/heat-motion' },
  { label: 'Tend', note: 'The lobby at every size and fill, on pretend data.', hash: '#/tend-lab' },
  { label: 'The app: You sheet, recap, connection, simulator', note: 'The things that are not a game screen, on pretend data.', hash: '#/app-lab' },
  { label: 'Harmonies: our cards', note: 'Our own animal cards at every size. No moves to play.', hash: '#/harmonies-cards' },
  { label: 'Sound lab', note: 'Every game’s sounds as buttons, with the volumes, to judge by ear.', hash: '#/sound-lab' },
]

export default function MotionLabs() {
  return (
    <LabPage title="Motion labs">
      <p style={{ ...small, margin: '0 0 12px' }}>Which game? Each runs on a pretend table, and nothing is saved.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {LABS.map(l => (
          <button key={l.hash} onClick={() => { window.location.hash = l.hash }} style={{ ...btn, padding: 12, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 15 }}>{l.label}</span>
            <span style={{ ...small, fontWeight: 500 }}>{l.note}</span>
          </button>
        ))}
      </div>
    </LabPage>
  )
}
