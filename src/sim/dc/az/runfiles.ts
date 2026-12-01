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

/** What the loop (ml/wolaz/loop.py) tells a runner while it runs (run.ts --control), the whole of it each time. */
export interface Control {
  /** one more with every change: a file with the rev already taken up is not looked at again */
  rev: number
  /** the current net's model directory ('': the blank net from --net-seed) */
  model: string
  /** the older models' directories */
  snapshots: string[]
  /** the chance a current-net decision is searched */
  p: number
  /** how many of the runner's workers play; the rest finish their game, write their rows and wait */
  workers: number
}

/** The control file's text, `workers` held to 0..wanted. Throws on anything but a whole, sensible one. */
export function parseControl(text: string, wanted: number): Control {
  const c = JSON.parse(text) as Partial<Record<keyof Control, unknown>> | null
  const bad = (what: string) => new Error(`az run: the control file's ${what}`)
  if (!c || typeof c !== 'object') throw bad('whole is not an object')
  const { rev, model, snapshots, p, workers } = c
  if (typeof rev !== 'number' || !Number.isSafeInteger(rev)) throw bad('rev is not a whole number')
  if (typeof model !== 'string') throw bad('model is not a path')
  if (!Array.isArray(snapshots) || !snapshots.every(s => typeof s === 'string' && s !== '')) throw bad('snapshots are not paths')
  if (typeof p !== 'number' || !(p >= 0 && p <= 1)) throw bad('p is not between 0 and 1')
  if (typeof workers !== 'number' || !Number.isSafeInteger(workers)) throw bad('workers is not a whole number')
  return { rev, model, snapshots: snapshots as string[], p, workers: Math.max(0, Math.min(wanted, workers)) }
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
