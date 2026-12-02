import React, { useContext } from 'react';
import { color, font, onGround, radius } from './tokens';
import { Shimmer } from './motion/pieces';
import { useDcNight } from './night';
import { viewW } from '../../design/simulate';
import { HintSlot } from './hintSlot';

/** Ink bar: padding 10 / 12 / 40 (the bottom is the home indicator + 6), 102 tall. Replaces the design-system ActionTray. */
export function BottomBar({ children }: { children: React.ReactNode }) {
  // War of Light's Champion hint rides on top of the bar, on the screens that give it one
  const hint = useContext(HintSlot);
  return (
    <div style={hint ? { flex: 'none', margin: '0 -12px', display: 'flex', flexDirection: 'column' } : { display: 'contents' }}>
      {hint}
      <div data-dc="bottomBar" style={{ flex: 'none', margin: hint ? 0 : '0 -12px', padding: '10px 12px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 6px)', background: onGround.bar, display: 'flex', gap: 8, alignItems: 'center' }}>{children}</div>
    </div>
  );
}

export function PrimaryButton({ children, onPress, width, anchor, sfx }: { children: React.ReactNode; onPress?: () => void; width?: number
  /** sound cue (data-sfx), default tap */
  sfx?: string
  /** data-dc name, for the tutorial's guide (END TURN) */
  anchor?: string }) {
  return (
    <button onClick={onPress} data-dc={anchor} data-sfx={sfx} style={{ flex: width ? 'none' : 1, minWidth: 0, whiteSpace: 'nowrap', padding: '0 6px', width, height: 52, border: '2.5px solid ' + color.card, background: color.gold, borderRadius: radius.button,
      fontFamily: font.display, fontSize: 23, letterSpacing: '.05em', color: color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer',
      position: 'relative', overflow: 'hidden' }}>{children}<Shimmer /></button>
  );
}

export function SecondaryButton({ children, onPress, tight, anchor, sfx, disabled }: { children: React.ReactNode; onPress?: () => void
  sfx?: string
  /** can't be used now: dashed and faded */
  disabled?: boolean
  /** data-dc name, for the tutorial's guide (PLAY ALL) */
  anchor?: string
  /** several buttons in one bar, on a narrow phone */
  tight?: boolean }) {
  const dark = useDcNight();
  return (
    <button onClick={onPress} disabled={disabled} data-dc={anchor} data-sfx={disabled ? undefined : sfx} style={{ height: 52, padding: tight ? '0 10px' : '0 18px', flex: 'none', whiteSpace: 'nowrap', border: '2.5px ' + (disabled ? 'dashed ' : 'solid ') + color.card, background: 'transparent', borderRadius: radius.button,
      color: color.card, cursor: disabled ? 'default' : 'pointer', ...(disabled ? { opacity: 0.45 } : {}), ...(dark ? { fontFamily: font.display, fontWeight: 400, fontSize: 20, letterSpacing: '.05em', textTransform: 'uppercase' } : { fontFamily: font.body, fontWeight: 700, fontSize: 16 }) }}>{children}</button>
  );
}

/** Not yet possible: dashed, and the label says why ("PICK A CARD TO DISCARD"). */
export function WaitingButton({ children }: { children: React.ReactNode }) {
  return (
    <button disabled style={{ flex: 1, minWidth: 0, height: 52, padding: '0 8px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', border: '2.5px dashed ' + color.card, background: 'transparent', borderRadius: radius.button,
      fontFamily: font.display, fontSize: viewW() < 390 ? 19 : 22, letterSpacing: '.05em', color: color.card }}>{children}</button>
  );
}

/** Take it on the attack screen: card-coloured on ink. */
export function TakeItButton({ children, onPress, sfx = 'press', anchor }: { children: React.ReactNode; onPress?: () => void; sfx?: string
  /** data-hint name (hintAnchors.ts) */
  anchor?: string }) {
  return (
    <button onClick={onPress} data-sfx={sfx} data-hint={anchor} style={{ flex: 1, height: 52, border: '2.5px solid ' + color.ink, background: color.card, borderRadius: radius.button,
      fontFamily: font.display, fontSize: 23, letterSpacing: '.05em', color: color.ink, cursor: 'pointer' }}>{children}</button>
  );
}
