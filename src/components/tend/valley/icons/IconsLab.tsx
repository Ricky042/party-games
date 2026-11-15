// Tend "Valley Road" icon contact sheet at /#/tend-lab?icons: every drawing at 24, 32 and 44 px on cream, grouped as
// in SPEC.md section 6, then the fallback chip for each family. A look check, not part of the game.
import { TEND_ITEMS } from '../../../../data/tend/items'
import { goodName } from '../../Goods'
import { TEND_FONT } from '../../theme'
import { FAMILY, VR } from '../palette'
import { FallbackChip, GoodIcon } from './GoodIcon'
import { SCRATCH_FIND_ICON, TASK_ICON, TOOL_ICON } from './ui'

const UI_MARKS = ['bolt', 'drop', 'check', 'cross', 'lock', 'gift', 'cart', 'tree', 'barn', 'awning', 'crate', 'menu']
const NAMES: Record<string, string> = {
  dust: 'Nothing', mush: 'Mushroom', up: 'Level up', plus1: '+1 action', plus2: '+2 actions', xtok: 'Cross-out', sprout: 'Tend', axe: 'Chop', pick: 'Mine', hook: 'Fish',
  hoe: 'Till', 'crop-s': 'Crop S', 'crop-m': 'Crop M', 'crop-l': 'Crop L', berries: 'Berries', hen: 'Animal S', sheep: 'Animal M', cow: 'Animal L', can: 'Water', move: 'Move', sun: 'Grow',
}
const nameOf = (id: string) => NAMES[id] ?? (id === 'coin' || id === 'geode' || id === 'wild' || id === 'trellis' || id === 'fence' ? id[0].toUpperCase() + id.slice(1) : goodName(id))

function Row({ id }: { id: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '6px 8px', background: VR.cream, borderRadius: 10, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
      <GoodIcon id={id} size={24} label="" />
      <GoodIcon id={id} size={32} label="" />
      <GoodIcon id={id} size={44} label="" />
      </div>
      <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.15, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nameOf(id)}</span>
    </div>
  )
}

function Group({ title, ids }: { title: string; ids: string[] }) {
  return (
    <section style={{ marginTop: 14 }}>
      <h2 style={{ fontSize: 15, fontWeight: 800, margin: '0 0 6px' }}>{title} <span style={{ fontWeight: 500, opacity: 0.6 }}>{ids.length}</span></h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6 }}>
        {ids.map((id) => <Row key={id} id={id} />)}
      </div>
    </section>
  )
}

export function IconsLab({ onBack }: { onBack: () => void }) {
  const fam = (f: string) => TEND_ITEMS.filter((i) => i.family === f).map((i) => i.id)
  const finds = [...new Set(Object.values(SCRATCH_FIND_ICON))]
  return (
    <div style={{
      position: 'fixed', inset: 0, overflowY: 'auto', background: VR.sand, color: VR.ink, fontFamily: TEND_FONT.ui,
      padding: '0 16px calc(24px + var(--pg-safe-bottom, 0px))', paddingTop: 'calc(12px + var(--pg-safe-top, 0px))', boxSizing: 'border-box',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <h1 style={{ flex: 1, fontSize: 22, fontWeight: 800, margin: 0 }}>Tend icons</h1>
        <button type="button" onClick={onBack} style={{ appearance: 'none', minHeight: 44, padding: '0 14px', borderRadius: 11, border: `1.5px solid ${VR.ink}`, background: VR.cream, color: VR.ink, fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>Back</button>
      </div>
      <p style={{ fontSize: 13, margin: '4px 0 0', opacity: 0.75 }}>Each at 24, 32 and 44 px on cream.</p>
      <Group title="Farm" ids={fam('farm')} />
      <Group title="Mining" ids={fam('mining')} />
      <Group title="Fish" ids={fam('fish')} />
      <Group title="Social, wood and badges" ids={[...fam('social'), ...fam('wood'), ...fam('badge')]} />
      <Group title="Tokens" ids={['coin', 'geode', 'wild', 'xtok']} />
      <Group title="Scratch finds" ids={finds} />
      <Group title="Tasks" ids={Object.values(TASK_ICON)} />
      <Group title="Farm tools" ids={[...new Set(Object.values(TOOL_ICON))]} />
      <Group title="UI marks" ids={UI_MARKS} />
      <section style={{ marginTop: 14 }}>
        <h2 style={{ fontSize: 15, fontWeight: 800, margin: '0 0 6px' }}>Fallback chip (a good with no drawing)</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(Object.keys(FAMILY) as Array<keyof typeof FAMILY>).map((f) => {
            const id = TEND_ITEMS.find((i) => i.family === f)?.id ?? 'wood'
            return <span key={f} style={{ display: 'flex', alignItems: 'center', gap: 6, background: VR.cream, padding: 6, borderRadius: 10, fontSize: 12, fontWeight: 700 }}><FallbackChip id={id} size={32} label="" />{f}</span>
          })}
        </div>
      </section>
    </div>
  )
}
