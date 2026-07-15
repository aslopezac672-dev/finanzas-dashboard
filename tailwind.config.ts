import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Tokens semánticos manejados por variables CSS (ver globals.css).
        // Tema editorial fijo (Finance Aid): sidebar ink-900, contenido paper-100.
        bg: "var(--bg)",
        surface: "var(--surface)",
        ink: {
          DEFAULT: "var(--ink)",
          900: "var(--ink-900)",
          800: "var(--ink-800)",
          700: "var(--ink-700)",
          500: "var(--ink-500)",
        },
        muted: "var(--muted)",
        line: "var(--line)",
        sidebar: "var(--sidebar-bg)",
        "sidebar-ink": "var(--sidebar-ink)",
        "sidebar-muted": "var(--sidebar-muted)",
        // Acento de marca: lime (Finance Aid).
        brand: "var(--lime-500)",
        lime: {
          50: "var(--lime-50)",
          100: "var(--lime-100)",
          300: "var(--lime-300)",
          500: "var(--lime-500)",
          600: "var(--lime-600)",
          700: "var(--lime-700)",
        },
        mauve: {
          300: "var(--mauve-300)",
          500: "var(--mauve-500)",
          700: "var(--mauve-700)",
        },
        paper: {
          DEFAULT: "var(--bg)",
          100: "var(--paper-100)",
          200: "var(--paper-200)",
          300: "var(--paper-300)",
        },
        status: {
          positive: "var(--status-positive)",
          "positive-bg": "var(--status-positive-bg)",
          negative: "var(--status-negative)",
          "negative-bg": "var(--status-negative-bg)",
          caution: "var(--status-caution)",
          "caution-bg": "var(--status-caution-bg)",
        },
      },
      borderRadius: {
        card: "8px",
        pill: "999px",
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
      },
      fontFamily: {
        display: ['"Neue Machina"', "Arial Black", "sans-serif"],
        sans: ['"DM Sans"', "system-ui", "sans-serif"],
        data: ['"Arimo"', "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
