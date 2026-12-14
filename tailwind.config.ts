import type { Config } from "tailwindcss";

// Body text is 18px minimum (plan constraint): base font size is set to 1.125rem.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontSize: { base: ["1.125rem", { lineHeight: "1.75rem" }] },
      colors: {
        brand: { DEFAULT: "#7a4e8c", dark: "#5c3a6a", light: "#f4eef6" },
      },
    },
  },
  plugins: [],
};

export default config;
