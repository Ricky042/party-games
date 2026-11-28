// Which of the screen's anchors (data-dc, or data-hint where motion mustn't see them) the Champion's first choice is
// made on, page by page. A name that isn't on the page simply rings nothing.
import type { HintSpot } from '../../utils/dc/ml/advice'

export type HintPage =
  | { on: 'hand'
    /** the TAP bar's pill for an ability, and the ability whose note is open ('cmd' for your commander's) */
    pill: (ability: string) => string | undefined; open?: string }
  | { on: 'rack' }
  /** a card read in full, with where it was opened from */
  | { on: 'zoom'; zoom: { inst: string; from: string; index?: number; owner?: string }; slot: number }
  /** your discard pile, opened over the hand */
  | { on: 'pile' }
  /** a question a card asks; `tab`: the tab a card is under, where the cards are split over tabs */
  | { on: 'answer'; tab?: (inst: string) => string | undefined }

export function hintAnchors(spot: HintSpot, page: HintPage): string[] {
  if (page.on === 'answer') {
    switch (spot.at) {
      case 'pick': {
        // an open tab carries no name, so this rings the card's tab only while it is shut
        const tab = page.tab?.(spot.inst)
        return ['hand:' + spot.inst, ...(tab ? ['choicetab:' + tab] : [])]
      }
      case 'defense': return ['defense:' + spot.inst]
      case 'option': return ['option:' + spot.id]
      case 'stop': return [spot.how === 'take' ? 'takeIt' : spot.how]
      default: return []
    }
  }
  if (page.on === 'rack') {
    switch (spot.at) {
      case 'lineUp': return ['lineUp:' + spot.slot]
      case 'kick': return ['kick']
      case 'sv': return ['superVillain']
      case 'cycle': return ['cycle']
      case 'end': return ['endTurn']
      case 'hand': case 'cmd': case 'ability': case 'pile': return ['yourHand']
      // a foe's Crypt is opened from their token
      case 'crypt': return [spot.own ? 'yourHand' : 'seat:' + spot.owner]
      default: return []
    }
  }
  if (page.on === 'hand') {
    switch (spot.at) {
      case 'hand': return ['hand:' + spot.inst]
      case 'cmd': return [page.open === 'cmd' ? 'trayAct' : 'cmd']
      case 'ability': {
        if (spot.key.startsWith('dredge:')) return ['discard']
        if (page.open === spot.key) return ['trayAct']
        const pill = page.pill(spot.key)
        return pill ? ['tap:' + pill] : []
      }
      case 'pile': return ['discard']
      case 'lineUp': case 'kick': case 'sv': case 'cycle': case 'end': return ['toRack']
      case 'crypt': return [spot.own ? 'crypt' : 'seat:' + spot.owner]
      default: return []
    }
  }
  if (page.on === 'pile') {
    if (spot.at === 'pile') return ['pile:' + spot.inst]
    if (spot.at === 'ability' && spot.key.startsWith('dredge:')) return ['pile:' + spot.key.slice('dredge:'.length)]
    // it's not in the pile: the way back
    return ['pileClose']
  }
  // a card in full: its button, when the card is the one advised
  const z = page.zoom
  const here = (spot.at === 'hand' && z.from === 'hand' && z.inst === spot.inst)
    || (spot.at === 'lineUp' && z.from === 'lineUp' && (z.index ?? page.slot) === spot.slot)
    || (spot.at === 'kick' && z.from === 'kick')
    || (spot.at === 'sv' && z.from === 'superVillain')
    || (spot.at === 'crypt' && z.from === 'crypt' && z.owner === spot.owner && z.inst === spot.inst)
    // your commander, opened in full from its place by the hand: its CALL / USE
    || (spot.at === 'cmd' && z.from === 'cmd')
  return here ? ['action'] : []
}

/** Anchors that are a box around their button: the ring goes on the button. */
const WRAPPERS = new Set(['toRack', 'yourHand', 'action'])

/** The CSS that rings those anchors. */
export function hintRing(names: readonly string[], colour: string): string {
  if (!names.length) return ''
  const selectors = names.flatMap(n => {
    const q = n.replace(/["\\]/g, '\\$&')
    return [`[data-dc="${q}"]`, `[data-hint="${q}"]`].map(s => (WRAPPERS.has(n) ? s + ' > button' : s))
  })
  // an outline only: it takes no room, and leaves the element's own motion alone
  // drawn inside the element, so a scrolling box doesn't cut it off
  return `${selectors.join(',')}{outline:4px solid ${colour} !important;outline-offset:-4px;}`
}
