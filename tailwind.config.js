/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      zIndex: {
        15: '15',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};
