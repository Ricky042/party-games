// Patches put together: the composite a tuning run builds is one patch (sim/dc/patch.ts's file format) holding every accepted
// change, so `--dir` of the patches stage can load it. A candidate is a whole-key replacement (`cards.<id>.cost`,
// `cards.<id>.wl.fx`, `rules.<key>`), never a `set`, so a merge is "the later key wins". Pure.
import type { Patch } from '../patch'

type CardPatch = NonNullable<Patch['cards']>[string]

/** The keys a patch touches, for deciding that two changes don't overlap: `card:<id>` and `rule:<key>`. */
export function patchKeys(p: Patch): string[] {
  return [...Object.keys(p.cards ?? {}).map(id => `card:${id}`), ...(p.set ?? []).map(s => `card:${s.id}`), ...Object.keys(p.rules ?? {}).map(k => `rule:${k}`)]
    .filter((k, i, a) => a.indexOf(k) === i)
}

/** a, then b on top: a key b gives replaces a's. A null in `wl` stays (the game deletes that key from the card). */
export function mergePatch(a: Patch, b: Patch): Patch {
  const cards: NonNullable<Patch['cards']> = {}
  for (const src of [a.cards ?? {}, b.cards ?? {}]) {
    for (const [id, ch] of Object.entries(src)) {
      const { wl, ...top } = ch
      const into: CardPatch = (cards[id] ??= {})
      Object.assign(into, top)
      if (wl) into.wl = { ...(into.wl ?? {}), ...wl }
    }
  }
  const set = [...(a.set ?? []), ...(b.set ?? [])]
  const lastSet = set.filter((s, i) => !set.slice(i + 1).some(t => t.id === s.id && t.path === s.path))
  const rules = { ...(a.rules ?? {}), ...(b.rules ?? {}) }
  return {
    ...(a.name !== undefined || b.name !== undefined ? { name: b.name ?? a.name } : {}),
    ...(a.why !== undefined || b.why !== undefined ? { why: b.why ?? a.why } : {}),
    ...(Object.keys(cards).length ? { cards } : {}),
    ...(lastSet.length ? { set: lastSet } : {}),
    ...(Object.keys(rules).length ? { rules } : {}),
  }
}

/** The patch with these keys (`card:<id>`, `rule:<key>`) taken out: a revert. */
export function withoutKeys(p: Patch, keys: readonly string[]): Patch {
  const cards = Object.fromEntries(Object.entries(p.cards ?? {}).filter(([id]) => !keys.includes(`card:${id}`)))
  const rules = Object.fromEntries(Object.entries(p.rules ?? {}).filter(([k]) => !keys.includes(`rule:${k}`)))
  const set = (p.set ?? []).filter(s => !keys.includes(`card:${s.id}`))
  return {
    ...(p.name !== undefined ? { name: p.name } : {}), ...(p.why !== undefined ? { why: p.why } : {}),
    ...(Object.keys(cards).length ? { cards } : {}), ...(set.length ? { set } : {}), ...(Object.keys(rules).length ? { rules } : {}),
  }
}

/** Is the patch empty (the game as it ships)? */
export const isEmptyPatch = (p: Patch) => !Object.keys(p.cards ?? {}).length && !(p.set ?? []).length && !Object.keys(p.rules ?? {}).length
