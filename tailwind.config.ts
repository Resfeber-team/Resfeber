import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#4F46E5", strong: "#3730A3", foreground: "#FFFFFF" },
        secondary: { DEFAULT: "#0284C7", foreground: "#FFFFFF" },
        sky: { DEFAULT: "#38BDF8", soft: "#E0F2FE" },
        light: "#C7CBE0",
        surface: "#EEF0F7",
        fill: "#F2F3F8",
        background: "#F5F6FA",
        accent: { DEFAULT: "#FF6B4A", soft: "#FFEDE8", foreground: "#FFFFFF" },
        danger: "#F04438",
        success: "#12B76A",
        warning: "#F79009",
        ink: { DEFAULT: "#0F1222", muted: "#6B7185", subtle: "#A1A6B8" },
        border: "#E6E8F0",
        night: { DEFAULT: "#070B18", card: "#111833", line: "#1F2950" },
        cat: {
          spot: "#6366F1",
          restaurant: "#F43F5E",
          hotel: "#A855F7",
          subway: "#10B981",
          bus: "#F59E0B",
          other: "#64748B",
        },
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "Pretendard Variable", "Pretendard", "-apple-system", "BlinkMacSystemFont", "system-ui", "sans-serif"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      minHeight: { touch: "48px" },
      minWidth: { touch: "48px" },
      borderRadius: { xl: "0.875rem", "2xl": "1.25rem", "3xl": "1.75rem" },
      boxShadow: {
        card: "0 1px 2px rgba(15,18,34,0.04), 0 6px 20px -6px rgba(15,18,34,0.08)",
        float: "0 2px 6px rgba(15,18,34,0.06), 0 16px 40px -12px rgba(15,18,34,0.22)",
        glow: "0 0 0 4px rgba(79,70,229,0.14)",
      },
      backgroundImage: {
        brand: "linear-gradient(135deg, #4F46E5 0%, #3B82F6 55%, #38BDF8 100%)",
        "brand-soft": "linear-gradient(135deg, #EEF0FF 0%, #E6F4FF 100%)",
      },
      transitionTimingFunction: {
        spring: "cubic-bezier(0.32, 0.72, 0, 1)",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "pop-in": {
          "0%": { opacity: "0", transform: "translateY(8px) scale(0.6)" },
          "70%": { opacity: "1", transform: "translateY(-2px) scale(1.06)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(0.6)", opacity: "0.7" },
          "100%": { transform: "scale(2.4)", opacity: "0" },
        },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        "text-shimmer": { from: { backgroundPosition: "100% 0" }, to: { backgroundPosition: "-100% 0" } },
        "skeleton-wave": { from: { backgroundPosition: "200% 0" }, to: { backgroundPosition: "-200% 0" } },
      },
      animation: {
        "fade-in": "fade-in 150ms ease-out",
        "pop-in": "pop-in 420ms cubic-bezier(0.32, 0.72, 0, 1) both",
        "pulse-ring": "pulse-ring 1.8s cubic-bezier(0.2, 0.6, 0.4, 1) infinite",
        "text-shimmer": "text-shimmer 1.6s linear infinite",
        "skeleton-wave": "skeleton-wave 1.8s ease-in-out infinite",
      },
    },
  },
  plugins: [animate],
};
export default config;
