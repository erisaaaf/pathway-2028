import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#0B1730", 900: "#10213F", 800: "#1A2F55", 700: "#27406B" },
        ink: { DEFAULT: "#1B2433", muted: "#5B6678", faint: "#8A93A3" },
        paper: { DEFAULT: "#F7F8FA", card: "#FFFFFF", line: "#E3E7EE" },
        brand: { DEFAULT: "#2F6FDE", dark: "#2459B8", soft: "#E8F0FD" },
        accent: { DEFAULT: "#E08A1E", soft: "#FCF1E1" },
        ok: { DEFAULT: "#1E7F4F", soft: "#E5F4EC" },
        warn: { DEFAULT: "#9A6400", soft: "#FDF3DC" },
        bad: { DEFAULT: "#B3261E", soft: "#FBE9E7" },
      },
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"] },
      borderRadius: { card: "14px" },
      boxShadow: { card: "0 1px 2px rgba(16,33,63,.06), 0 1px 1px rgba(16,33,63,.04)" },
    },
  },
  plugins: [],
} satisfies Config;
