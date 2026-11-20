import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

// Starter config, deliberately permissive: catch real bugs (broken hook rules, unreachable
// code, obviously-wrong comparisons), not style nitpicks. tsconfig.json's strict/noUnused*
// options already cover a lot of what a stricter ESLint config would otherwise duplicate.
export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'node_modules', 'design_handoff_party_games', 'design_handoff_rework', '.claude', '.ds-sync', 'ds-bundle', 'design-system/dist', 'claude_design', 'Claude outputs', 'tools', 'sim-out', 'src/components/duel/nile/gen'] },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'off',
      // `.catch(() => {})` is a deliberate, pervasive pattern in this codebase for fire-and-forget
      // Firebase writes — not a bug to flag.
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },

  // The Vercel serverless function — plain JS, runs in Node, not bundled by Vite.
  {
    files: ['api/**/*.js'],
    languageOptions: {
      globals: globals.node,
    },
  },

  // Root-level tooling config files — also run in Node, outside the app's own TS project.
  {
    files: ['*.config.{js,ts}', 'design-system/build.mjs'],
    languageOptions: {
      globals: globals.node,
    },
  },
)
