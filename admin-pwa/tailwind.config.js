/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#0D0B24",
        "obsidian-deep": "#15123A",
        slatecard: "#1B1744",
        "slate-elevated": "#241F57",
        amberbrand: "#7C83FF",
        goldbrand: "#FFC933",
        emeraldbrand: "#22C55E",
        cyanbrand: "#A855F7"
      },
      fontFamily: {
        display: ["Orbitron", "Rajdhani", "sans-serif"],
        sans: ["Poppins", "system-ui", "sans-serif"],
        numbers: ["Rajdhani", "Orbitron", "sans-serif"]
      }
    }
  },
  plugins: []
};
