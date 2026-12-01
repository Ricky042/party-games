// War of Light "az" (docs/az.md, S6): what a self-play run keeps straight in its directory from one start to the next
// (run.ts). Sim and training only: the app never loads az.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { SHARD_EXT, writeWhole } from './shard'

export const NUMBERS_FILE = 'next-game.json'
/** game numbers taken from the file at a time (a multiple of 20, so the player mix keeps its step) */
export const NUMBER_BLOCK = 100

/** The run directory `out`'s game numbers, one a call, none ever given twice: under one seed a number is a game. The
 *  file holds a number no game has had yet, and is on the disk before any number below it is given, so a start after a
 *  kill goes on past everything dealt (leaving a gap of up to a block). A directory with games in it and no such file is
 *  refused. */
export function gameNumbers(out: string): () => number {
  const file = join(out, NUMBERS_FILE)
  let next = 0
  if (existsSync(file)) {
    const kept: unknown = (JSON.parse(readFileSync(file, 'utf8')) as { next?: unknown }).next
    if (typeof kept !== 'number' || !Number.isSafeInteger(kept) || kept < 0) throw new Error(`az run: ${file} holds no game number`)
    next = kept
  } else {
    const shards = join(out, 'shards')
    if (existsSync(join(out, 'games.jsonl')) || (existsSync(shards) && readdirSync(shards).some(f => f.endsWith(SHARD_EXT)))) {
      throw new Error(`az run: ${out} has games and no ${NUMBERS_FILE}, so their numbers aren't known: use another --out`)
    }
  }
  let reserved = next
  return () => {
    if (next >= reserved) {
      reserved = next + NUMBER_BLOCK
      writeWhole(file, new TextEncoder().encode(JSON.stringify({ next: reserved })))
    }
    return next++
  }
}

/** A name for each snapshot's folder, as the seats and the shard headers say it: the folder's own, numbered when two
 *  folders share it. Never empty ('' is the current net's seat). */
export function snapshotNames(dirs: readonly string[]): string[] {
  const used = new Set<string>()
  return dirs.map(dir => {
    const own = basename(dir) || 'snapshot'
    let name = own
    for (let i = 2; used.has(name); i++) name = `${own}~${i}`
    used.add(name)
    return name
  })
}
