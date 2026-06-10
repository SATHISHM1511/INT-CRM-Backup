module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
    "./src/pages/**/*.{js,jsx}"
  ],
  theme: {
    extend: {
      colors: {
        'navy': '#0E1A2E',
        'teal': '#00C7D9',
        'gold': '#E0B445',
        'white-smoke': '#F5F5F5',
        'muted': '#6B7280'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [],
};

