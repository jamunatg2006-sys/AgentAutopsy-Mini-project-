/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          bg: '#0A0A0A',
          alt: '#0D0D0D',
          surface: '#111111',
          elevated: '#1A1A1A',
          yellow: '#FFD600',
          orange: '#FF6B35',
          text: '#F5F5F0',
          gray: '#888888',
          muted: '#555555',
          dim: '#444444',
          border: '#2D2D2D',
          borderSubtle: '#1D1D1D',
        },
        status: {
          fail: '#EF4444',
          pass: '#22C55E',
          info: '#06B6D4',
          warn: '#FF6B35',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'Consolas', 'monospace'],
      },
      borderRadius: {
        none: '0px',
        DEFAULT: '0px',
      },
    },
  },
  plugins: [],
};
