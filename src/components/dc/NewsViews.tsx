// What happened at the table, for both sets: the log (read from the seats' row, the ribbon's sheet), the panel that tells
// a player what was done to them, and the recap of what the last player bought. Not from a design round: built from the
// Newsstand's parts at the user's request; the words come from view.ts.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { HappenedItem, LogTurn, OwnBanner, ResultTag, TurnRecapData } from './view'
import { faceOf, newsHead } from './view'
import { CardArt } from './CardArt'
import { CardFace } from './CardFace'
import { CardView } from './Views'
import { BottomBar, PrimaryButton } from './BottomBar'
import { NewsLine, ResultTagView, SectionLabel, Stamp, StatChip, Thumb } from './RoundA'
import { HeroDisc, PowerBurst } from './marks'
import type { HeroId } from './types'
import { DiscardPileMark } from './bnMarks'
import { viewH, viewW } from '../../design/simulate'
import { DcFrame, Pill, RaysLayer, Shout, mo } from './Frame'
import { EdBurst, EdScene, isEd } from './edGround'
import { color, dcWord, font, night } from './tokens'
import { useDcNight } from './night'
import { baseId } from '../../utils/dcLogic'
import { dcCard } from '../../data/dcCards'
import { LogChatTabs } from './emotes/ChatPane'
import { dcAuto } from './sound'
import { LOG_PAGE } from './fullLog'
import { LongPress } from './Rulings'
import type { DcRulesSet } from '../../data/dcRulings'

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
export function LogRows({ turns, onCard, onLongCard, light, disc, heroOf, mark }: { turns: LogTurn[]; onCard: (inst: string) => void; light?: boolean
  /** a press held on a row's card: it opens in full with its rulings up (the card lookup) */
  onLongCard?: (inst: string) => void
  /** War of Light's move grades: the mark on a row (by its log entry), or on a turn's heading (by its turn entry) */
  mark?: LogMark
  /** the Rework: the player's seat disc beside each row, in place of the card's picture */
  disc?: (pid: string) => React.ReactNode
  /** a player's hero, for the discs on design's lines (Round A 4) */
  heroOf?: (pid: string) => string | undefined }) {
  const t = useTone(light)
  if (!turns.length) return <div style={{ padding: 24, textAlign: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 14, color: t.dot }}>Nothing has happened yet.</div>
  if (!disc && heroOf) return <NewsLogRows turns={turns} onCard={onCard} onLongCard={onLongCard} heroOf={heroOf} mark={mark} />
  return (
    <>
      {turns.map(turn => (
        <div key={turn.n} style={{ display: 'flex', flexDirection: 'column' }}>
          {/* a pixel above the top, and its shadow above that: a phone's rounding left a hairline over it where the rows
              scrolling under showed through */}
          <div style={{ position: 'sticky', top: -1, zIndex: 1, background: t.band, boxShadow: '0 -6px 0 ' + t.band, padding: '9px 0 4px', borderBottom: '1.5px solid ' + t.edge, fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', color: t.edge, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            ▶ {turn.title}{mark?.turn(turn.n) ? <span style={{ display: 'inline-flex', verticalAlign: 'middle', marginLeft: 6 }}>{mark.turn(turn.n)}</span> : null}
          </div>
          {turn.rows.map(r => {
            const press = r.card ? () => onCard(r.card!) : undefined
            return (
              <LongPress key={r.n} onLong={r.card && onLongCard ? () => onLongCard(r.card!) : undefined}><div role={press ? 'button' : undefined} onClick={press} style={{ display: 'flex', alignItems: 'center', gap: 9, minHeight: 44, padding: '4px 0', borderBottom: '1px solid ' + t.line, cursor: press ? 'pointer' : undefined }}>
                {disc && r.by ? <span style={{ flex: 'none', width: 34, display: 'flex', justifyContent: 'center' }}>{disc(r.by)}</span> : <RowArt inst={r.card} edge={t.text} dot={t.dot} />}
                <div style={{ flex: 1, minWidth: 0, fontFamily: font.body, fontWeight: 700, fontSize: 14, lineHeight: 1.22, color: t.text }}>{r.line}</div>
                {mark?.row(r.n) ?? null}
                {press ? <span aria-hidden style={{ flex: 'none', fontFamily: font.display, fontSize: 18, color: t.edge }}>›</span> : null}
              </div></LongPress>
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
function NewsLogRows({ turns, onCard, onLongCard, heroOf, mark }: { turns: LogTurn[]; onCard: (inst: string) => void; onLongCard?: (inst: string) => void; heroOf: (pid: string) => string | undefined; mark?: LogMark }) {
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
              {/* ending the turn has no row of its own: its mark sits on the heading */}
              {mark?.turn(turn.n) ?? null}
              {turn.power !== undefined ? <span style={{ marginLeft: 'auto', flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 11.5, whiteSpace: 'nowrap', color: turn.now ? color.ink : color.muted }}>{turn.now ? 'NOW · ' : ''}{turn.power} POWER</span> : null}
            </div>
            {turn.rows.map(r => {
              const by = r.srcBy ? heroOf(r.srcBy) : undefined
              const line = (
                <NewsLine key={r.n} small card={r.card ? faceOf(baseId(r.card)) : undefined} {...(by ? { hero: by } : {})} source={r.src ?? ''} text={r.text ?? r.line}
                  {...(r.tag ? { tag: r.tag } : {})} {...(r.card ? { onPress: () => onCard(r.card!) } : {})} />
              )
              const m = mark?.row(r.n)
              // the mark on the card's corner, as a chess board marks the piece moved
              const row = m ? <div key={r.n} style={{ position: 'relative' }}>{line}<span style={{ position: 'absolute', left: 24, top: 1, pointerEvents: 'none', display: 'flex' }}>{m}</span></div> : line
              return r.card && onLongCard ? <LongPress key={r.n} onLong={() => onLongCard(r.card!)}>{row}</LongPress> : row
            })}
          </div>
        )
      })}
    </>
  )
}

/** Marks for the log's rows and turn headings (War of Light's move grades). */
export interface LogMark { row: (n: number) => React.ReactNode; turn: (n: number) => React.ReactNode }

/** The log's foot when there is more of the game: SHOW 30 EARLIER TURNS. */
function EarlierTurns({ left, onMore, ink }: { left: number; onMore: () => void; ink: string }) {
  return (
    <button type="button" data-dc="earlierTurns" data-sfx="tap" onClick={onMore}
      style={{ display: 'block', width: '100%', minHeight: 44, marginTop: 12, border: '2px dashed ' + ink, borderRadius: 6, background: 'transparent', color: ink,
        fontFamily: font.display, fontSize: 18, letterSpacing: '.05em', cursor: 'pointer' }}>
      SHOW {Math.min(LOG_PAGE, left)} EARLIER TURNS
    </button>
  )
}

/** The log as its own sheet, from the LOG button beside the seats, on any screen. With heroOf, design's (Round A 4):
 *  a cream sheet from under the seats, THE LOG · Newest first · ×, the lines, BACK TO THE TABLE in the bar; table
 *  talk keeps its LOG | CHAT tabs in the sheet's head (final_A/dc-chat: the log and the chat are one sheet). */
export function LogSheet({ turns, onClose, chat, disc, heroOf, mark, earlier, set }: { turns: LogTurn[]; onClose: () => void
  mark?: LogMark
  /** the table's set, for a card's rulings (the card lookup) */
  set?: DcRulesSet
  /** the game's earlier turns not shown yet (the LOG holds the whole game, a page at a time): a button for more */
  earlier?: { left: number; onMore: () => void }
  disc?: (pid: string) => React.ReactNode
  heroOf?: (pid: string) => string | undefined
  /** table talk (final_A/dc-chat §5): the sheet gains LOG | CHAT tabs, light by day, from the strip's bottom + 8 */
  chat?: { tab: 'log' | 'chat'; onTab: (t: 'log' | 'chat') => void; unread: number; pane: React.ReactNode } }) {
  const t = useTone(!!chat)
  const [reading, setReading] = useState<string | null>(null)
  // a card opened by a long press comes with its rulings up
  const [rulings, setRulings] = useState(false)
  const read = (inst: string) => { setRulings(false); setReading(inst) }
  const readLong = (inst: string) => { setRulings(true); setReading(inst) }
  const [top, setTop] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = document.querySelector('[data-dc="logButton"]')
    setTop(el ? Math.round(el.getBoundingClientRect().bottom + 4) : 0)
  }, [])
  if (reading) {
    const face = faceOf(reading, false)
    return <div style={{ position: 'fixed', inset: 0, zIndex: 64 }}><CardView card={face} where="FROM THE LOG" power={0} onBack={() => setReading(null)}
      rulings={{ set, open: rulings, onOpen: () => setRulings(true), onClose: () => setRulings(false) }} /></div>
  }
  if (heroOf && !disc) {
    if (top === null) return null
    const x = <button data-sfx="sheetClose" onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, flex: 'none', border: 0, background: 'transparent', color: color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 24, cursor: 'pointer' }}>×</button>
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 63 }}>
        <div aria-hidden data-sfx="sheetClose" onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(43,33,25,.72)' }} />
        <div role="dialog" aria-label={chat?.tab === 'chat' ? 'Chat' : 'The log'} className="dc-anim dc-rise dc-ease-out"
          style={{ position: 'absolute', left: 0, right: 0, top, bottom: chat?.tab === 'chat' ? 0 : 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 76px)', background: color.card, color: color.ink,
            border: '2.5px solid ' + color.ink, borderBottom: 0, borderRadius: '12px 12px 0 0', boxShadow: '0 -3px 0 ' + color.ink, padding: '6px 10px 0', display: 'flex', flexDirection: 'column', overflow: 'hidden', ...mo({ '--d': '220ms', '--y': '-24px' }) }}>
          <div style={{ flex: 'none', height: 44, display: 'flex', alignItems: 'center', gap: 8 }}>
            {chat ? <div style={{ flex: 1, minWidth: 0 }}><LogChatTabs tab={chat.tab} onTab={chat.onTab} unread={chat.unread} /></div> : <span style={{ fontFamily: font.display, fontSize: 24, letterSpacing: '.04em', lineHeight: 1 }}>THE LOG</span>}
            {chat?.tab !== 'chat' ? <span style={{ marginLeft: chat ? 0 : 'auto', flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted, whiteSpace: 'nowrap' }}>Newest first</span> : null}
            {x}
          </div>
          {chat?.tab === 'chat' ? chat.pane : (
            <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative' }}>
              <div style={{ height: '100%', overflowY: 'auto', overflowX: 'hidden', overscrollBehaviorX: 'none', touchAction: 'pan-y', margin: '0 -10px', padding: '0 10px 24px' }}>
                <LogRows turns={turns} onCard={read} onLongCard={readLong} light heroOf={heroOf} mark={mark} />
                {earlier ? <EarlierTurns {...earlier} ink={color.ink} /> : null}
              </div>
              <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 40, background: 'linear-gradient(to top, ' + color.card + ', rgba(246,238,219,0))', pointerEvents: 'none' }} />
            </div>
          )}
        </div>
        {chat?.tab === 'chat' ? null : <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 1, padding: '0 12px' }}><BottomBar><PrimaryButton sfx="sheetClose" onPress={onClose}>BACK TO THE TABLE</PrimaryButton></BottomBar></div>}
      </div>
    )
  }
  const ink = chat ? t.text : color.card
  const close = <button data-sfx="sheetClose" onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, flex: 'none', border: '2px solid ' + ink, borderRadius: '50%', background: 'transparent', color: ink, fontFamily: font.body, fontWeight: 700, fontSize: 20, cursor: 'pointer' }}>✕</button>
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 63 }}>
      {/* with table talk the strip stays above the scrim, so a sender is always seen (final_A/dc-chat §8) */}
      <div aria-hidden data-sfx="sheetClose" onClick={onClose} style={{ position: 'absolute', inset: 0, ...(chat ? { top: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 46px)' } : {}), background: chat ? 'rgba(11,8,6,.35)' : 'rgba(0,0,0,.45)' }} />
      <div role="dialog" aria-label={chat?.tab === 'chat' ? 'Chat' : 'What has happened'} className="dc-anim dc-rise dc-ease-out"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + ' + (chat ? 54 : 47) + 'px)', background: t.band, color: ink,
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
            <LogRows turns={turns} onCard={read} onLongCard={readLong} light={!!chat} disc={disc} mark={mark} />
            {earlier ? <EarlierTurns {...earlier} ink={ink} /> : null}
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
  const [away, setAway] = useState(false)
  const dark = useDcNight()
  const newsKey = items.map(x => x.n).join(',')
  const hit = newsHead(items).title === 'YOU WERE HIT!'
  useEffect(() => { dcAuto(hit ? 'newsHit' : 'newsItem', 'news:' + newsKey) }, [newsKey, hit])
  if (reading) return <div style={{ position: 'fixed', inset: 0, zIndex: 58 }}><CardView card={faceOf(reading, false)} where="WHAT HAPPENED TO YOU" power={0} onBack={() => setReading(null)} /></div>
  if (away) return <BackPill label="▶ WHAT HAPPENED TO YOU" onPress={() => setAway(false)} />
  const tight = viewH() < 700, tall = viewH() >= 900
  // no two lines for one log entry, whatever the list was built from
  items = items.filter((x, i) => items.findIndex(y => y.n === x.n) === i)
  const head = newsHead(items)
  const sources = [...new Set(items.map(x => x.source).filter(Boolean))]
  const first = items.find(x => x.srcCard)
  const one = items.length === 1 ? items[0] : null
  const weak = items.filter(x => x.tag?.[0] === '▼ WEAKNESS').length
  // what the card meant to do, once for each source card: its words under the header
  const meant = items.find(x => x.meant)?.meant
  const words = (list: string[]) => list.map((s, i) => <span key={s}>{i ? (i === list.length - 1 ? ' and ' : ', ') : ''}<b style={{ color: color.gold }}>{s}</b></span>)
  const shoutSize = (tight ? 38 : tall ? 52 : 46) * (head.title.length > 17 ? 0.7 : head.title.length > 13 ? 0.82 : 1)
  // the whole phone, over the seats and whatever takeover is under it (the user, 2026-11-14)
  return (
    <div role="alertdialog" aria-label="What happened to you" data-dc-news="" style={{ position: 'fixed', inset: 0, zIndex: 58 }}>
      <DcFrame style={{ height: '100%', gap: tight ? 8 : 12 }}>
        <div style={{ flex: 'none', display: 'flex', margin: '2px 0 0' }}><Pill sfx="look" onPress={() => setAway(true)}>← Look at the table</Pill></div>
        <div style={{ flex: 'none', position: 'relative', overflow: 'hidden', margin: '0 -12px', minHeight: (tight ? 112 : tall ? 150 : 136) + (isEd() ? 24 : 0), display: 'flex', alignItems: 'center', gap: 14, padding: isEd() ? '24px 14px 14px' : '10px 14px', background: color.ink, color: color.card }}>
          <RaysLayer a={head.a} b={head.b} />
          {isEd() ? <EdScene label={head.own ? 'What you did' : 'What happened to you'} tag={items.length > 1 ? items.length + ' THINGS' : ''} fan="50%" /> : null}
          {first?.srcCard ? <div style={{ position: 'relative', flex: 'none' }}><Thumb card={faceOf(first.srcCard)} w={(tight ? 62 : tall ? 82 : 72) + (isEd() ? 14 : 0)} h={(tight ? 88 : tall ? 116 : 102) + (isEd() ? 20 : 0)} style={{ transform: 'rotate(-5deg)', boxShadow: '4px 4px 0 #000' }} /></div> : null}
          <div style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Shout size={shoutSize}>{head.title}</Shout>
            <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, lineHeight: 1.3, color: color.card }}>
              {one ? <>{words([one.source || 'Their card'])}{one.turn && !head.own ? ` · while it was ${one.turn}’s turn` : ''}</> : <>{words(sources)} · {items.length} things happened to your cards</>}
            </div>
            {meant ? <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.3, color: color.mutedOnInk }}>{head.own ? '' : 'Meant to: '}{meant.replace(/^./, c => c.toLowerCase())}</div> : null}
          </div>
        </div>
        <SectionLabel light={dark} note="Oldest first · also in the log">{head.own ? 'WHAT YOU DID' : 'WHAT HAPPENED TO YOU'} · {items.length}</SectionLabel>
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
                <Stamp ok={one.tag[1] === 'gain'} style={{ fontSize: 17, padding: '2px 5px 0', maxWidth: 124 }}>{one.tag[0].replace(/^[^A-Z]+/, '')}!</Stamp>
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
        <BottomBar><PrimaryButton sfx="ok" onPress={onDone}>OK · GOT IT</PrimaryButton></BottomBar>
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
  const dark = useDcNight()
  const has = !!item.scratch
  useEffect(() => { if (has) dcAuto('notAScratch', 'scratch:' + item.n) }, [has, item.n])
  if (!item.scratch) return null
  const tight = viewH() < 700
  const cw = (tight ? 120 : 146) + (isEd() && !tight ? 14 : 0), ch = Math.round(cw * 1.4)
  const { attack, defense, meant, why } = item.scratch
  const attacker = item.by
  // the whole phone, over the seats and whatever takeover is under it (the user, 2026-11-14)
  return (
    <div role="alertdialog" aria-label="Not a scratch" data-dc-news="" style={{ position: 'fixed', inset: 0, zIndex: 58 }}>
      <DcFrame topBand={!isEd()} style={{ height: '100%', gap: tight ? 8 : 12, paddingTop: 0 }}>
        <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative', overflow: 'hidden', margin: '0 -12px', background: color.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: tight ? 8 : 14, padding: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 12px) 12px 12px' }}>
          <RaysLayer a={isEd() ? '#0f2c3f' : '#2b2119'} b={isEd() ? '#1f5a78' : '#3a2e24'} />
          {isEd() ? <EdScene label="Avoided" tag="NO EFFECT" fan="30%" /> : null}
          <div style={{ position: 'relative', textAlign: 'center' }}>
            {isEd() ? <EdBurst pad={tight ? 8 : 12} fill="rgba(8,30,48,.75)" ring="#9fd0f5"><Shout size={tight ? 40 : 50} className="dc-anim dc-slam dc-ease-snap" style={{ color: '#9fd0f5', ...mo({ '--d': '260ms', '--t': '120ms', '--k': 1.8, '--ra': '-6deg', '--rb': '-1deg' }) }}>NOT A SCRATCH!</Shout></EdBurst> : <Shout size={tight ? 40 : 50} className="dc-anim dc-slam dc-ease-snap" style={{ color: '#9fd0f5', ...mo({ '--d': '260ms', '--t': '120ms', '--k': 1.8, '--ra': '-6deg', '--rb': '-1deg' }) }}>NOT A SCRATCH!</Shout>}
            <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, color: color.card, marginTop: 4 }}><b style={{ color: color.gold }}>{item.source}</b> didn’t affect you</div>
            {meant ? (
              <div style={{ margin: '8px auto 0', maxWidth: 330, fontFamily: font.body, fontWeight: 600, fontSize: tight ? 12 : 13.5, lineHeight: 1.3, color: color.mutedOnInk }}>
                <span style={{ fontFamily: font.display, fontWeight: 400, letterSpacing: '.05em', color: color.card }}>IT WAS MEANT TO · </span>{meant.replace(/^./, c => c.toLowerCase())}
              </div>
            ) : null}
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
        <SectionLabel light={dark} note="Nothing in your cards changed">WHY</SectionLabel>
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {defense ? <NewsLine card={faceOf(defense)} {...(heroOf(me) ? { hero: heroOf(me)! } : {})} source={'Your ' + faceOf(defense).name} text={why ?? 'You discarded it to avoid the Attack.'} tag={['✓ NO EFFECT', 'ok']} /> : null}
          {!tight || !defense ? <NewsLine card={faceOf(attack)} {...(attacker && heroOf(attacker) ? { hero: heroOf(attacker)! } : {})} source={item.source} text={defense ? 'It didn’t reach your cards.' : (why ?? 'It changed nothing in your cards.')} tag={['✓ AVOIDED', 'ok']} /> : null}
        </div>
        <BottomBar><PrimaryButton sfx="ok" onPress={onDone}>OK</PrimaryButton></BottomBar>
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
  useEffect(() => {
    dcAuto('recap', 'recap:' + recap.name + recap.cards.map(c => c.inst).join(','))
    const ids = recap.cards.map((_, i) => window.setTimeout(() => dcAuto('recapTag', 'recapTag:' + i + recap.cards.map(x => x.inst).join(',')), 420 + i * 160))
    return () => ids.forEach(clearTimeout)
  }, [recap])
  // the clock: ms from when it shows, paused while a card is read (a timer, not the line's animation, which a
  // motion skip can finish early). The user's call (2026-11-14): the recap, unlike the other screens, goes by itself.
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
  const safeTop = 'var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px)))'
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 42, pointerEvents: 'none' }}>
      {/* above the sheet: a tap closes it, or puts a card being read back */}
      <div data-sfx="sheetClose" onClick={() => (reading ? setReading(null) : onDone())} aria-hidden
        style={{ pointerEvents: 'auto', position: 'fixed', inset: 0, zIndex: 42, background: reading ? 'rgba(43,33,25,.72)' : 'rgba(43,33,25,.38)', transition: 'background 200ms' }} />
      <div role="status" data-dc="recap" className="dc-anim dc-rise dc-ease-out"
        style={{ pointerEvents: 'auto', position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 43, display: 'flex', flexDirection: 'column', gap: 10, overflow: 'hidden',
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
            <div key={c.inst} data-sfx="cardOpen" role="button" aria-label={'Read ' + faceOf(baseId(c.inst)).name} onClick={() => setReading(c.inst)}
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
        <div data-sfx="cardClose" onClick={() => setReading(null)} className="dc-anim dc-fade-in" role="dialog" aria-label={faceOf(baseId(reading)).name}
          style={{ position: 'fixed', left: '50%', top: 'calc(' + safeTop + (tight ? ' + 10px)' : ' + 24px)'), zIndex: 44, transform: 'translateX(-50%) rotate(-2deg)', cursor: 'pointer', ...mo({ '--d': '300ms' }) }}>
          <SmallCover card={baseId(reading)} w={tight ? 210 : 250} h={tight ? 300 : 370} whole />
          <span style={{ position: 'absolute', right: -8, top: -14, zIndex: 2, height: 36, display: 'inline-flex', alignItems: 'center', padding: '0 12px', borderRadius: 18, border: '2px solid ' + color.ink, background: color.card, color: color.ink, boxShadow: '2px 2px 0 ' + color.ink, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>× CLOSE</span>
        </div>
      ) : null}
    </div>
  )
}

/** One card shown to everyone, as the shown screen needs it (a 'show' log entry). */
export interface ShownCard { n: number; card: string; by: string; note?: string; from?: string }

/** A group's result on the hands-shown screen (5a): the cards that count for the card's rule. Sinestro and Parallax:
 *  discard that many; Nekron: destroy one; any other: how many count; none: no effect. */
function handsTag(source: string, marked: number, mark: string): ResultTag {
  if (!marked) return ['✓ NO EFFECT', 'ok']
  if (source === 'sinestro' || source === 'parallax') return ['▼ DISCARD ' + marked, 'loss']
  if (source === 'bnNekron') return ['▼ DESTROY 1', 'loss']
  return ['■ ' + marked + ' ' + mark.toUpperCase(), 'n']
}

/** A top card's result tag (5b), read from the engine's note: +N POWER, DISCARDED, WEAKNESS, DRAWN. */
function topTag(note?: string): ResultTag | undefined {
  if (!note) return undefined
  const pw = note.match(/\+(\d+) Power/)
  if (/gains? (a |\d )?Weakness/.test(note)) return ['▼ WEAKNESS', 'loss']
  if (pw) return ['+' + pw[1] + ' ' + dcWord('POWER'), 'gain']
  if (/drawn|Into the hand/i.test(note)) return ['▲ DRAWN', 'gain']
  if (/destroyed/i.test(note)) return ['✕ DESTROYED', 'loss']
  if (/discarded/i.test(note)) return ['▼ DISCARDED', 'loss']
  return undefined
}

/** Cards shown to everyone (final_A/dc-pass, Round A 5), on every phone, under the seats until OK. A hand shown (5a):
 *  HANDS SHOWN! with the card that asked, then a group a player (yours first), the cards that count ringed gold with a
 *  ✓ strip, the group's result tag; the bar goes on to your choice when there is one. A top card (5b): TOP CARD! on ink
 *  rays, the card big, and the news line saying what came of it. More than one top card (X-Ray Vision) sit side by
 *  side, smaller, a line each (ours: design drew one). */
export function ShownScreen({ source, sourceBy, firstAppearance, cards, me, nameOf, heroOf, choice, onDone }: {
  source: string; sourceBy?: string; firstAppearance?: boolean; cards: ShownCard[]; me: string
  nameOf: (pid: string) => string; heroOf: (pid: string) => string | undefined
  /** your choice that comes next (the bar's words), if any */
  choice?: string; onDone: () => void
}) {
  // (2026-11-08 it went by itself; since 2026-11-14 it waits for OK, as every screen does)
  // every screen waits for OK now (the user, 2026-11-14: two of them auto-dismissing blinked from one to the next)
  // the whole phone, over the seats and whatever takeover is under it (the user, 2026-11-14)
  const tight = viewH() < 700
  const src = faceOf(source)
  const whose = (pid: string) => (pid === me ? 'your' : nameOf(pid) + '’s')
  const srcName = firstAppearance ? src.name + '’s ' + dcWord('First Appearance') : sourceBy ? (sourceBy === me ? 'Your ' : nameOf(sourceBy) + '’s ') + src.name : src.name
  const hands = cards.some(c => c.from === 'hand')
  const shownKey = cards.map(c => c.n).join(',')
  useEffect(() => { dcAuto(hands ? 'shownHands' : 'shownTop', 'shown:' + shownKey) }, [hands, shownKey])
  const button = <BottomBar><PrimaryButton sfx="ok" onPress={onDone}>{choice ? choice + ' →' : 'OK · CARRY ON'}</PrimaryButton></BottomBar>
  const frame = (body: React.ReactNode) => (
    <div role="alertdialog" aria-label={hands ? 'Hands shown' : 'Top card'} data-dc-show="" style={{ position: 'fixed', inset: 0, zIndex: 60 }}>
      <DcFrame topBand={!isEd()} style={{ height: '100%', gap: tight ? 8 : 10, paddingTop: 0 }}>{body}{button}</DcFrame>
    </div>
  )
  if (hands) {
    const owners = [...new Set(cards.map(c => c.by))].sort((a, b) => (a === me ? -1 : b === me ? 1 : 0))
    // five across, growing with the phone (design: 56 × 78 at 390, 52 × 74 at 375)
    const w = Math.max(52, Math.min(84, Math.floor((viewW() - 24 - 4 * 6) / 5) - 10)), h = Math.round(w * 1.4)
    const rule = firstAppearance ? (dcCard(baseId(source)).firstAppearance ?? '') : ''
    return frame(
      <>
        <div style={{ flex: 'none', position: 'relative', overflow: 'hidden', margin: '0 -12px', minHeight: tight ? 92 : 112, background: color.ink, color: color.card, padding: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 12px) 12px 12px', display: 'flex', gap: 12, alignItems: 'center' }}>
          <RaysLayer a={isEd() ? '#12372a' : '#2b2119'} b={isEd() ? '#1b4d39' : '#3a2e24'} />
          {isEd() ? <EdScene label="Shown" fan="50%" /> : null}
          <Thumb card={src} w={tight ? 52 : 62} h={tight ? 74 : 88} style={{ position: 'relative', transform: 'rotate(-5deg)', boxShadow: '4px 4px 0 #000' }} />
          <div style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Shout size={tight ? 36 : 44}>HANDS SHOWN!</Shout>
            <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, lineHeight: 1.3, color: color.card }}><b style={{ color: color.gold }}>{srcName}</b>{rule ? ' · ' + rule.replace(/^./, c => c.toLowerCase()).replace(/\.$/, '') : ''}</div>
          </div>
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: tight ? 8 : 10 }}>
          {owners.map(o => {
            const mine = cards.filter(c => c.by === o)
            const marked = mine.filter(c => c.note)
            const hero = heroOf(o)
            return (
              <div key={o} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {hero ? <span style={{ display: 'inline-flex', flex: 'none' }}><HeroDisc hero={hero as HeroId} size={24} /></span> : null}
                  <span style={{ fontFamily: font.display, fontSize: 20, letterSpacing: '.03em', lineHeight: 1 }}>{o === me ? 'YOU' : nameOf(o).toUpperCase()}</span>
                  {o === me ? <span style={{ marginLeft: 4, height: 18, display: 'inline-flex', alignItems: 'center', padding: '0 5px', border: '1.5px solid ' + color.ink, borderRadius: 3, fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.05em' }}>YOU</span> : null}
                  <span style={{ marginLeft: 'auto' }}><ResultTagView tag={handsTag(baseId(source), marked.length, marked[0]?.note ?? '')} /></span>
                </div>
                <div style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none' }}>
                  {mine.map(c => (
                    <div key={c.n} style={{ position: 'relative', flex: 'none', borderRadius: 4, boxShadow: c.note ? '0 0 0 2.5px ' + color.gold : undefined }}>
                      <Thumb card={faceOf(baseId(c.card))} w={w} h={h} />
                      {c.note ? <span style={{ position: 'absolute', left: -2, right: -2, bottom: -2, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '0 0 4px 4px', border: '2px solid ' + color.ink, background: color.gold, color: color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.05em', whiteSpace: 'nowrap', overflow: 'hidden' }}>✓ {c.note.toUpperCase()}</span> : null}
                    </div>
                  ))}
                </div>
                {o === me && choice ? <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted }}>You pick which, next</div> : null}
              </div>
            )
          })}
        </div>
      </>,
    )
  }
  // a top card (or a few: X-Ray Vision), big on ink rays
  const owners = [...new Set(cards.map(c => c.by))]
  const deck = cards[0]?.from === 'mainDeck' ? 'the main deck' : owners.length === 1 ? whose(owners[0]) + ' deck' : 'each foe’s deck'
  const n = cards.length
  // design: 200 wide at 390; grows with the phone, smaller on a short one
  const cw = n === 1 ? (tight ? 170 : Math.min(260, Math.round(viewW() * 0.52), Math.round((viewH() - 420) / 1.45))) : Math.min(tight ? 120 : 160, Math.floor((viewW() - 24 - 12 * (n - 1)) / n))
  const ch = Math.round(cw * 1.45)
  return frame(
    <>
      <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative', overflow: 'hidden', margin: '0 -12px', background: color.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 12px) 12px 12px' }}>
        <RaysLayer a={isEd() ? '#12372a' : '#2b2119'} b={isEd() ? '#1b4d39' : '#3a2e24'} />
        {isEd() ? <EdScene label="Top card" fan="30%" /> : null}
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textAlign: 'center' }}>
          <Shout size={tight ? 38 : 44}>{n > 1 ? 'TOP CARDS!' : 'TOP CARD!'}</Shout>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, color: color.card }}>{srcName} turned over the top of {deck}</div>
        </div>
        <div style={{ position: 'relative', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          {cards.map((c, i) => (
            <div key={c.n} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              {n > 1 ? <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11.5, letterSpacing: '.05em', color: color.mutedOnInk }}>{c.by === me ? 'YOURS' : nameOf(c.by).toUpperCase() + '’S'}</span> : null}
              <SmallCover card={baseId(c.card)} w={cw} h={ch} style={{ transform: 'rotate(' + (n === 1 ? -2 : i % 2 ? 2 : -2) + 'deg)' }} />
            </div>
          ))}
        </div>
      </div>
      <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 6, maxHeight: tight ? 150 : 200, overflowY: 'auto' }}>
        {cards.filter(c => c.note).map(c => {
          const hero = sourceBy ? heroOf(sourceBy) : undefined
          const tag = topTag(c.note)
          return <NewsLine key={c.n} card={src} {...(hero ? { hero } : {})} source={srcName} text={(n > 1 ? (c.by === me ? 'Yours: ' : nameOf(c.by) + '’s: ') : '') + faceOf(baseId(c.card)).name + ' · ' + c.note}
            {...(tag ? { tag } : {})} />
        })}
      </div>
    </>,
  )
}

/** How long your own turn's pill stays (ms): then it goes by itself. */
const OWN_BANNER_MS = 2200

/** Your own turn's news (the user, 2026-11-14): a small pill, one line (a mark, the headline, the card), just above the
 *  bottom bar, for what your own cards did with your cards where the motion layer says nothing (a card back from your
 *  discard pile, a Dredge, a Cycle, a card under your deck). It blocks nothing: only the pill takes a tap (which closes
 *  it), and it goes by itself. */
export function OwnNewsBanner({ banner, onDone }: { banner: OwnBanner; onDone: () => void }) {
  useEffect(() => { dcAuto('ownPill', 'own:' + banner.key) }, [banner])
  useEffect(() => {
    const id = window.setTimeout(onDone, OWN_BANNER_MS)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div data-dc-own-news="" style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 64px)', zIndex: 57, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <button role="status" aria-live="polite" aria-label={banner.title + ' ' + banner.line} onClick={onDone} className="dc-anim dc-slam dc-ease-snap"
        style={{ pointerEvents: 'auto', maxWidth: '100%', height: 32, boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', gap: 7, padding: '0 12px 0 8px',
          background: banner.a, color: color.card, border: '2px solid ' + color.ink, borderRadius: 16, boxShadow: '2px 2px 0 #000', cursor: 'pointer', ...mo({ '--d': '220ms', '--k': 0.6, '--ra': '0deg', '--rb': '0deg' }) }}>
        <i aria-hidden style={{ flex: 'none', width: 12, height: 12, borderRadius: '50%', background: color.gold, border: '2px solid ' + color.ink, boxSizing: 'border-box' }} />
        <span style={{ flex: 'none', fontFamily: font.display, fontSize: 16, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', paddingTop: 2 }}>{banner.title}</span>
        {banner.name ? <span style={{ minWidth: 0, fontFamily: font.body, fontWeight: 700, fontSize: 12.5, color: color.gold, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{banner.name}</span> : null}
      </button>
    </div>
  )
}

/** A pill over the table that brings a news sheet back after ← Look at the table. */
function BackPill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <div style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 82px)', zIndex: 58, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <button data-sfx="callBack" onClick={onPress} className="dc-anim dc-rise dc-ease-out" style={{ pointerEvents: 'auto', minHeight: 44, padding: '0 16px', background: color.alarm, color: color.white, border: '2.5px solid ' + color.ink, borderRadius: 24,
        boxShadow: '3px 3px 0 #000', fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', whiteSpace: 'nowrap', cursor: 'pointer' }}>{label}</button>
    </div>
  )
}
