// Clocktower's rules engine. Small helpers shared by the engine files.

// Belt and braces for the structured night entries: Firebase rejects any undefined value (it has frozen a
// night before), so whatever nightEntryFor builds is passed through JSON, which drops undefined keys.
export const cleanEntry = <T,>(e: T | undefined): T | undefined => (e === undefined ? undefined : JSON.parse(JSON.stringify(e)) as T)

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
