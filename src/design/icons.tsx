// Drawn SVG icons on a 24-unit grid (HANDOFF_unified.md Appendix A). No emoji in the UI.
export const ICON_PATHS: Record<string, string> = {
  clocktower: "<path d=\"M7 21V9.5L12 3l5 6.5V21\"/><path d=\"M4 21h16\"/><circle cx=\"12\" cy=\"12.5\" r=\"2.6\"/><path d=\"M12 11.2v1.3l.9.6\"/><path d=\"M10.2 21v-3.2a1.8 1.8 0 0 1 3.6 0V21\"/>",
  neuromod: "<path d=\"M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z\"/><path d=\"M6.8 12c1.6-2.4 3.3-3.4 5.2-3.4s3.6 1 5.2 3.4c-1.6 2.4-3.3 3.4-5.2 3.4S8.4 14.4 6.8 12z\"/><circle cx=\"12\" cy=\"12\" r=\"1.5\" fill=\"currentColor\"/>",
  brush: "<path d=\"M20 3.5l-8.2 8.2\"/><path d=\"M11.8 11.7c-1.7-.4-3.4.5-3.8 2.3-.3 1.3-.9 2-2.3 2.5 2.6 1.3 5.6.8 6.6-1.3.6-1.2.3-2.6-.5-3.5z\"/><path d=\"M3 20.5c1.4-1 2.8-1 4.2 0M11 20.5c1.4-1 2.8-1 4.2 0\"/>",
  saucer: "<ellipse cx=\"12\" cy=\"13.5\" rx=\"9.5\" ry=\"3.4\"/><path d=\"M7.3 12.4a4.7 4.7 0 0 1 9.4 0\"/><path d=\"M8 19.5l-1.2 1.8M16 19.5l1.2 1.8M12 17v3.5\"/><circle cx=\"8.3\" cy=\"13.9\" r=\".6\" fill=\"currentColor\"/><circle cx=\"12\" cy=\"14.3\" r=\".6\" fill=\"currentColor\"/><circle cx=\"15.7\" cy=\"13.9\" r=\".6\" fill=\"currentColor\"/>",
  pin: "<path d=\"M12 21.2s-6.2-6.4-6.2-11.1a6.2 6.2 0 0 1 12.4 0c0 4.7-6.2 11.1-6.2 11.1z\"/><circle cx=\"12\" cy=\"10\" r=\"2.3\"/>",
  doors: "<rect x=\"3\" y=\"4.5\" width=\"7.5\" height=\"16\" rx=\".8\"/><rect x=\"13.5\" y=\"4.5\" width=\"7.5\" height=\"16\" rx=\".8\"/><circle cx=\"8.6\" cy=\"13\" r=\".7\" fill=\"currentColor\"/><circle cx=\"15.4\" cy=\"13\" r=\".7\" fill=\"currentColor\"/>",
  skull: "<path d=\"M5 11.5a7 7 0 0 1 14 0v3l-2 1.2v3.3H7v-3.3l-2-1.2z\"/><circle cx=\"9.3\" cy=\"11.8\" r=\"1.6\"/><circle cx=\"14.7\" cy=\"11.8\" r=\"1.6\"/><path d=\"M12 14.2l-.9 1.6h1.8zM10 19v-2M12 19v-2M14 19v-2\"/>",
  moon: "<path d=\"M16.5 17.8A7.8 7.8 0 0 1 9.2 4.1a8 8 0 1 0 10.6 10.6 7.7 7.7 0 0 1-3.3 3.1z\"/><path d=\"M8 16l-1.5 3M11 17.5l-.5 3\"/>",
  bubble: "<path d=\"M4 5.5h16v10H11l-4.5 3.5v-3.5H4z\"/><path d=\"M8.5 10.5h1M12 10.5h1M15.5 10.5h.01\"/>",
  wink: "<path d=\"M3 12s3.3-5.5 9-5.5S21 12 21 12s-3.3 5.5-9 5.5S3 12 3 12z\"/><path d=\"M9 12.3c1.8 1.3 4.2 1.3 6 0\"/>",
  mask: "<path d=\"M5 4.5h14v6.5a7 7 0 0 1-14 0z\"/><path d=\"M8.5 9.5h1.5M14 9.5h1.5\"/><path d=\"M9 14c1.8 1.4 4.2 1.4 6 0\"/>",
  question: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1.1.9-1.1 1.6v.5\"/><circle cx=\"12\" cy=\"16.9\" r=\".5\" fill=\"currentColor\"/>",
  logo: "<path d=\"M6 3.5h8.5l4 4v13H6z\"/><path d=\"M14.5 3.5v4h4\"/><path d=\"M9.3 11.5l2.7 3.6 2.7-3.6\"/>",
  card: "<rect x=\"6\" y=\"3.5\" width=\"12\" height=\"17\" rx=\"2\"/><path d=\"M9 7.5h2\"/>",
  roles: "<rect x=\"8.5\" y=\"3.5\" width=\"11\" height=\"15\" rx=\"2\"/><path d=\"M5.8 6.6l-1.3.4a1.5 1.5 0 0 0-1 1.8l3 11a1.5 1.5 0 0 0 1.8 1l6.2-1.7\"/>",
  book: "<path d=\"M12 6.5c-2-1.6-4.7-2-8-1.5v14c3.3-.5 6 0 8 1.5 2-1.5 4.7-2 8-1.5V5c-3.3-.5-6-.1-8 1.5z\"/><path d=\"M12 6.5v14\"/>",
  sliders: "<path d=\"M4 7h9M17 7h3M4 17h3M11 17h9\"/><circle cx=\"15\" cy=\"7\" r=\"2\"/><circle cx=\"9\" cy=\"17\" r=\"2\"/>",
  back: "<path d=\"M14.5 5.5L8 12l6.5 6.5\"/>",
  share: "<path d=\"M12 3.5v11M8 7.5l4-4 4 4\"/><path d=\"M6 11.5v8h12v-8\"/>",
  check: "<path d=\"M5 12.5l4.5 4.5L19 7.5\"/>",
  close: "<path d=\"M6 6l12 12M18 6L6 18\"/>",
  plus: "<path d=\"M12 5v14M5 12h14\"/>",
  minus: "<path d=\"M5 12h14\"/>",
  person: "<circle cx=\"12\" cy=\"8\" r=\"3.5\"/><path d=\"M5 20c.8-3.7 3.5-5.5 7-5.5s6.2 1.8 7 5.5\"/>",
  leave: "<path d=\"M14 4.5h4.5v15H14\"/><path d=\"M10 8l-4 4 4 4M6 12h9.5\"/>",
  bug: "<path d=\"M8.5 9.5a3.5 3.5 0 0 1 7 0v4.5a3.5 3.5 0 0 1-7 0z\"/><path d=\"M4 12.5h4.5M15.5 12.5H20M5 7.5l3.5 2M19 7.5l-3.5 2M5 18l3.5-2M19 18l-3.5-2M10 5.5L9 3.5M14 5.5l1-2\"/>",
  flask: "<path d=\"M9.5 3.5h5M10.5 3.5v6L5 19a1.3 1.3 0 0 0 1.1 2h11.8A1.3 1.3 0 0 0 19 19l-5.5-9.5v-6\"/><path d=\"M7.5 15h9\"/>",
  chevron: "<path d=\"M9.5 5.5L16 12l-6.5 6.5\"/>",
  down: "<path d=\"M6 9.5l6 6 6-6\"/>",
  alert: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7.5v6\"/><circle cx=\"12\" cy=\"16.6\" r=\".6\" fill=\"currentColor\"/>",
  good: "<circle cx=\"12\" cy=\"12\" r=\"6.5\"/><circle cx=\"12\" cy=\"12\" r=\"2\" fill=\"currentColor\"/>",
  evil: "<path d=\"M4 6.5l3.5 2.2L12 5l4.5 3.7L20 6.5 12 19.5z\" fill=\"currentColor\" stroke=\"none\"/>",
  hand: "<path d=\"M8 12.5V6.8a1.4 1.4 0 0 1 2.8 0v4.7M10.8 11.2V5.3a1.4 1.4 0 0 1 2.8 0v5.9M13.6 11.2V6.3a1.4 1.4 0 0 1 2.8 0v7.2c0 4-2.3 7-6 7-2.6 0-4-1.3-5.5-3.8l-1.6-2.8a1.4 1.4 0 0 1 2.3-1.5L8 14.5\"/>",
  eye: "<path d=\"M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
  shroud: "<path d=\"M5 4h14v10l-7 6-7-6z\" fill=\"currentColor\" stroke=\"none\"/>",
  rose: "<path d=\"M12 3.5c-3.2 0-5.3 2.2-5.3 5 0 2.8 2.3 4.7 5.3 4.7s5.3-1.9 5.3-4.7c0-2.8-2.1-5-5.3-5z\"/><path d=\"M12 6.4c-1.5 0-2.5 1-2.5 2.2 0 1.2 1 2 2.3 2 1.1 0 1.9-.7 1.9-1.6 0-.8-.6-1.3-1.4-1.3\"/><path d=\"M12 13.2V21\"/><path d=\"M12 17.6c.4-1.9 2-3.1 4.2-3.1-.4 1.9-2 3.1-4.2 3.1z\"/>",
}

export type IconName = keyof typeof ICON_PATHS

export function Icon({
  name, size = 24, color, strokeWidth = 1.75, style,
}: {
  name: IconName
  size?: number
  color?: string          // defaults to currentColor
  strokeWidth?: number
  style?: React.CSSProperties
}) {
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size} fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden
      style={{ flex: 'none', display: 'block', color, ...style }}
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] }}
    />
  )
}
