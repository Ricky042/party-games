import type { ReactNode } from 'react'
import { Ui } from './Parts'

/** The sheet's header: lead mark, title, subtitle (no close: a move under way can't be taken back). */
export function SheetHead({ lead, title, sub, onClose, right }: { lead?: ReactNode; title: string; sub?: string; onClose?: () => void; right?: ReactNode }) {
  return (
    <>
      <div className="grab" />
      <div className="row" style={{ gap: 12, minHeight: 44 }}>
        {lead}
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ display: 'block', font: '400 22px/26px var(--disp)' }}>{title}</b>
          {sub && <span className="sht">{sub}</span>}
        </div>
        {right}
        {onClose && <button className="iconbt" aria-label="Close" onClick={onClose}><Ui name="close" size={20} /></button>}
      </div>
    </>
  )
}

