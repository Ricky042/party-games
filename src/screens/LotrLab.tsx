// The Duel for Middle-earth lab at /#/lotr-lab?s=<situation>&seat=you|opponent: one real screen, full size, on a
// local table. For checking the build against design's frames in a browser (docs/games/lotr.md); dev and preview.
import { LotrScreen } from './LotrSituationScreen'
import { LOTR_SITUATIONS } from './lotrLabScenarios'

export default function LotrLab() {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const s = q.get('s')
  const seat = q.get('seat') === 'opponent' ? 'opponent' : 'you'
  if (!s) {
    return (
      <div style={{ padding: 16, font: '15px/1.6 sans-serif', color: '#F3EEE4', background: '#1A1A1E', minHeight: '100vh' }}>
        <h1 style={{ fontSize: 20 }}>Duel for Middle-earth lab</h1>
        <ul>{LOTR_SITUATIONS.map(x => (
          <li key={x.id}><a style={{ color: '#FFB547' }} href={`#/lotr-lab?s=${x.id}`}>{x.id}</a>: {x.title}
            {' '}(<a style={{ color: '#B6CFEA' }} href={`#/lotr-lab?s=${x.id}&seat=opponent`}>Priya's phone</a>)</li>
        ))}</ul>
      </div>
    )
  }
  return <LotrScreen key={`${s}-${seat}`} situation={s} seat={seat} auto={q.get('auto') === '1'} burst={Number(q.get('burst') ?? 0)} />
}
