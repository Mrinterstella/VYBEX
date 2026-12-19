import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "vybex-charcoal": "#101827",
        "vybex-wood-cream": "#26364B",
        "vybex-electric-lime": "#5B8FCB",
        obsidian: "#101827",
        charcoal: "#101827",
        graphite: "#26364B",
        pearl: "#E8EDF3",
        "off-white": "#E8EDF3",
        bone: "#26364B",
        platinum: "#A8B8CC",
        chrome: "#A8B8CC",
        steel: "#8494A8",
        "acid-lime": "#5B8FCB",
        "acid-lime-dark": "#477CAA",
        ash: "#8494A8",
        "border-light": "#39485B",
        "border-dark": "#39485B",
        "wood-dark": "#2A190E",
        wood: "#593B25",
        "wood-light": "#D4B483",
      },
      fontFamily: {
        display: ["var(--font-space-grotesk)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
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
