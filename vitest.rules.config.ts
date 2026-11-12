import { defineConfig } from 'vitest/config'

// Database rules tests: they need the Firebase emulator, so they are not part of `npm test`.
// `npm run test:rules` starts the emulator and runs these.
export default defineConfig({
  test: { environment: 'node', include: ['rules-test/**/*.test.ts'], pool: 'vmThreads', testTimeout: 20000 },
})
