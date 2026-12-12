/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: { DEFAULT: '#174D3A', dark: '#12392D', deep: '#0E2C22' },
        leaf: '#2F7D59',
        sage: { DEFAULT: '#A5C6AD', light: '#E7F0E8', mist: '#F1F6F2' },
        canvas: '#F5F7F5',
        ink: { DEFAULT: '#1D2922', soft: '#3C4A42', muted: '#78857D' },
        line: { DEFAULT: '#E3E8E4', strong: '#D2DAD4' },
        good: '#299764',
        moderate: '#E4A23A',
        warning: '#E58B35',
        critical: '#D9534F',
        info: '#4C8BCB',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '10px' },
      boxShadow: {
        card: '0 1px 2px rgba(16, 40, 30, 0.04), 0 1px 1px rgba(16, 40, 30, 0.03)',
        lift: '0 6px 18px -6px rgba(16, 40, 30, 0.16)',
        pop: '0 12px 32px -8px rgba(16, 40, 30, 0.22)',
      },
      fontSize: { '2xs': ['11px', '14px'] },
    },
  },
  plugins: [],
};
