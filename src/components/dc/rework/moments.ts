// The Rework's moments that a toast says in words (README §3, Toast; §7): a flip (yours, or someone else's), a flip back,
// Accelerate, Rampage, Conquer, Mod, Training, Corrupt, Mutate. Read from the log entries this phone hasn't shown;
// the newest that has a toast wins.
import type { DcState } from '../../../types/dc'
import type { MarkId } from './parts'
import { dcCard } from '../../../data/dcCards'
import { baseId } from '../../../utils/dcLogic'

type Entry = DcState['log'][number]
const nm = (inst?: string) => (inst ? dcCard(baseId(inst)).name : '')

export function rwMoment(st: DcState, me: string, fresh: Entry[]): { mark: MarkId; title: string; line: string } | null {
  for (const e of [...fresh].reverse()) {
    const who = e.by === me ? '' : (st.players[e.by]?.name ?? '')
    switch (e.kind) {
      case 'transform': {
        const to = e.to ? dcCard(e.to) : null
        if (!to) continue
        if (e.by === me) continue
        return { mark: 'transform', title: `${who} flipped ${nm(e.card)}`, line: `${nm(e.card)} → ${to.name}, for good, into their hand.` }
      }
      case 'revert': {
        const to = e.to ? dcCard(e.to).name : ''
        return { mark: 'flipback', title: e.by === me ? `${nm(e.card)} flipped back` : `${who}’s ${nm(e.card)} flipped back`, line: `${nm(e.card)} turns back into ${to}. It can flip again later.` }
      }
      case 'accelerate':
        return { mark: 'accelerate', title: `Accelerate · ${e.count ?? 1} this turn`, line: e.card ? `${nm(e.card)} came off ${e.by === me ? 'your' : who + '’s'} deck and was played.` : 'The deck was empty: nothing to play.' }
      case 'rampage':
        return { mark: 'rampage', title: `Rampage ${e.count ?? ''} · ${nm(e.card)}`, line: `${e.by === me ? 'You’ve' : who + ' has'} made ${e.count ?? ''} Power this turn: ${e.note ?? 'the bonus'}.` }
      case 'conquer':
        return { mark: 'conquer', title: 'Conquer!', line: `${nm(e.card)}: ${e.note ?? 'its bonus'}` }
      case 'mod':
        return { mark: 'mod', title: `Mod · ${nm(e.card)}`, line: `Attached to ${nm(e.to)} for good: it works each time ${nm(e.to)} is played.` }
      case 'counter':
        // your own: the badge's chevrons and +1 COUNTER on the card say it (the user's call), no toast over your rack
        if (e.by === me) continue
        return { mark: 'training', title: `Training · ${nm(e.card)}`, line: (e.count ?? 0) >= 3 ? 'At 3: the most it can hold. Kept all game.' : `${e.count ?? 1} counter${(e.count ?? 1) > 1 ? 's' : ''} · kept all game.` }
      case 'mutate':
        if (e.note === 'both') return { mark: 'mutate', title: `Mutate · both!`, line: `${nm(e.card)}: another Metahuman card was played, so A, then B.` }
        continue
      case 'corrupt':
        return { mark: 'corrupt', title: `Corrupt · ${nm(e.card)}`, line: `${e.by === me ? 'You' : who} took a Weakness for ${e.note ?? 'the bonus'}.` }
    }
  }
  return null
}
