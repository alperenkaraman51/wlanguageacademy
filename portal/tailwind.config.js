/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F6F1FC',
          100: '#ECE1F9',
          200: '#D7C0F2',
          500: '#7B3DB0',
          600: '#5B2A86',
          700: '#4A2070',
          800: '#3A1561',
          900: '#270D44'
        },
        accent: {
          50: '#FFF4E8',
          100: '#FFE4C7',
          500: '#F28C28',
          600: '#D9711A',
          700: '#B55910'
        }
      },
      fontFamily: {
        head: ['Outfit', 'Segoe UI', 'system-ui', 'sans-serif'],
        sans: ['DM Sans', 'Segoe UI', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
};
