import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}", "./lib/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        app: "var(--bg-app)",
        panel: "var(--bg-panel)",
        muted: "var(--bg-muted)",
        foreground: {
          strong: "var(--text-strong)",
          muted: "var(--text-muted)",
        },
        text: {
          strong: "var(--text-strong)",
          muted: "var(--text-muted)",
        },
        divider: {
          soft: "var(--border-soft)",
        },
        border: {
          soft: "var(--border-soft)",
        },
        accent: {
          primary: "var(--accent-primary)",
          pending: "var(--accent-pending)",
          success: "var(--accent-success)",
          danger: "var(--accent-danger)",
          info: "var(--accent-info)",
        },
      },
      borderRadius: {
        lg: "12px",
        xl: "16px",
        "2xl": "20px",
      },
      boxShadow: {
        panel: "0 10px 30px rgba(31, 41, 51, 0.06)",
      },
      fontFamily: {
        sans: ["var(--font-manrope)", "system-ui", "sans-serif"],
        dense: ["var(--font-ibm-plex-sans)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
