import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#3730A3", foreground: "#FFFFFF" },
        secondary: { DEFAULT: "#6366F1", foreground: "#FFFFFF" },
        light: "#A5B4FC",
        surface: "#E0E7FF",
        background: "#F5F3FF",
        accent: { DEFAULT: "#F59E0B", foreground: "#FFFFFF" },
        danger: "#EF4444",
        success: "#10B981",
        ink: { DEFAULT: "#1E1B4B", muted: "#6B7280" },
        border: "#DDD6FE",
        cat: {
          spot: "#6366F1",
          restaurant: "#E74C3C",
          hotel: "#8E44AD",
          subway: "#27AE60",
          bus: "#F39C12",
          other: "#95A5A6",
        },
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "Pretendard", "Apple SD Gothic Neo", "system-ui", "sans-serif"],
      },
      minHeight: { touch: "48px" },
      minWidth: { touch: "48px" },
      borderRadius: { xl: "1rem", "2xl": "1.25rem" },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
      },
      animation: { "fade-in": "fade-in 150ms ease-out" },
    },
  },
  plugins: [animate],
};
export default config;
