import { defineConfig } from 'vitest/config'

// Deliberately its own minimal config, not merged with vite.config.ts — these tests exercise
// pure game-logic functions (no DOM, no React, no PWA plugin needed), so pulling in the app's
// full Vite config (PWA manifest generation, etc.) would just be extra surface area to break.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
