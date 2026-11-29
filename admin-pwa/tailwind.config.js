/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#0b0f17",
        "obsidian-deep": "#070a10",
        slatecard: "#121826",
        "slate-elevated": "#1a2336",
        amberbrand: "#f59e0b",
        goldbrand: "#fbbf24",
        emeraldbrand: "#10b981",
        royalbrand: "#7b2cbf"
      }
    }
  },
  plugins: []
};
