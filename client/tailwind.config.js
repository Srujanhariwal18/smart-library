/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Primary accent — indigo
        primary: {
          50:  '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
          950: '#1e1b4b',
        },
        // Navy background scale
        navy: {
          950: '#060a12',
          900: '#0b0f1a',
          850: '#0d1220',
          800: '#111726',
          750: '#141c2e',
          700: '#171f35',
          600: '#1e2a45',
          500: '#243352',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        'xl':  '0.75rem',
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        'glow-sm':  '0 0 12px rgba(99,102,241,0.15)',
        'glow':     '0 0 24px rgba(99,102,241,0.2)',
        'glow-lg':  '0 0 40px rgba(99,102,241,0.25)',
        'card':     '0 1px 3px rgba(0,0,0,0.3), 0 4px 16px rgba(0,0,0,0.2)',
        'card-lg':  '0 2px 8px rgba(0,0,0,0.4), 0 12px 40px rgba(0,0,0,0.3)',
      },
      animation: {
        'fade-in':    'fadeIn 0.3s ease-out forwards',
        'slide-up':   'slideUp 0.3s ease-out forwards',
        'slide-in':   'slideIn 0.3s ease-out forwards',
        'pulse-ring': 'pulseRing 1.5s cubic-bezier(0.4,0,0.6,1) infinite',
        'shimmer':    'shimmer 1.8s linear infinite',
        'toast':      'toastSlide 0.25s cubic-bezier(0.16,1,0.3,1) forwards',
        'spin-slow':  'spin 3s linear infinite',
      },
    },
  },
  plugins: [],
}
