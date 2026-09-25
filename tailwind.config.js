/** @type {import('tailwindcss').Config} */
// Colours, type, radii and motion come from the unified design system (src/design/tokens.ts),
// so Tailwind is only used for layout utilities.
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
}
