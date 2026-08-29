import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1a2247",
        fox: { DEFAULT: "#3F51B5", light: "#8c9eff", dark: "#141b3c" },
        surface: "#fcfcfb",
      },
    },
  },
  plugins: [],
} satisfies Config;
