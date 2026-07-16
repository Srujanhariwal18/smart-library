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
        // Primary accent — indigo/purple
        primary: {
          50:  '#f3f0ff',
          100: '#e7e2ff',
          200: '#d1c7ff',
          300: '#b0a0ff',
          400: '#8c73fb',
          500: '#6c5dd3',
          600: '#5849be',
          700: '#4839a3',
          800: '#3c2e88',
          900: '#322672',
          950: '#1c1447',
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
        'glow-sm':  '0 0 12px rgba(108,93,211,0.12)',
        'glow':     '0 0 24px rgba(108,93,211,0.18)',
        'glow-lg':  '0 0 40px rgba(108,93,211,0.22)',
        'card':     '0 4px 20px -2px rgba(108, 93, 211, 0.08), 0 2px 6px -1px rgba(108, 93, 211, 0.04)',
        'card-lg':  '0 20px 40px -4px rgba(108, 93, 211, 0.16), 0 8px 16px -2px rgba(108, 93, 211, 0.08)',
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
