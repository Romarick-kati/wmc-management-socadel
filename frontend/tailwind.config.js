/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'system-ui', 'Segoe UI', 'sans-serif'] },
      colors: {
        // Taken from the official SOCADEL logo
        socadel: {
          navy: '#0F3D66',
          'navy-dark': '#0A2A48',
          blue: '#1C74BC',
          yellow: '#8CBCDC',
          green: '#0B7A43',
          red: '#C8102E',
          bg: '#F3F5F9',
        },
      },
    },
  },
  plugins: [],
};
