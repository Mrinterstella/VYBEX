import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        obsidian: "#0A0A0C",
        charcoal: "#131317",
        graphite: "#1D1E24",
        pearl: "#FBFBF9",
        "off-white": "#F4F3EF",
        bone: "#FAF9F6",
        platinum: "#ECECF0",
        chrome: "#C6C9D2",
        steel: "#8A8E99",
        "acid-lime": "#C8FF00",
        "acid-lime-dark": "#A8D900",
        ash: "#66676D",
        "border-light": "#E1E1E6",
        "border-dark": "#26272E",
        "wood-dark": "#2A190E",
        wood: "#593B25",
        "wood-light": "#D4B483",
        "vx-bg": "var(--vx-bg)",
        "vx-surface": "var(--vx-surface)",
        "vx-surface-elevated": "var(--vx-surface-elevated)",
        "vx-divider": "var(--vx-divider)",
        "vx-input-border": "var(--vx-input-border)",
        "vx-heading": "var(--vx-heading)",
        "vx-text": "var(--vx-text)",
        "vx-muted": "var(--vx-muted)",
        "vx-accent": "var(--vx-accent)",
        "vx-accent-secondary": "var(--vx-accent-secondary)",
        "vx-accent-ink": "var(--vx-accent-ink)",
      },
      fontFamily: {
        display: ["var(--vx-font-heading)", "system-ui", "sans-serif"],
        sans: ["var(--vx-font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
      boxShadow: {
        editorial: "0 1px 0 0 rgba(10, 10, 12, 0.08)",
        pearl: "0 20px 50px -24px rgba(10, 10, 12, 0.16)",
        elevated: "0 24px 60px -20px rgba(10, 10, 12, 0.24)",
        chrome: "inset 0 1px 0 0 rgba(255, 255, 255, 0.9), 0 8px 30px -16px rgba(10, 10, 12, 0.14)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "chrome-sweep": {
          "0%": { transform: "translateX(-120%)" },
          "100%": { transform: "translateX(220%)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.55s cubic-bezier(0.22, 1, 0.36, 1) both",
        "chrome-sweep": "chrome-sweep 2.8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
