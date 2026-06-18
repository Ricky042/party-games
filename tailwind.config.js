/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        night: {
          bg: '#0a0614',
          surface: '#130c24',
          card: '#1c1238',
          border: '#2d1f4e',
        },
        gold: {
          DEFAULT: '#c9a84c',
          light: '#e2c97e',
          dark: '#8a6a20',
          muted: '#6b5630',
        },
        blood: {
          DEFAULT: '#8b1a1a',
          light: '#c0392b',
          dark: '#5a0808',
          glow: '#ff4444',
        },
        good: {
          DEFAULT: '#1a5296',
          light: '#2e7dd4',
          dark: '#0f2f5a',
        },
        evil: {
          DEFAULT: '#7a1a1a',
          light: '#aa2222',
          dark: '#4a0a0a',
        },
        parchment: '#e8d5b0',
        muted: '#8878a8',
      },
      fontFamily: {
        gothic: ['Georgia', 'Palatino Linotype', 'serif'],
        sans: ['system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.5s ease-in',
        'slide-up': 'slideUp 0.3s ease-out',
        'glow': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { transform: 'translateY(20px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        glow: { '0%': { boxShadow: '0 0 5px #c9a84c44' }, '100%': { boxShadow: '0 0 20px #c9a84c88, 0 0 40px #c9a84c44' } },
      },
      backgroundImage: {
        'radial-dark': 'radial-gradient(ellipse at center, #130c24 0%, #0a0614 100%)',
        'radial-evil': 'radial-gradient(ellipse at center, #1a0a0a 0%, #0a0614 100%)',
      }
    },
  },
  plugins: [],
}
