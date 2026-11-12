import { defineConfig } from 'vitest/config'

// Deliberately its own minimal config, not merged with vite.config.ts — these tests exercise
// pure game-logic functions (no DOM, no React, no PWA plugin needed), so pulling in the app's
// full Vite config (PWA manifest generation, etc.) would just be extra surface area to break.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // On Windows a shell opened as `a:\…` (lowercase drive) makes the default worker pool load vitest twice, once per
    // spelling of the path, and every suite fails with "Cannot read properties of undefined (reading 'config')".
    // vmThreads isn't affected, and these tests are pure functions, so it costs nothing.
    pool: 'vmThreads',
    // Hermetic: a test that imports src/firebase.ts gets a placeholder project, so it needs no .env (CI has none) and never
    // reaches the real database. Nothing connects until a test actually reads or writes.
    env: {
      VITE_FIREBASE_API_KEY: 'test',
      VITE_FIREBASE_AUTH_DOMAIN: 'demo-test.firebaseapp.com',
      VITE_FIREBASE_DATABASE_URL: 'https://demo-test-default-rtdb.firebaseio.com',
      VITE_FIREBASE_PROJECT_ID: 'demo-test',
      VITE_FIREBASE_APP_ID: 'test',
    },
  },
})
