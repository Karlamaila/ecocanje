/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 950: '#0F241C', 900: '#17352A', 800: '#22463A', 700: '#315C48', 100: '#D7E5DB', 50: '#E8F0EA' },
        lime: { 300: '#D4F28D', 400: '#C2EA6A', 500: '#A9D84B' },
        canvas: '#F8FAF8',
        ink: '#202923',
        muted: '#69746D',
        line: '#E4EAE5',
        danger: '#B4402F',
        warn: '#B7791F'
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      borderRadius: { card: '14px' },
      boxShadow: {
        soft: '0 1px 2px rgba(23,53,42,0.04), 0 4px 16px rgba(23,53,42,0.05)',
        lift: '0 8px 30px rgba(23,53,42,0.10)'
      },
      letterSpacing: { tightest: '-0.04em' }
    }
  },
  plugins: []
};
