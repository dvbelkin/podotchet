import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0f1c1a",
        slate: "#233a34",
        dune: "#f5f1e8",
        bone: "#fbfaf7",
        moss: "#2b6f61",
        citron: "#f2c94c",
        rust: "#b04b3f",
        fog: "#dfe7e3"
      },
      fontFamily: {
        display: ["Fraunces", "serif"],
        body: ["Source Sans 3", "sans-serif"]
      },
      boxShadow: {
        panel: "0 12px 30px rgba(15, 28, 26, 0.12)",
        soft: "0 6px 16px rgba(15, 28, 26, 0.08)"
      }
    }
  },
  plugins: []
} satisfies Config;
