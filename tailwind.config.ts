import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg-rgb) / <alpha-value>)",
        border: "var(--border)",
        text: "var(--text)",
        muted: "var(--muted)",
        primary: "var(--primary)",
        "primary-hover": "var(--primary-hover)",
        "on-primary": "var(--on-primary)",
        soft: "rgb(var(--soft-rgb) / <alpha-value>)",
        coral: "var(--coral)",
        green: "var(--green)",
        "surface-elevated": "rgb(var(--surface-elevated-rgb) / <alpha-value>)",
        "input-bg": "var(--input-bg)",
        "input-border": "var(--input-border)",
        "input-border-focus": "var(--input-border-focus)",
        "input-text": "var(--input-text)",
        "input-placeholder": "var(--input-placeholder)",
        campus: {
          bg: "var(--bg)",
          surface: "var(--bg)",
          card: "var(--surface-elevated)",
          elevated: "var(--soft)",
          primary: "var(--primary)",
          "primary-deep": "var(--primary-hover)",
          "primary-bright": "var(--campus-primary-bright)",
          lavender: "var(--campus-lavender)",
          "lavender-soft": "var(--soft)",
          text: "var(--text)",
          muted: "var(--muted)",
          border: "var(--border)",
          coral: "var(--coral)",
          "flag-green": "var(--green)",
          "flag-green-bg": "var(--campus-flag-green-bg)",
          "flag-red": "var(--coral)",
          "flag-red-bg": "var(--campus-flag-red-bg)",
        },
      },
      fontFamily: {
        sans: [
          "'Outfit'",
          "-apple-system",
          "BlinkMacSystemFont",
          "'Segoe UI'",
          "sans-serif",
        ],
        sora: [
          "'Bricolage Grotesque'",
          "'Outfit'",
          "sans-serif",
        ],
        grotesk: [
          "'Bricolage Grotesque'",
          "'Outfit'",
          "sans-serif",
        ],
        display: [
          "'Bricolage Grotesque'",
          "'Outfit'",
          "sans-serif",
        ],
        mono: [
          "'JetBrains Mono'",
          "ui-monospace",
          "SFMono-Regular",
          "monospace",
        ],
      },
      borderRadius: {
        pill: "999px",
        input: "12px",
        modal: "20px",
      },
      boxShadow: {
        subtle: "0 1px 2px rgba(0,0,0,0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
