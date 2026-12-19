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
        'slash-pulse': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(239, 68, 68, 0.45)' },
          '50%': { boxShadow: '0 0 18px 2px rgba(239, 68, 68, 0.35)' },
        },
        'win-pulse': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(16, 185, 129, 0.35)' },
          '50%': { boxShadow: '0 0 16px 1px rgba(16, 185, 129, 0.28)' },
        },
      },
      animation: {
        'slash-pulse': 'slash-pulse 1.8s ease-in-out infinite',
        'win-pulse': 'win-pulse 2.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
