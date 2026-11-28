import React, { useLayoutEffect, useRef } from 'react';
import { color, font, night, radius } from './tokens';
import { useDcNight } from './night';

export interface SheetTab { id: string; label: string; count?: number }

export interface SheetProps {
  title?: string;
  subtitle?: string;
  /** Left of the title: a hero disc or art. */
  leading?: React.ReactNode;
  onClose?: () => void;
  tabs?: SheetTab[];
  activeTab?: string;
  onTab?: (id: string) => void;
  children?: React.ReactNode;
  style?: React.CSSProperties;
}

/** Paper sheet (restyled design-system Sheet): card stock, 2.5 ink top border, radius 12 top. Full bleed: it sets margin 0 -12. */
export function Sheet(p: SheetProps) {
  return (
    <div role="dialog" aria-label={p.title} style={{ flex: '1 1 0', minHeight: 0, margin: '0 -12px', background: color.card, borderTop: '2.5px solid ' + color.ink,
      borderRadius: radius.sheet + 'px ' + radius.sheet + 'px 0 0', boxShadow: '0 -4px 0 rgba(43,33,25,.18)', padding: '14px 14px 0', display: 'flex', flexDirection: 'column', gap: 12, color: color.ink, ...p.style }}>
      {p.title || p.onClose ? (
        <div style={{ flex: 'none', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          {p.leading}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
            {p.title ? <div style={{ fontFamily: font.display, fontSize: 32, lineHeight: 0.9, letterSpacing: '.03em' }}>{p.title}</div> : null}
            {p.subtitle ? <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, lineHeight: 1.25 }}>{p.subtitle}</div> : null}
          </div>
          {p.onClose ? (
            <button onClick={p.onClose} data-sfx="sheetClose" aria-label="Close" style={{ width: 44, height: 44, flex: 'none', border: '2px solid ' + color.ink, borderRadius: '50%', background: 'transparent', fontFamily: font.body, fontWeight: 700, fontSize: 20, color: color.ink, cursor: 'pointer' }}>✕</button>
          ) : null}
        </div>
      ) : null}
      {p.tabs ? <Tabs tabs={p.tabs} active={p.activeTab} onTab={p.onTab} /> : null}
      {p.children}
    </div>
  );
}

/** Segmented tabs: active is ink with ▶. Drawn 40 high: the row keeps a 44 hit area. */
export function Tabs({ tabs, active, onTab }: { tabs: SheetTab[]; active?: string; onTab?: (id: string) => void }) {
  const dark = useDcNight();
  // a narrow phone with many tabs: the tabs keep their words and the bar scrolls sideways, the open one kept in view
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (el && bar.current && bar.current.scrollWidth > bar.current.clientWidth) el.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [active]);
  return (
    <div ref={bar} role="tablist" style={{ flex: 'none', display: 'flex', overflowX: 'auto', scrollbarWidth: 'none', border: '2px solid ' + color.ink, borderRadius: radius.tile }}>
      {tabs.map((t, i) => {
        const on = t.id === active;
        return (
          <button key={t.id} role="tab" data-sfx="tab" data-hint={on ? undefined : 'choicetab:' + t.id} aria-selected={on} onClick={() => onTab?.(t.id)}
            style={{ flex: '1 0 auto', whiteSpace: 'nowrap', padding: '0 10px', height: 40, border: 0, borderLeft: i ? '2px solid ' + color.ink : 0, background: on ? (dark ? night.mysticDeep : color.ink) : (dark ? color.mutedOnInk : color.card), color: on ? (dark ? color.white : color.card) : color.ink,
              fontFamily: font.display, fontSize: 17, letterSpacing: '.05em', cursor: 'pointer' }}>
            {(on ? '▶ ' : '') + t.label.toUpperCase() + (t.count !== undefined ? ' · ' + t.count : '')}
          </button>
        );
      })}
    </div>
  );
}
