/** @type {import('tailwindcss').Config} */
import defaultTheme from "tailwindcss/defaultTheme";

// ✅ DhumalDeco brand theme
// "purple" and "pink" are remapped to the brand's plum and terracotta-rose,
// so every page that already uses purple-600 / pink-500 picks up the new look.
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        purple: {
          50: "#FAF4F7", 100: "#F3E4EC", 200: "#E6C8D8", 300: "#D1A2BA", 400: "#B07494",
          500: "#8E4F72", 600: "#733A5B", 700: "#5E2E4A", 800: "#4A243A", 900: "#361A2A",
        },
        pink: {
          50: "#FDF4F2", 100: "#FAE4DF", 200: "#F3C7BE", 300: "#E9A193", 400: "#DC7B6A",
          500: "#C9604F", 600: "#AE4B3C", 700: "#8E3C30", 800: "#6F3026", 900: "#52241D",
        },
        gold: { 100: "#F7EDD5", 300: "#E4C98A", 500: "#C9A24B", 700: "#8F6F27" },
        ivory: "#FBF7F2",
        ink: "#2A1F24",
      },
      fontFamily: {
        sans: ["Poppins", ...defaultTheme.fontFamily.sans],
        display: ['"Playfair Display"', "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 10px 30px -12px rgba(74, 36, 58, 0.25)",
      },
    },
  },
  plugins: [],
};
