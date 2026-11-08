// What happened at the table, for both sets: the log (read from the seats' row, the ribbon's sheet), the panel that tells
// a player what was done to them, and the recap of what the last player bought. Not from a design round: built from the
// Newsstand's parts at the user's request; the words come from view.ts.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { HappenedItem, LogTurn, ResultTag, TurnRecapData } from './view'
import { faceOf } from './view'
import { CardArt } from './CardArt'
import { CardFace } from './CardFace'
import { CardView } from './Views'
import { BottomBar, PrimaryButton } from './BottomBar'
import { NewsLine, ResultTagView, SectionLabel, Stamp, StatChip, Thumb } from './RoundA'
import { HeroDisc, PowerBurst } from './marks'
import type { HeroId } from './types'
import { DiscardPileMark } from './bnMarks'
import { viewH } from '../../design/simulate'
import { DcFrame, RaysLayer, Shout, mo } from './Frame'
import { color, font, night } from './tokens'
import { useDcNight } from './night'
import { baseId } from '../../utils/dcLogic'
import { LogChatTabs } from './emotes/ChatPane'

const useTone = (light = false) => {
  const dark = useDcNight()
  // `light`: on the LOG | CHAT sheet by day (final_A/dc-chat §5), ink on the card colour
  if (light && !dark) return { dark, band: color.card, edge: color.ink, line: 'rgba(43,33,25,.12)', text: color.ink, dot: color.muted }
  return { dark, band: dark ? night.band : color.ink, edge: dark ? night.mystic : color.gold, line: dark ? 'rgba(143,211,208,.25)' : 'rgba(246,238,219,.2)', text: color.card, dot: color.mutedOnInk }
}

/** A small picture of a card, or a dot when the row has no card. */
function RowArt({ inst, edge = color.card, dot = color.mutedOnInk }: { inst?: string; edge?: string; dot?: string }) {
  if (!inst) return <i aria-hidden style={{ flex: 'none', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', color: dot, fontStyle: 'normal' }}>·</i>
  const c = faceOf(inst)
  return <CardArt cardId={c.id} type={c.type} iconSize={22} fit style={{ flex: 'none', width: 34, height: 34, border: '1.5px solid ' + edge, borderRadius: 4, position: 'relative', overflow: 'hidden' }} />
}

/** The log itself: newest turn first, a row per thing that happened; a row with a card opens it. */
export function LogRows({ turns, onCard, light, disc, heroOf }: { turns: LogTurn[]; onCard: (inst: string) => void; light?: boolean
  /** the Rework: the player's seat disc beside each row, in place of the card's picture */
  disc?: (pid: string) => React.ReactNode
  /** a player's hero, for the discs on design's lines (Round A 4) */
  heroOf?: (pid: string) => string | undefined }) {
  const t = useTone(light)
  if (!turns.length) return <div style={{ padding: 24, textAlign: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 14, color: t.dot }}>Nothing has happened yet.</div>
  if (!disc && heroOf) return <NewsLogRows turns={turns} onCard={onCard} heroOf={heroOf} />
  return (
    <>
      {turns.map(turn => (
        <div key={turn.n} style={{ display: 'flex', flexDirection: 'column' }}>
          {/* a pixel above the top, and its shadow above that: a phone's rounding left a hairline over it where the rows
              scrolling under showed through */}
          <div style={{ position: 'sticky', top: -1, zIndex: 1, background: t.band, boxShadow: '0 -6px 0 ' + t.band, padding: '9px 0 4px', borderBottom: '1.5px solid ' + t.edge, fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', color: t.edge, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            ▶ {turn.title}
          </div>
          {turn.rows.map(r => {
            const press = r.card ? () => onCard(r.card!) : undefined
            return (
              <div key={r.n} role={press ? 'button' : undefined} onClick={press} style={{ display: 'flex', alignItems: 'center', gap: 9, minHeight: 44, padding: '4px 0', borderBottom: '1px solid ' + t.line, cursor: press ? 'pointer' : undefined }}>
                {disc && r.by ? <span style={{ flex: 'none', width: 34, display: 'flex', justifyContent: 'center' }}>{disc(r.by)}</span> : <RowArt inst={r.card} edge={t.text} dot={t.dot} />}
                <div style={{ flex: 1, minWidth: 0, fontFamily: font.body, fontWeight: 700, fontSize: 14, lineHeight: 1.22, color: t.text }}>{r.line}</div>
                {press ? <span aria-hidden style={{ flex: 'none', fontFamily: font.display, fontSize: 18, color: t.edge }}>›</span> : null}
              </div>
            )
          })}
        </div>
      ))}
    </>
  )
}

/** The log as design draws it (final_A/dc-pass, Round A 4): each turn a heading (their disc, name, TURN N, the Power
 *  made; the turn on is gold, NOW), then the small news line per thing: a 34 × 48 card, what (PLAYED, BOUGHT, or
 *  SAM’S BANE → YOU with Sam's disc), the sentence, the result tag. A row with a card opens it. */
function NewsLogRows({ turns, onCard, heroOf }: { turns: LogTurn[]; onCard: (inst: string) => void; heroOf: (pid: string) => string | undefined }) {
  return (
    <>
      {turns.map(turn => {
        const hero = turn.pid ? heroOf(turn.pid) : undefined
        const who = turn.title.split(' · ')[0]
        return (
          <div key={turn.n} style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ position: 'sticky', top: -1, zIndex: 1, display: 'flex', alignItems: 'center', gap: 7, height: 32, marginTop: 4, flex: 'none',
              ...(turn.now ? { background: color.gold, margin: '4px -10px 0', padding: '0 10px', borderTop: '2px solid ' + color.ink, borderBottom: '2px solid ' + color.ink } : { background: color.card }) }}>
              {hero ? <span style={{ display: 'inline-flex', flex: 'none' }}><HeroDisc hero={hero as HeroId} size={24} /></span> : null}
              <span style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.03em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: color.ink }}>{who}{turn.no ? ' · TURN ' + turn.no : ''}</span>
              {turn.power !== undefined ? <span style={{ marginLeft: 'auto', flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 11.5, whiteSpace: 'nowrap', color: turn.now ? color.ink : color.muted }}>{turn.now ? 'NOW · ' : ''}{turn.power} POWER</span> : null}
            </div>
            {turn.rows.map(r => {
              const by = r.srcBy ? heroOf(r.srcBy) : undefined
              return (
                <NewsLine key={r.n} small card={r.card ? faceOf(baseId(r.card)) : undefined} {...(by ? { hero: by } : {})} source={r.src ?? ''} text={r.text ?? r.line}
                  {...(r.tag ? { tag: r.tag } : {})} {...(r.card ? { onPress: () => onCard(r.card!) } : {})} />
              )
            })}
          </div>
        )
      })}
    </>
  )
}

/** The log as its own sheet, from the LOG button beside the seats, on any screen. With heroOf, design's (Round A 4):
 *  a cream sheet from under the seats, THE LOG · Newest first · ×, the lines, BACK TO THE TABLE in the bar; table
 *  talk keeps its LOG | CHAT tabs in the sheet's head (final_A/dc-chat: the log and the chat are one sheet). */
export function LogSheet({ turns, onClose, chat, disc, heroOf }: { turns: LogTurn[]; onClose: () => void
  disc?: (pid: string) => React.ReactNode
  heroOf?: (pid: string) => string | undefined
  /** table talk (final_A/dc-chat §5): the sheet gains LOG | CHAT tabs, light by day, from the strip's bottom + 8 */
  chat?: { tab: 'log' | 'chat'; onTab: (t: 'log' | 'chat') => void; unread: number; pane: React.ReactNode } }) {
  const t = useTone(!!chat)
  const [reading, setReading] = useState<string | null>(null)
  const [top, setTop] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = document.querySelector('[data-dc="logButton"]')
    setTop(el ? Math.round(el.getBoundingClientRect().bottom + 4) : 0)
  }, [])
  if (reading) return <div style={{ position: 'fixed', inset: 0, zIndex: 64 }}><CardView card={faceOf(reading, false)} where="FROM THE LOG" power={0} onBack={() => setReading(null)} /></div>
  if (heroOf && !disc) {
    if (top === null) return null
    const x = <button onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, flex: 'none', border: 0, background: 'transparent', color: color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 24, cursor: 'pointer' }}>×</button>
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 63 }}>
        <div aria-hidden onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(43,33,25,.72)' }} />
        <div role="dialog" aria-label={chat?.tab === 'chat' ? 'Chat' : 'The log'} className="dc-anim dc-rise dc-ease-out"
          style={{ position: 'absolute', left: 0, right: 0, top, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 76px)', background: color.card, color: color.ink,
            border: '2.5px solid ' + color.ink, borderBottom: 0, borderRadius: '12px 12px 0 0', boxShadow: '0 -3px 0 ' + color.ink, padding: '6px 10px 0', display: 'flex', flexDirection: 'column', overflow: 'hidden', ...mo({ '--d': '220ms', '--y': '-24px' }) }}>
          <div style={{ flex: 'none', height: 44, display: 'flex', alignItems: 'center', gap: 8 }}>
            {chat ? <div style={{ flex: 1, minWidth: 0 }}><LogChatTabs tab={chat.tab} onTab={chat.onTab} unread={chat.unread} /></div> : <span style={{ fontFamily: font.display, fontSize: 24, letterSpacing: '.04em', lineHeight: 1 }}>THE LOG</span>}
            {chat?.tab !== 'chat' ? <span style={{ marginLeft: chat ? 0 : 'auto', flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted, whiteSpace: 'nowrap' }}>Newest first</span> : null}
            {x}
          </div>
          {chat?.tab === 'chat' ? chat.pane : (
            <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative' }}>
              <div style={{ height: '100%', overflowY: 'auto', paddingBottom: 24 }}>
                <LogRows turns={turns} onCard={setReading} light heroOf={heroOf} />
              </div>
              <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 40, background: 'linear-gradient(to top, ' + color.card + ', rgba(246,238,219,0))', pointerEvents: 'none' }} />
            </div>
          )}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 1, padding: '0 12px' }}><BottomBar><PrimaryButton onPress={onClose}>BACK TO THE TABLE</PrimaryButton></BottomBar></div>
      </div>
    )
  }
  const ink = chat ? t.text : color.card
  const close = <button onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, flex: 'none', border: '2px solid ' + ink, borderRadius: '50%', background: 'transparent', color: ink, fontFamily: font.body, fontWeight: 700, fontSize: 20, cursor: 'pointer' }}>✕</button>
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 63 }}>
      {/* with table talk the strip stays above the scrim, so a sender is always seen (final_A/dc-chat §8) */}
      <div aria-hidden onClick={onClose} style={{ position: 'absolute', inset: 0, ...(chat ? { top: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 41px)' } : {}), background: chat ? 'rgba(11,8,6,.35)' : 'rgba(0,0,0,.45)' }} />
      <div role="dialog" aria-label={chat?.tab === 'chat' ? 'Chat' : 'What has happened'} className="dc-anim dc-rise dc-ease-out"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + ' + (chat ? 49 : 42) + 'px)', background: t.band, color: ink,
          borderTop: '2.5px solid ' + t.edge, borderRadius: '14px 14px 0 0', display: 'flex', flexDirection: 'column', ...(chat ? { boxShadow: '0 -6px 0 rgba(0,0,0,' + (t.dark ? '.35' : '.2') + ')' } : {}), ...mo({ '--d': '220ms', '--y': '60px' }) }}>
        {chat ? (
          <>
            <i aria-hidden style={{ width: 40, height: 5, borderRadius: 3, background: t.dark ? 'rgba(246,238,219,.3)' : 'rgba(43,33,25,.35)', margin: '7px auto 0', flex: 'none' }} />
            <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '6px 12px 8px' }}>
              <LogChatTabs tab={chat.tab} onTab={chat.onTab} unread={chat.unread} />
              {close}
            </div>
          </>
        ) : (
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px 6px' }}>
            <span style={{ flex: 1, fontFamily: font.display, fontSize: 26, letterSpacing: '.04em', lineHeight: 1 }}>WHAT HAPPENED</span>
            {close}
          </div>
        )}
        {chat?.tab === 'chat' ? chat.pane : (
          <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', padding: '0 12px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 12px)' }}>
            <LogRows turns={turns} onCard={setReading} light={!!chat} disc={disc} />
          </div>
        )}
      </div>
    </div>
  )
}

/** What happened to you (final_A/dc-pass, Round A 1): under the seat strip, a red-rays header that names who hit you
 *  (YOU WERE HIT!, their card), then one news line per thing (the card, whose card, the sentence, the result), your
 *  counts under the list, OK · GOT IT. One line: the card it happened to fills the space, stamped. */
export function NewsSheet({ items, heroOf, counts, onDone }: {
  items: HappenedItem[]; heroOf: (pid: string) => string | undefined; counts: { hand: number; deck: number; discard: number }; onDone: () => void
}) {
  const [reading, setReading] = useState<string | null>(null)
  const [top, setTop] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = document.querySelector('[data-dc="logButton"]')
    setTop(el ? Math.round(el.getBoundingClientRect().bottom + 4) : 0)
  }, [])
  if (reading) return <div style={{ position: 'fixed', inset: 0, zIndex: 58 }}><CardView card={faceOf(reading, false)} where="WHAT HAPPENED TO YOU" power={0} onBack={() => setReading(null)} /></div>
  if (top === null) return null
  const tight = viewH() < 700, tall = viewH() >= 900
  const sources = [...new Set(items.map(x => x.source).filter(Boolean))]
  const first = items.find(x => x.srcCard)
  const one = items.length === 1 ? items[0] : null
  const weak = items.filter(x => x.tag?.[0] === '▼ WEAKNESS').length
  const words = (list: string[]) => list.map((s, i) => <span key={s}>{i ? (i === list.length - 1 ? ' and ' : ', ') : ''}<b style={{ color: color.gold }}>{s}</b></span>)
  return (
    <div role="alertdialog" aria-label="What happened to you" style={{ position: 'fixed', left: 0, right: 0, top, bottom: 0, zIndex: 58 }}>
      <DcFrame style={{ height: '100%', paddingTop: 0, gap: tight ? 8 : 12 }}>
        <div style={{ flex: 'none', position: 'relative', overflow: 'hidden', margin: '0 -12px', minHeight: tight ? 112 : tall ? 150 : 136, display: 'flex', alignItems: 'center', gap: 14, padding: '10px 14px', background: color.ink, color: color.card }}>
          <RaysLayer a="#d02d27" b="#b8231e" />
          {first?.srcCard ? <div style={{ position: 'relative', flex: 'none' }}><Thumb card={faceOf(first.srcCard)} w={tight ? 62 : tall ? 82 : 72} h={tight ? 88 : tall ? 116 : 102} style={{ transform: 'rotate(-5deg)', boxShadow: '4px 4px 0 #000' }} /></div> : null}
          <div style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Shout size={tight ? 38 : tall ? 52 : 46}>YOU WERE HIT!</Shout>
            <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, lineHeight: 1.3, color: color.card }}>
              {one ? <>{words([one.source || 'Their card'])}{one.turn ? ` · while it was ${one.turn}’s turn` : ''}</> : <>{words(sources)} · {items.length} things happened to your cards</>}
            </div>
          </div>
        </div>
        <SectionLabel note="Oldest first · also in the log">WHAT HAPPENED TO YOU · {items.length}</SectionLabel>
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: tight ? 6 : 8, overflowY: 'auto' }}>
          {items.map(x => (
            <NewsLine key={x.n} {...(x.card ? { card: faceOf(x.card) } : {})} {...(x.by && heroOf(x.by) ? { hero: heroOf(x.by)! } : {})} source={x.source || 'Their card'} text={x.line}
              {...(x.tag ? { tag: x.tag } : {})} {...(x.card ? { onPress: () => setReading(x.card!) } : {})} />
          ))}
          {/* one line: the card it happened to fills the space, stamped with what happened (1c) */}
          {one?.card && one.tag ? (
            <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
              <div style={{ position: 'relative', transform: 'rotate(-4deg)' }}>
                <CardFace card={faceOf(one.card)} variant="mini" riseBand={false} nameSize={15} style={{ width: 108, height: 146, boxShadow: '3px 3px 0 #000' }} />
                <Stamp>{one.tag[0].replace(/^[^A-Z]+/, '')}!</Stamp>
              </div>
            </div>
          ) : null}
        </div>
        <div style={{ flex: 'none', height: tight ? 52 : 62, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <StatChip icon={<DiscardPileMark size={16} />}>Hand {counts.hand}</StatChip>
          <StatChip>Deck {counts.deck}</StatChip>
          <StatChip>Discard {counts.discard}</StatChip>
          {weak ? <StatChip loss>▼ Weakness {weak}</StatChip> : null}
        </div>
        <BottomBar><PrimaryButton onPress={onDone}>OK · GOT IT</PrimaryButton></BottomBar>
      </DcFrame>
    </div>
  )
}

/** A card at a small cover's size (146 × 204): the full cover scaled down, so its text reads as on the frames. With
 *  `whole`, as tall as the card is at that width (a card being read shows all its text), h the least. */
function SmallCover({ card, w = 146, h = 204, whole, style, children }: { card: string; w?: number; h?: number; whole?: boolean; style?: React.CSSProperties; children?: React.ReactNode }) {
  const k = w / 300
  const inner = useRef<HTMLDivElement>(null)
  const [tall, setTall] = useState(h)
  useLayoutEffect(() => { if (whole && inner.current) setTall(Math.max(h, Math.ceil(inner.current.offsetHeight * k))) }, [whole, h, k, card])
  return (
    <div style={{ position: 'relative', width: w, height: tall, flex: 'none', ...style }}>
      <div style={{ width: w, height: tall, overflow: 'hidden', borderRadius: 6, boxShadow: '4px 4px 0 #000' }}>
        <div ref={inner} style={{ width: 300, transform: `scale(${k})`, transformOrigin: '0 0' }}><CardFace card={faceOf(card, false)} variant="full" sfx={false} /></div>
      </div>
      {children}
    </div>
  )
}

/** It didn't affect you (final_A/dc-pass, Round A 2): ink rays, NOT A SCRATCH!, the Attack stamped ✓ AVOIDED and the
 *  Defense that stopped it, big; then WHY, a line each. With no Defense, the Attack and one line (we don't know which
 *  card's cost decided it, so 2b's COST 0 card isn't drawn). */
export function NotAScratch({ item, heroOf, me, onDone }: { item: HappenedItem; heroOf: (pid: string) => string | undefined; me: string; onDone: () => void }) {
  const [top, setTop] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = document.querySelector('[data-dc="logButton"]')
    setTop(el ? Math.round(el.getBoundingClientRect().bottom + 4) : 0)
  }, [])
  if (top === null || !item.scratch) return null
  const tight = viewH() < 700
  const cw = tight ? 120 : 146, ch = tight ? 172 : 204
  const { attack, defense } = item.scratch
  const attacker = item.by
  return (
    <div role="alertdialog" aria-label="Not a scratch" style={{ position: 'fixed', left: 0, right: 0, top, bottom: 0, zIndex: 58 }}>
      <DcFrame style={{ height: '100%', paddingTop: 0, gap: tight ? 8 : 12 }}>
        <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative', overflow: 'hidden', margin: '0 -12px', background: color.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: tight ? 8 : 14, padding: 12 }}>
          <RaysLayer a="#2b2119" b="#3a2e24" />
          <div style={{ position: 'relative', textAlign: 'center' }}>
            <Shout size={tight ? 40 : 50} style={{ color: '#9fd0f5' }}>NOT A SCRATCH!</Shout>
            <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, color: color.card, marginTop: 4 }}><b style={{ color: color.gold }}>{item.source}</b> didn’t affect you</div>
          </div>
          <div style={{ position: 'relative', display: 'flex', gap: 14, alignItems: 'flex-end', marginTop: defense ? 12 : 0 }}>
            <SmallCover card={attack} w={cw} h={ch} style={{ transform: 'rotate(-6deg)' }}>
              <Stamp ok style={{ top: '44%', fontSize: 26 }}>✓ AVOIDED</Stamp>
            </SmallCover>
            {defense ? (
              <SmallCover card={defense} w={cw} h={ch} style={{ transform: 'rotate(5deg) translateY(-8px)' }}>
                <span style={{ position: 'absolute', top: -12, right: -10, zIndex: 2, background: color.gold, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 14, padding: '1px 4px', lineHeight: 1, color: color.ink }}>YOUR DEFENSE</span>
              </SmallCover>
            ) : null}
          </div>
        </div>
        <SectionLabel note="Nothing in your cards changed">WHY</SectionLabel>
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {defense ? <NewsLine card={faceOf(defense)} {...(heroOf(me) ? { hero: heroOf(me)! } : {})} source={'Your ' + faceOf(defense).name} text="You discarded it to avoid the Attack." tag={['✓ NO EFFECT', 'ok']} /> : null}
          {!tight || !defense ? <NewsLine card={faceOf(attack)} {...(attacker && heroOf(attacker) ? { hero: heroOf(attacker)! } : {})} source={item.source} text={defense ? 'It didn’t reach your cards.' : 'It changed nothing in your cards.'} tag={['✓ AVOIDED', 'ok']} /> : null}
        </div>
        <BottomBar><PrimaryButton onPress={onDone}>OK</PrimaryButton></BottomBar>
      </DcFrame>
    </div>
  )
}

/** Handing over (final_A/dc-pass, Round A 3): the last player's turn in a sheet that flies up from the bar, over the
 *  rack, never over the seats. Their cards stood up with a result tag each, the Power they made, a sentence; a gold
 *  line along the top drains over 7 s (once), then it drops by itself. Tap a card to read it (the clock pauses while
 *  you do), anywhere above the sheet to close it. More cards than fit scroll sideways (design drew four). */
export function TurnRecap({ recap, hero, onDone, ms = 7000 }: { recap: TurnRecapData; hero?: string; onDone: () => void; ms?: number }) {
  const t = useTone()
  const [reading, setReading] = useState<string | null>(null)
  // the clock: ms from when it shows, paused while a card is read (a timer, not the line's animation, which a
  // motion skip can finish early)
  const left = useRef(ms + 320)
  useEffect(() => {
    if (reading) return
    const t0 = performance.now()
    const id = window.setTimeout(onDone, left.current)
    return () => { clearTimeout(id); left.current = Math.max(0, left.current - (performance.now() - t0)) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reading])
  const tight = viewH() < 700
  const w = tight ? 60 : 74, h = tight ? 86 : 106
  const tag = (how: TurnRecapData['cards'][number]['how']): ResultTag =>
    how === 'DEFEATED' ? ['★ DEFEATED', 'gain'] : how === 'SEALED' ? ['⦿ SEALED', 'n'] : ['▲ ' + how, 'gain']
  const cells: { inst: string; tag: ResultTag }[] = [
    ...recap.cards.map(c => ({ inst: c.inst, tag: tag(c.how) })),
    ...(recap.weakness ? [{ inst: recap.weakness, tag: ['▼ GAVE ' + recap.gave.length, 'loss'] as ResultTag }] : []),
  ]
  const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
  return (
    <>
      {/* above the sheet: a tap closes it, or puts a card being read back */}
      <div onClick={() => (reading ? setReading(null) : onDone())} aria-hidden
        style={{ position: 'fixed', inset: 0, zIndex: 42, background: reading ? 'rgba(43,33,25,.72)' : 'rgba(43,33,25,.38)', transition: 'background 200ms' }} />
      <div role="status" data-dc="recap" className="dc-anim dc-rise dc-ease-out"
        style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 43, display: 'flex', flexDirection: 'column', gap: 10, overflow: 'hidden',
          padding: tight ? '14px 12px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 14px)' : '14px 12px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 18px)',
          background: t.band, color: color.card, borderTop: '3px solid ' + color.gold, borderRadius: '18px 18px 0 0', boxShadow: '0 -4px 0 #000', ...mo({ '--d': '320ms', '--y': '100%' }) }}>
        {/* the gold line: drains once over 7 s, paused while a card is read; its end drops the sheet */}
        <div className="dc-anim dc-drain-x dc-ease-linear" aria-hidden
          style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: 4, background: color.gold, animationPlayState: reading ? 'paused' : 'running', ...mo({ '--d': ms + 'ms', '--t': '320ms' }) }} />
        <div aria-hidden style={{ position: 'absolute', top: 6, left: '50%', width: 44, height: 5, marginLeft: -22, borderRadius: 3, background: '#5a4a3a' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {hero ? <span style={{ display: 'inline-flex', flex: 'none' }}><HeroDisc hero={hero as HeroId} size={26} /></span> : null}
          <span style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 24, letterSpacing: '.03em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: color.gold }}>{recap.name.toUpperCase()}’S LAST TURN</span>
          {recap.power !== undefined ? (
            <span style={{ flex: 'none', height: 28, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 10px', boxSizing: 'border-box', borderRadius: 16, border: '2px solid ' + color.ink, background: color.card, color: color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>
              <PowerBurst value="" size={20} noTag />{recap.power} POWER
            </span>
          ) : null}
        </div>
        <div style={{ display: 'flex', gap: tight ? 8 : 10, justifyContent: cells.length >= 4 ? 'space-between' : 'flex-start', overflowX: 'auto', scrollbarWidth: 'none' }}>
          {cells.map(c => (
            <div key={c.inst} role="button" aria-label={'Read ' + faceOf(baseId(c.inst)).name} onClick={() => setReading(c.inst)}
              style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, cursor: 'pointer', opacity: reading === c.inst ? 0.35 : 1 }}>
              <Thumb card={faceOf(baseId(c.inst))} w={w} h={h} />
              <ResultTagView tag={c.tag} />
            </div>
          ))}
        </div>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13, lineHeight: 1.3 }}>{recap.line}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.mutedOnInk }}>
          <span>Tap a card to read it</span><span>Tap above to close ↓</span>
        </div>
      </div>
      {reading ? (
        <div onClick={() => setReading(null)} className="dc-anim dc-fade-in" role="dialog" aria-label={faceOf(baseId(reading)).name}
          style={{ position: 'fixed', left: '50%', top: 'calc(' + safeTop + (tight ? ' + 10px)' : ' + 24px)'), zIndex: 44, transform: 'translateX(-50%) rotate(-2deg)', cursor: 'pointer', ...mo({ '--d': '300ms' }) }}>
          <SmallCover card={baseId(reading)} w={tight ? 210 : 250} h={tight ? 300 : 370} whole />
          <span style={{ position: 'absolute', right: -8, top: -14, zIndex: 2, height: 36, display: 'inline-flex', alignItems: 'center', padding: '0 12px', borderRadius: 18, border: '2px solid ' + color.ink, background: color.card, color: color.ink, boxShadow: '2px 2px 0 ' + color.ink, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>× CLOSE</span>
        </div>
      ) : null}
    </>
  )
}
