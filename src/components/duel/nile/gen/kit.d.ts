export const CHAINP: Record<string, string>
export function seed(p: string): void
export function artFree(ct: unknown, c: Record<string, unknown>, x: number, y: number, w: number, h: number): { b: string; p: string }
export function miniCard(ct: unknown, c: Record<string, unknown>, x: number, y: number, w: number, h: number, pitch?: number): unknown
export function chm(n: string, cx: number, cy: number, s: number, col: string): string
export function icon(n: string, x: number, y: number, s: number, c?: string, k?: string): string
export function fxRow(items: unknown[], cx: number, cy: number, s: number, ik: string, col: string, maxW: number): string
export function fxDraw(rows: unknown[][], cx: number, top: number, rowH: number, s: number, ik: string, col: string, maxW: number): string
export const IC: Record<string, unknown>
export function stage(kind: string, w: number, h: number, o?: { sx?: number; sy?: number }): string
export function wArt(id: string, poster?: boolean): string
export function wRow(items: unknown[], w: number, h: number, ik: string, s: number): string
export function isvg(n: string, s: number, c?: string, k?: string): string
export function bgNile(kind: string, w: number, h: number, tab?: string): string
export function ptr(who: 'me' | 'opp', fit?: string): string
export const TOK: Record<string, [string, string, unknown[]]>
export const S: any
export function nxy(W: number, H: number, t: number): [number, number]
export function bgSciCalm(W: number, H: number, tab?: string): string
export function bgWar(W: number, H: number): string
export function bgAlex(W: number, H: number): string
export function warT(W: number, H: number, mode?: string): string
export function setWar(tokens: { at: number }[], hidePawn: boolean): void
export const CT: { r: number; col: Record<string, string> } & Record<string, unknown>
