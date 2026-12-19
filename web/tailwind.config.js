/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        obsidian: {
          950: '#06080E',
          900: '#0B0F19',
          850: '#101626',
          800: '#161E31',
          700: '#232E47',
        },
        monad: {
          400: '#A594FF',
          500: '#836EF9',
          600: '#6D54F5',
        },
      },
      keyframes: {
        'price-pop': {
          '0%': { transform: 'scale(1)', color: '#ffffff' },
          '35%': { transform: 'scale(1.06)', color: '#34d399' },
          '100%': { transform: 'scale(1)', color: '#ffffff' },
        },
        'danger-pulse': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(239, 68, 68, 0.35)' },
          '50%': { boxShadow: '0 0 18px 2px rgba(239, 68, 68, 0.25)' },
        },
        'live-pulse': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(131, 110, 249, 0.35)' },
          '50%': { boxShadow: '0 0 22px 2px rgba(131, 110, 249, 0.25)' },
        },
      },
      animation: {
        'price-pop': 'price-pop 0.55s ease-out',
        'danger-pulse': 'danger-pulse 2.2s ease-in-out infinite',
        'live-pulse': 'live-pulse 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
