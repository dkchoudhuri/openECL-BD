/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Clean default palette: slate neutrals + a single deep-teal accent.
        brand: {
          50: '#eefbf9',
          100: '#d4f4ef',
          200: '#ABE7DE',
          300: '#76d4c8',
          400: '#42b9ab',
          500: '#1f9c8f',
          600: '#147d74',
          700: '#13645e',
          800: '#14504c',
          900: '#15433f',
          950: '#052623',
        },
        // Semantic stage colours used across charts and badges.
        stage1: '#1f9c8f',
        stage2: '#d99a13',
        stage3: '#d1495b',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(15 23 42 / 0.04), 0 1px 3px 0 rgb(15 23 42 / 0.06)',
      },
    },
  },
  plugins: [],
};
