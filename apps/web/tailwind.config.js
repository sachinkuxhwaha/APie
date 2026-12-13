/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        apie: {
          canvas: "#F7F9FC",
          cyan: "#0EA5E9",
          violet: "#8B5CF6",
          coral: "#F43F5E",
          slate: "#475569",
        },
      },
      backgroundImage: {
        "apie-gradient":
          "linear-gradient(135deg, #0EA5E9 0%, #8B5CF6 52%, #F43F5E 100%)",
        "apie-soft":
          "linear-gradient(135deg, rgba(14,165,233,0.08) 0%, rgba(139,92,246,0.08) 52%, rgba(244,63,94,0.08) 100%)",
      },
    },
  },
  plugins: [],
};
