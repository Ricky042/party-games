// Finished DC games kept on this phone for their review and full log (utils/dc/archive.ts): `pg-dc-archive:<record id>`,
// the last ARCHIVES_KEPT. Light on purpose (no DC code): the history in the You sheet asks which of its games have one.
import type { DcArchiveV1 } from '../../utils/dc/archive'
import { readRoom, roomKeys, writeRoom } from './roomStore'

const PREFIX = 'pg-dc-archive'
export const ARCHIVES_KEPT = 10
const keyOf = (id: string) => `${PREFIX}:${id}`

export function saveArchive(a: DcArchiveV1): void {
  writeRoom(PREFIX, keyOf(a.id), a, ARCHIVES_KEPT)
}

export function readArchive(id: string): DcArchiveV1 | null {
  const a = readRoom<DcArchiveV1>(keyOf(id))
  return a && a.v === 1 && a.id === id && Array.isArray(a.log) ? a : null
}

/** The record ids this phone has an archive for (the index, read once per call). */
export function archiveIds(): Set<string> {
  return new Set(roomKeys(PREFIX).map(k => k.slice(PREFIX.length + 1)))
}

export function hasArchive(id: string): boolean {
  return archiveIds().has(id)
}
