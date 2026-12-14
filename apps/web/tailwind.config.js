/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        apie: {
          canvas: "#F6F8FC",
          dark: "#090D16",
          panel: "#0F1623",
          surface: "#151E2E",
          cyan: "#0EA5F0",
          violet: "#7C7CF2",
          coral: "#FF6B73",
          slate: "#475569",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        display: [
          "var(--font-sans)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: [
          "var(--font-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "monospace",
        ],
      },
      backgroundImage: {
        "apie-gradient":
          "linear-gradient(120deg, #0EA5F0 0%, #7C7CF2 55%, #FF6B73 100%)",
        "apie-soft":
          "linear-gradient(135deg, #E6F6FF 0%, #EEEDFF 60%, #FFEEF0 100%)",
        "apie-soft-dark":
          "linear-gradient(135deg, rgba(14,165,240,0.14) 0%, rgba(124,124,242,0.14) 60%, rgba(255,107,115,0.14) 100%)",
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgb(15 23 42 / 0.05)",
        glow: "0 10px 30px -12px rgba(14, 165, 240, 0.35)",
        "glow-dark": "0 10px 30px -12px rgba(124, 124, 242, 0.25)",
      },
      backdropBlur: {
        xs: "2px",
      },
    },
  },
  plugins: [],
};
