// A past DC game's review and full log, opened from You → Game history (ProfileSheet.tsx, loaded only when asked for,
// so the DC code stays out of Home's bundle): read from this phone's archive (archiveStore.ts), drawn with the end
// screen's review sheet and the full log. The card faces read War of Light's look for a War of Light game; whatever
// look was set before is put back on close.
import { useEffect, useMemo, useRef, useState } from 'react'
import { revisedView, setRevisedView } from '../../data/dcBnRevised'
import { archiveState, type DcArchiveV1 } from '../../utils/dc/archive'
import { buildReview } from '../../utils/dc/review'
import { readArchive } from './archiveStore'
import { BottomBar, PrimaryButton } from './BottomBar'
import { DcFrame } from './Frame'
import { FullLogSheet } from './FullLogSheet'
import { GameReviewSheet } from './GameReview'
import { font, onGround } from './tokens'
import { setWolView, wolViewArgs } from './view'

export default function PastDcGame({ id, archive, onClose, zIndex = 70 }: { id: string; archive?: DcArchiveV1; onClose: () => void; zIndex?: number }) {
  const [a] = useState<DcArchiveV1 | null>(() => archive ?? readArchive(id))
  // the faces' look, before anything is drawn (and again on mount, put back on close)
  const was = useRef<{ wol: ReturnType<typeof wolViewArgs>; revised: boolean } | null>(null)
  const look = () => { setWolView(a?.set === 'wol', a?.wol?.evolve, a?.wol?.weapons); setRevisedView(false) }
  if (!was.current) { was.current = { wol: wolViewArgs(), revised: revisedView() }; look() }
  useEffect(() => {
    look()
    return () => { const w = was.current!; setWolView(...w.wol); setRevisedView(w.revised) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const st = useMemo(() => (a ? archiveState(a) : null), [a])
  const review = useMemo(() => (a ? buildReview(a.marks, a.odds, a.seatOrder, a.winners, a.graded, a.log, a.me) : null), [a])
  const [logging, setLogging] = useState(false)
  if (!a || !st || !review) {
    return (
      <div data-dc="pastGameGone" style={{ position: 'fixed', inset: 0, zIndex }}>
        <DcFrame>
          <div style={{ flex: 'none', fontFamily: font.display, fontSize: 28, letterSpacing: '.04em' }}>YOUR GAME</div>
          <div style={{ flex: '1 1 0', fontFamily: font.body, fontWeight: 700, fontSize: 15, lineHeight: 1.35, color: onGround.muted }}>
            This game’s review is no longer on this phone. A phone keeps its last 10 games.
          </div>
          <BottomBar><PrimaryButton sfx="back" onPress={onClose}>BACK</PrimaryButton></BottomBar>
        </DcFrame>
      </div>
    )
  }
  return (
    <>
      <GameReviewSheet table={{ seatOrder: a.seatOrder, nameOf: pid => a.players[pid]?.name ?? '' }} me={a.me} review={review} onBack={onClose}
        {...(a.log.length ? { onLog: () => setLogging(true) } : {})} zIndex={zIndex} />
      {logging ? <FullLogSheet st={st} log={a.log} me={a.me} marks={a.marks} review={review} onBack={() => setLogging(false)} zIndex={zIndex + 2} /> : null}
    </>
  )
}
