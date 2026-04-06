import type { Config } from "tailwindcss"

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        primary: "#6366f1",
        secondary: "#06b6d4",
        accent: "#22c55e",
        darkbg: "#0f172a",
        darkcard: "rgba(30, 41, 59, 0.7)"
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.5rem"
      },
      boxShadow: {
        glass: "0 8px 32px rgba(0,0,0,0.2)" // User requested glassmorphism
      }
    }
  },
  plugins: []
} satisfies Config
