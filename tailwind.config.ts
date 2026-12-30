import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-vazirmatn)", "Tahoma", "sans-serif"],
      },
      colors: {
        medical: {
          bg: "#F8FAFC",
          card: "#FFFFFF",
          border: "#E2E8F0",
          teal: "#0D9488",
          tealDark: "#0F766E",
          mint: "#F0FDFA",
          navy: "#0F172A",
        },
      },
      boxShadow: {
        medical: "0 1px 3px 0 rgba(15, 23, 42, 0.04), 0 4px 14px 0 rgba(15, 23, 42, 0.03)",
        medicalHover: "0 10px 25px -5px rgba(13, 148, 136, 0.1), 0 4px 10px -4px rgba(15, 23, 42, 0.05)",
      },
    },
  },
  plugins: [],
};
export default config;
