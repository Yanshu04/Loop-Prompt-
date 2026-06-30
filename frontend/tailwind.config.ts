import type { Config } from 'tailwindcss'

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
              background: "#0F1115",        // cold near-black
              foreground: "#E8E9EC",        // cool off-white
  accent: {
    DEFAULT: "#4F8CFF",         // signal blue
    foreground: "#0F1115",
    hover: "#3D77E8"
  },
  card: {
    DEFAULT: "#1A1D24",         // lifted slate surface
    foreground: "#E8E9EC",
  },
  border: "#2A2D35",
  muted: {
    DEFAULT: "#171A20",
    foreground: "#74787F",      // cool muted gray
  }
},
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      }
    },
  },
  plugins: [],
} satisfies Config
