/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#0D0B24",
        "obsidian-deep": "#09071A",
        slatecard: "#1B1744",
        "slate-elevated": "#241F57",
        "arena-bg": "#0D0B24",
        "arena-bg2": "#15123A",
        "arena-card": "#1B1744",
        "arena-card2": "#241F57",
        "arena-primary": "#7C83FF",
        "arena-accent": "#A855F7",
        "arena-gold": "#FFC933",
        "arena-success": "#22C55E",
        "arena-danger": "#EF4444",
        "arena-muted": "#8F8CB8"
      },
      fontFamily: {
        sans: ["Poppins", "system-ui", "-apple-system", "sans-serif"],
        display: ["Orbitron", "Rajdhani", "sans-serif"],
        numbers: ["Rajdhani", "Orbitron", "sans-serif"]
      },
      borderRadius: {
        arena: "16px"
      }
    }
  },
  plugins: []
};
