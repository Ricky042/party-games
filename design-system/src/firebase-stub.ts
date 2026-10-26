// Stands in for src/firebase.ts in the design bundle only (design-system/build.mjs): no app, no keys, no database.
// A design never reads or writes the real rooms; any call on this fails and is caught where the app catches it.
import type { Database } from 'firebase/database'

export const db = null as unknown as Database
