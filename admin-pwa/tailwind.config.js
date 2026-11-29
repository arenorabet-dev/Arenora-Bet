/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#090d14",
        "obsidian-deep": "#05080d",
        slatecard: "#101622",
        "slate-elevated": "#161e2e",
        amberbrand: "#f59e0b",
        goldbrand: "#fbbf24",
        emeraldbrand: "#10b981",
        cyanbrand: "#0ea5e9"
      }
    }
  },
  plugins: []
};
