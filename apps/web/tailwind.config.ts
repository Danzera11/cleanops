import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#13201a",
        moss: "#246a49",
        mint: "#e6f5ec",
        clay: "#b8683a"
      }
    }
  },
  plugins: []
};

export default config;
