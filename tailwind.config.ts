import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#f0f3f9",
          100: "#dce3f0",
          200: "#b8c7e1",
          300: "#8aa3cc",
          400: "#5b7db5",
          500: "#3d5f9a",
          600: "#2d4a7e",
          700: "#1e3461",
          800: "#162847",
          900: "#0f1d33",
        },
        coral: {
          50: "#fff5f2",
          100: "#ffe8e1",
          200: "#ffd0c2",
          300: "#ffb09a",
          400: "#ff8a6a",
          500: "#ff6b42",
          600: "#e54d24",
          700: "#bf3a18",
        },
        sand: {
          50: "#FAFAF8",
          100: "#F5F4F0",
          200: "#ECEAE3",
          300: "#DDD9CF",
        },
        diff: {
          oldBg: "#ffe8e1",
          oldText: "#bf3a18",
          newBg: "#dcfce7",
          newText: "#15803d",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Fraunces", "Georgia", "serif"],
        sans: ["var(--font-body)", "DM Sans", "system-ui", "sans-serif"],
      },
      maxWidth: {
        content: "72rem",
      },
    },
  },
  plugins: [],
};

export default config;
