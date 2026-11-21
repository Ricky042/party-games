export function seed(p: string): void
export const WONDER_CIN: Record<string, (w: number, h: number) => string>
export const MOMENT_CIN: Record<string, (w: number, h: number) => string>
/** the mockup's example state the scenes read (names, tokens); the pair scene reads tokens, pairSym and pairNone */
export const S: { tokens: { id: string; n: string; d: string; o: null }[]; pairSym?: string; pairNone?: boolean; [k: string]: unknown }
