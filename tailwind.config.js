/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        gothic:              ['Georgia', 'Palatino Linotype', 'serif'],
        sans:                ['system-ui', 'sans-serif'],
        cinzel:              ['"Cinzel"', 'Georgia', 'serif'],
        'cinzel-decorative': ['"Cinzel Decorative"', 'Georgia', 'serif'],
        mono:                ['"Courier New"', 'Courier', 'monospace'],
      },
      colors: {
        // Legacy tokens — preserved for backward compat with existing screens
        night: { bg: '#0a0614', surface: '#130c24', card: '#1c1238', border: '#2d1f4e' },
        gold:  { DEFAULT: '#c9a84c', light: '#e2c97e', dark: '#8a6a20', muted: '#6b5630', warm: '#f0dca0' },
        blood: { DEFAULT: '#8b1a1a', light: '#c0392b', dark: '#5a0808', glow: '#ff4444', red: '#ef4444' },
        good:  { DEFAULT: '#1a5296', light: '#2e7dd4', dark: '#0f2f5a' },
        evil:  { DEFAULT: '#7a1a1a', light: '#aa2222', dark: '#4a0a0a' },
        parchment: '#e8d5b0',
        muted:     '#8878a8',
        // Design system additions
        'fa-blue': '#9fc3ee',
      },
      borderRadius: {
        phone:    '44px',
        'card-lg':'22px',
        block:    '16px',
        btn:      '14px',
        pill:     '20px',
      },
      padding: {
        'safe-top':    'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
      },
      animation: {
        'pulse-slow':    'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in':       'fadeIn 0.5s ease-in',
        'slide-up':      'slideUp 0.3s ease-out',
        'glow':          'glow 2s ease-in-out infinite alternate',
        'twinkle':       'twinkle 6s ease-in-out infinite',
        'glow-gold':     'glowGold 3s ease-in-out infinite',
        'timer-pulse':   'timerPulse 1s ease-in-out infinite',
        'pulse-opacity': 'pulseOpacity 1.2s ease-in-out infinite',
        'red-radiate':   'redRadiate 3s ease-in-out infinite',
        'skull-pulse':   'skullPulse 2s ease-in-out infinite',
        'flower-glow':   'flowerGlow 3.5s ease-in-out infinite',
      },
      keyframes: {
        fadeIn:   { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp:  { '0%': { transform: 'translateY(20px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        glow:     { '0%': { boxShadow: '0 0 5px #c9a84c44' }, '100%': { boxShadow: '0 0 20px #c9a84c88, 0 0 40px #c9a84c44' } },
        twinkle:  { '0%, 100%': { opacity: '0.9' }, '50%': { opacity: '0.45' } },
        glowGold: {
          '0%, 100%': { boxShadow: '0 0 0 1px rgba(201,168,76,.5), 0 0 16px rgba(201,168,76,.3)' },
          '50%':      { boxShadow: '0 0 0 1px rgba(201,168,76,.9), 0 0 28px rgba(201,168,76,.6)' },
        },
        timerPulse: {
          '0%, 100%': { textShadow: '0 0 16px rgba(201,168,76,.3)' },
          '50%':      { textShadow: '0 0 36px rgba(201,168,76,.85)' },
        },
        pulseOpacity: { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.45' } },
        redRadiate:   { '0%, 100%': { opacity: '0.65' }, '50%': { opacity: '1' } },
        skullPulse:   {
          '0%, 100%': { boxShadow: '0 0 0 1px rgba(239,68,68,.4), 0 0 20px rgba(239,68,68,.25)' },
          '50%':      { boxShadow: '0 0 0 1px rgba(239,68,68,.9), 0 0 40px rgba(239,68,68,.55)' },
        },
        flowerGlow:   {
          '0%, 100%': { boxShadow: '0 0 8px rgba(34,197,94,.2)' },
          '50%':      { boxShadow: '0 0 20px rgba(34,197,94,.5)' },
        },
      },
      backgroundImage: {
        'radial-dark': 'radial-gradient(ellipse at center, #130c24 0%, #0a0614 100%)',
        'radial-evil': 'radial-gradient(ellipse at center, #1a0a0a 0%, #0a0614 100%)',
      },
    },
  },
  plugins: [],
}
