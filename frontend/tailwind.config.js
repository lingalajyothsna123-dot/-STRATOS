/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { navy: { 950: '#060b18', 900: '#0a1224', 800: '#0f1b33', 700: '#16254a' }, cyan: { 400: '#22d3ee', 500: '#06b6d4' }, volt: '#3b82f6' },
      fontFamily: { display: ['"Space Grotesk"', 'Segoe UI', 'sans-serif'], sans: ['"IBM Plex Sans"', 'Segoe UI', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
