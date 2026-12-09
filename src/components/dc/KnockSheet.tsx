// War of Light W5a (final_A/dc-pass, README_ROUND_W.md): the attacker's sheet for an Attack that destroys an Ongoing
// card or a Location (or puts one on top of its owner's deck: Warth's Staff). A tab a foe with their count; their
// commander first (KNOCK OUT), then their Ongoing cards and Locations (to their Crypt, or on top of their deck); a
// footer saying what calling the commander would cost after. Pick, then the bar says it.
import { useEffect, useState } from 'react'
import { dcAuto } from './sound'
import type { CardFaceData } from './types'
import { CardFace } from './CardFace'
import { BottomBar, PrimaryButton, WaitingButton } from './BottomBar'
import { CommanderMark } from './wlMarks'
import { color, font } from './tokens'
import { KO_TAX } from '../../utils/dcLogic'
import { viewH, viewW } from '../../design/simulate'
import { EdScene, edTheme, isEd } from './edGround'
import { RaysLayer, Shout, mo } from './Frame'

export interface KnockFoe {
  pid: string; name: string
  /** their commander in play, with what calling it costs now */
  commander?: { key: string; card: CardFaceData; cost: number }
  cards: { key: string; card: CardFaceData }[]
}

export function KnockSheet({ title, rule, foes, onTop, onPick, onRead }: {
  title: string; rule: string; foes: KnockFoe[]
  /** Warth's Staff: the card goes on top of its owner's deck, not to their Crypt */
  onTop: boolean
  onPick: (key: string) => void; onRead: (key: string) => void
}) {
  const [tab, setTab] = useState(foes[0]?.pid ?? '')
  const [sel, setSel] = useState<string | null>(null)
  useEffect(() => { dcAuto('sheetOpen', 'knock:' + title + ':' + foes.map(f => f.pid).join(',')) }, [title, foes])
  const foe = foes.find(f => f.pid === tab) ?? foes[0]
  const all = foes.flatMap(f => [...(f.commander ? [{ ...f.commander, f, cmd: true }] : []), ...f.cards.map(c => ({ ...c, f, cmd: false }))])
  const picked = all.find(x => x.key === sel)
  const verb = (cmd: boolean) => (onTop ? 'ON TOP' : cmd ? 'KNOCK OUT' : 'DESTROY')
  // narrow, a row is taller and its name and text wrap instead of being cut short
  const narrow = viewW() < 400
  const row = (key: string, card: CardFaceData, cmd: boolean) => {
    const on = sel === key
    return (
      <div key={key} data-hint={'hand:' + key} style={{ height: narrow ? 86 : 66, flex: 'none', display: 'flex' }}>
        <CardFace card={card} variant="row" wrap={narrow} onPress={() => onRead(key)} style={{ flex: 1, borderTopRightRadius: 0, borderBottomRightRadius: 0 }} />
        <button data-sfx={on ? 'unselect' : 'select'} onClick={() => setSel(on ? null : key)} aria-pressed={on} style={{ width: 76, flex: 'none', cursor: 'pointer', border: '2px solid ' + color.ink, borderLeft: '2px dashed ' + color.ink, borderRadius: '0 6px 6px 0',
          boxShadow: '2px 2px 0 ' + color.ink, background: on ? color.gold : cmd ? color.alarm : color.card, color: on ? color.ink : cmd ? color.white : color.ink,
          fontFamily: font.display, fontSize: 15, letterSpacing: '.03em', lineHeight: 1.05, padding: 4 }}>{on ? '✓ ' : ''}{verb(cmd)}</button>
      </div>
    )
  }
  const top = 0
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 47 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(43,33,25,.6)' }} />
      <div className="dc-anim dc-rise dc-ease-out" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top, display: 'flex', flexDirection: 'column', background: color.card, color: color.ink,
        padding: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 14px) 12px 0' }}>
        {isEd() ? (() => {
          const th = edTheme(onTop ? 'ON TOP' : 'DESTROY')
          return (
            <div style={{ flex: 'none', position: 'relative', overflow: 'hidden', margin: '-14px -12px 0', padding: (viewH() < 700 ? 26 : 30) + 'px 14px 12px', background: th.a, color: color.card, borderBottom: '2.5px solid ' + color.ink, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <RaysLayer a={th.a} b={th.b} />
              <EdScene label={title + ' · Attack'} fan="55%" />
              <Shout size={viewH() < 700 ? 34 : 44} className="dc-anim dc-slam dc-ease-snap" style={{ position: 'relative', color: th.accent, ...mo({ '--d': '240ms', '--t': '60ms', '--k': 1.9, '--ra': '-5deg', '--rb': '-1deg' }) }}>{onTop ? 'ON TOP!' : 'PICK ONE!'}</Shout>
              <div style={{ position: 'relative', fontFamily: font.body, fontWeight: 700, fontSize: 12.5, color: th.accent, lineHeight: 1.3 }}>{rule}</div>
            </div>
          )
        })() : <>
        <div style={{ flex: 'none', fontFamily: font.display, fontSize: 26, letterSpacing: '.03em', lineHeight: 1 }}>{title.toUpperCase()} · ATTACK</div>
        <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12.5, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{rule}</div>
        </>}
        <div role="tablist" style={{ flex: 'none', display: 'flex', gap: 6, marginTop: 10 }}>
          {foes.map(f => {
            const n = f.cards.length + (f.commander ? 1 : 0)
            const on = f.pid === foe?.pid
            return <button key={f.pid} data-sfx="tab" data-hint={on ? undefined : 'choicetab:' + f.pid} role="tab" aria-selected={on} onClick={() => setTab(f.pid)} style={{ flex: 1, minWidth: 0, height: 40, cursor: 'pointer', borderRadius: 6, border: '2px solid ' + color.ink,
              background: on ? color.ink : color.card, color: on ? color.card : color.ink, fontFamily: font.display, fontSize: 16, letterSpacing: '.03em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.name.toUpperCase()} · {n}</button>
          })}
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 0 8px' }}>
          {foe?.commander ? <>
            <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em' }}><CommanderMark size={15} />{foe.name.toUpperCase()}’S COMMANDER</div>
            {row(foe.commander.key, foe.commander.card, true)}
          </> : null}
          {foe?.cards.length ? <>
            <div style={{ flex: 'none', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.04em' }}>ONGOING AND LOCATIONS</span>
              <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.muted }}>{onTop ? 'on top of their deck' : 'to their Crypt'}</span>
            </div>
            {foe.cards.map(c => row(c.key, c.card, false))}
          </> : null}
          {foe && !foe.commander && !foe.cards.length ? <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, color: color.muted }}>Nothing in play.</div> : null}
          {foe?.commander && !onTop ? <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted, marginTop: 4 }}>
            Calling {foe.commander.card.name} again would cost {foe.name} {foe.commander.cost + KO_TAX} ({foe.commander.cost} + {KO_TAX})</div> : null}
        </div>
        <BottomBar>
          {picked ? <PrimaryButton sfx="confirm" onPress={() => onPick(picked.key)}>{verb(picked.cmd)} {picked.card.name.toUpperCase()}</PrimaryButton> : <WaitingButton>PICK A CARD</WaitingButton>}
        </BottomBar>
      </div>
    </div>
  )
}
